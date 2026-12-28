import type { SurfaceName } from '../../world/surface.ts';

/** Layers that no geometry asks for: they are mixed into the others. */
export type HelperName = 'grainStone' | 'grainWood' | 'moss' | 'macro';

export interface Recipe {
  /** Size of the generated patch in metres. */
  period: readonly [u: number, v: number];
  /** Depth of the relief in metres between height 0 and 1. */
  relief: number;
  /**
   * Repetition is broken up by shuffling whole rows of blocks, because rows meet in a joint.
   * Surfaces without rows blend two shifted copies instead.
   */
  rows?: {
    /** Width and height of one block in metres. A width of 0 allows any shift. */
    pitch: readonly [along: number, across: number];
    /** Shift of every other row, as a share of the width. */
    bond: number;
    /** Rows run along v instead of u, as in vertical boards. */
    vertical?: boolean;
  };
  /** Keeps the patch as it is: no shuffling and no blending. */
  fixed?: boolean;
  metalness?: number;
  /** Body of `fn surface(uv, m) -> Px`. `uv` is 0 to 1 over the patch and `m` is in metres. */
  code: string;
}

const LIMESTONE = /* wgsl */ `
  let w = warp(uv, vec2f(24.0, 22.0), 2, 1u, vec2f(0.0022));
  let b = block(w * PERIOD, vec2f(0.9, 0.4), 0.5, 0.007, 0.009, 11u);
  var edge = b.edge;
  var id = b.id;
  if (id.x > 0.8) { // some blocks are two short ones
    let at = b.local.x + (id.y - 0.5) * 0.2;
    edge = min(edge, abs(at) - 0.0035);
    id = select(id, id.wzyx, at > 0.0);
  }
  let chip = fbm(uv, vec2f(60.0, 54.0), 3, 5u);
  let face = smoothstep(-0.001, 0.010 + 0.008 * sat(chip), edge + chip * 0.004);
  let p = uv + id.xy;
  let bed = fbm(warp(p, vec2f(5.0, 5.0), 3, 7u, vec2f(0.03, 0.05)), vec2f(4.0, 34.0), 5, 3u);
  let cloud = fbm(p, vec2f(5.0, 5.0), 5, 13u);
  let holes = fbm(p, vec2f(38.0, 80.0), 3, 17u) + bed * 0.35;
  let pits = smoothstep(0.40, 0.66, holes + (id.w - 0.5) * 0.3);
  let grain = noise(uv, vec2f(330.0, 300.0), 23u);
  let tool = noise(vec2f(uv.x + uv.y, uv.y), vec2f(140.0, 12.0), 29u) * smoothstep(0.35, 0.65, id.z);
  let body = 0.72 + (id.z - 0.5) * 0.16 + cloud * 0.07 + bed * 0.05 + tool * 0.03 + grain * 0.018 - pits * 0.3;
  let mortar = 0.3 + fbm(uv, vec2f(90.0, 80.0), 3, 41u) * 0.12;
  let cream = mix(rgb(0.89, 0.82, 0.70), rgb(0.83, 0.74, 0.60), sat(id.w * 0.9 + cloud * 0.6));
  var color = mix(cream, rgb(0.92, 0.88, 0.80), sat(bed * 1.1 + 0.1));
  color = mix(color, rgb(0.76, 0.62, 0.45), sat(cloud * 1.3 - 0.35 + bed * 0.5) * 0.55);
  color *= 1.0 + grain * 0.045 + bed * 0.07;
  color = mix(color, rgb(0.62, 0.53, 0.41), pits * 0.6);
  let joint = rgb(0.80, 0.74, 0.64) * (1.0 + grain * 0.08);
  return Px(mix(joint, color, face), mix(mortar, body, face), mix(0.94, 0.78 + pits * 0.12 - cloud * 0.06, face));`;

const PLASTER = /* wgsl */ `
  let c = cells(warp(uv, vec2f(7.0), 2, 3u, vec2f(0.03)), vec2f(7.0), 1.0, 5u);
  let a = c.id.x * TAU;
  let r = vec2f(c.rel.x * cos(a) - c.rel.y * sin(a), c.rel.x * sin(a) + c.rel.y * cos(a));
  let arc = length(r - vec2f(0.0, 2.2));
  let stroke = noise(vec2f(arc * 0.5 + c.id.y, r.x * 0.02 + c.id.z), vec2f(26.0, 3.0), 9u);
  let blend = smoothstep(0.0, 0.28, c.edge);
  let trowel = (stroke * 0.5 + (c.id.w - 0.5) * 0.7) * blend;
  let soft = fbm(uv, vec2f(4.0), 5, 15u);
  let sand = noise(uv, vec2f(420.0), 19u) * 0.6 + noise(uv, vec2f(210.0), 20u) * 0.5;
  let rough = smoothstep(-0.1, 0.45, fbm(uv, vec2f(9.0), 4, 23u));
  let crackAt = cells(warp(uv, vec2f(12.0), 4, 31u, vec2f(0.05)), vec2f(4.0), 1.0, 33u);
  let crack = smoothstep(0.010, 0.0, crackAt.edge) * smoothstep(0.12, 0.4, fbm(uv, vec2f(3.0), 3, 37u));
  let height = 0.6 + trowel * 0.13 + soft * 0.22 + sand * (0.018 + rough * 0.05) - crack * 0.16;
  var color = mix(rgb(0.86, 0.82, 0.745), rgb(0.94, 0.915, 0.86), sat(soft * 1.5 + 0.55 + trowel * 0.35));
  color *= 1.0 + trowel * 0.05 + sand * 0.02 - rough * 0.035;
  color = mix(color, rgb(0.66, 0.58, 0.48), crack * 0.2);
  return Px(color, height, 0.86 - trowel * 0.10 + rough * 0.06);`;

const BRICK = /* wgsl */ `
  let w = warp(uv, vec2f(24.0, 16.0), 3, 1u, vec2f(0.0035, 0.0045));
  let b = block(w * PERIOD, vec2f(0.25, 0.0833333), 0.5, 0.012, 0.009, 11u);
  let id = b.id;
  let rag = fbm(uv, vec2f(72.0, 48.0), 3, 5u);
  let face = smoothstep(0.0, 0.007, b.edge + rag * 0.004);
  let p = uv + id.xy;
  let crease = fbm(p, vec2f(12.0, 44.0), 4, 7u);
  let grain = noise(uv, vec2f(300.0, 200.0), 9u);
  let holes = smoothstep(0.38, 0.6, fbm(p, vec2f(60.0, 40.0), 3, 13u));
  let height = 0.68 + (id.z - 0.5) * 0.22 + crease * 0.14 + grain * 0.03 - holes * 0.25;
  let mortar = 0.3 + fbm(uv, vec2f(70.0, 46.0), 3, 41u) * 0.14 + grain * 0.03;
  var color = mix(rgb(0.65, 0.38, 0.27), rgb(0.75, 0.50, 0.36), id.x);
  color = mix(color, rgb(0.56, 0.29, 0.22), smoothstep(0.7, 0.95, id.y) * 0.8);
  color = mix(color, rgb(0.85, 0.64, 0.45), smoothstep(0.8, 1.0, id.w) * 0.7);
  color = mix(color, rgb(0.45, 0.27, 0.22), smoothstep(0.02, 0.09, abs(b.local.x) - 0.035 + crease * 0.05) * step(0.75, id.z) * 0.6);
  color *= 1.0 + crease * 0.22 + grain * 0.07 - holes * 0.3;
  color = mix(color, rgb(0.84, 0.76, 0.66), smoothstep(0.25, 0.7, fbm(uv, vec2f(9.0, 6.0), 4, 19u)) * 0.22);
  let joint = rgb(0.80, 0.735, 0.63) * (1.0 + grain * 0.1);
  return Px(mix(joint, color, face), mix(mortar, height, face), mix(0.94, 0.84 - crease * 0.1, face));`;

const TERRACOTTA = /* wgsl */ `
  let b = block(m, vec2f(0.2), 0.0, 0.005, 0.006, 11u);
  let id = b.id;
  let face = smoothstep(0.0, 0.005, b.edge);
  // Every tile is laid with another turn. Half of them are plain, so that the others stand out.
  let pick = hash(b.at, 71u);
  var q = b.local / 0.2;
  if (pick.x > 0.5) { q = vec2f(-q.y, q.x); }
  if (pick.y > 0.5) { q = -q; }
  let corner = length(q + vec2f(0.5));
  var relief = 0.0;
  var vein = 0.0;
  if (pick.z > 0.90) {
    // Four leaves between circles around the corners.
    let star = length(abs(q) - vec2f(0.5));
    relief = smoothstep(0.50, 0.56, star) * 0.30;
    vein = smoothstep(0.035, 0.015, abs(star - 0.5)) + smoothstep(0.03, 0.012, min(abs(q.x), abs(q.y))) * step(0.56, star);
  } else if (pick.z > 0.76) {
    // A quarter of a flower that opens from one corner.
    let ray = abs(fract(atan2(q.y + 0.5, q.x + 0.5) / TAU * 20.0) - 0.5);
    let petal = smoothstep(0.40, 0.28, ray) * smoothstep(0.24, 0.30, corner) * smoothstep(0.84 - ray * 0.5, 0.78 - ray * 0.5, corner);
    relief = petal * 0.28 + smoothstep(0.20, 0.17, corner) * 0.28;
    vein = smoothstep(0.03, 0.012, abs(corner - 0.93));
  } else if (pick.z > 0.50) {
    // Arcs around two opposite corners, which meet across the tiles.
    let d = min(corner, length(q - vec2f(0.5)));
    relief = smoothstep(0.17, 0.13, abs(d - 0.5)) * 0.30;
    vein = smoothstep(0.045, 0.02, abs(d - 0.5));
  }
  let grain = noise(uv, vec2f(260.0), 9u);
  let pool = fbm(uv + id.xy, vec2f(18.0), 4, 13u);
  // Hand-pressed clay bulges a little and burns darker at the rim.
  let cushion = smoothstep(0.0, 0.045, b.edge);
  let height = 0.40 + cushion * 0.12 + relief - vein * 0.18 + (id.z - 0.5) * 0.07 + pool * 0.06 + grain * 0.006;
  var clay = mix(rgb(0.73, 0.41, 0.28), rgb(0.82, 0.53, 0.37), id.x);
  clay = mix(clay, rgb(0.62, 0.33, 0.24), smoothstep(0.74, 0.96, id.y) * 0.85);
  clay = mix(clay, rgb(0.89, 0.68, 0.49), smoothstep(0.78, 1.0, id.w) * 0.8);
  var color = clay * (0.94 + relief * 0.75 + pool * 0.22 + grain * 0.02) * (0.86 + 0.14 * cushion);
  color = mix(color, color * 0.62, vein * 0.55);
  let craze = cells(uv + id.zw, vec2f(150.0), 1.0, 21u);
  color *= 1.0 - smoothstep(0.05, 0.0, craze.edge) * 0.08;
  let rough = 0.36 + pool * 0.14 + (id.z - 0.5) * 0.10 - relief * 0.12;
  return Px(mix(rgb(0.78, 0.71, 0.61), color, face), mix(0.2 + grain * 0.04, height, face), mix(0.92, rough, face));`;

const TIMBER = /* wgsl */ `
  let board = floor(m.x / 0.14);
  let id = hash(vec2i(i32(board), 0), 11u);
  let x = m.x - (board + 0.5) * 0.14;
  let joint = fract(uv.y + id.w) * PERIOD.y;
  let end = min(joint, PERIOD.y - joint);
  let halfOf = hash(vec2i(i32(board), i32(floor(uv.y + id.w))), 12u);
  let edge = min(0.07 - abs(x) - 0.002, end - 0.0015);
  let face = smoothstep(0.0, 0.006, edge);
  let g = wood(uv.y, x / 0.14 * 0.12, 26.0, fract(id + halfOf), 3u);
  let nail = length(vec2f(abs(x) - 0.045, end - 0.03));
  let head = smoothstep(0.0045, 0.0035, nail);
  let cup = 1.0 - pow(abs(x) / 0.07, 2.0);
  var height = 0.66 + cup * 0.05 + (id.z - 0.5) * 0.14 + g.line * 0.05 - g.pore * 0.03 + g.tone * 0.04 + g.knot * 0.05 - head * 0.05;
  var color = mix(rgb(0.77, 0.60, 0.41), rgb(0.62, 0.45, 0.30), id.x);
  color = mix(color, rgb(0.66, 0.57, 0.46), step(0.80, id.y) * 0.6);
  color = mix(color, color * vec3f(0.50, 0.42, 0.36), g.line * 0.70);
  color = mix(color, rgb(0.86, 0.68, 0.46), sat(g.tone * 0.9) * 0.5);
  color *= 1.0 - max(g.pore, 0.0) * 0.28;
  color = mix(color, rgb(0.33, 0.19, 0.11), g.knot * 0.85);
  color = mix(color, rgb(0.26, 0.23, 0.2), head * 0.8);
  let deep = rgb(0.22, 0.14, 0.09);
  return Px(mix(deep, color, face), mix(0.06, height, face), mix(0.9, 0.56 + g.line * 0.08 + sat(g.pore) * 0.15 - g.knot * 0.15, face));`;

const BEAM = /* wgsl */ `
  let row = floor(m.y / 0.04);
  let id = hash(vec2i(i32(row), 0), 11u);
  let y = m.y - (row + 0.5) * 0.04;
  let glue = smoothstep(0.0011, 0.0004, 0.02 - abs(y));
  let shifted = fract(uv.x + id.w) * PERIOD.x;
  let finger = abs(fract(y / 0.009 + 0.5) - 0.5) * 2.0;
  let zig = abs(shifted - PERIOD.x * 0.5 - (finger - 0.5) * 0.028);
  let part = hash(vec2i(i32(row), i32(shifted > PERIOD.x * 0.5 + (finger - 0.5) * 0.028)), 14u);
  let g = wood(uv.x, y / 0.04 * 0.05, 30.0, fract(id + part), 3u);
  let seam = smoothstep(0.0012, 0.0003, zig);
  let line = max(glue, seam * 0.8);
  var color = mix(rgb(0.83, 0.675, 0.475), rgb(0.71, 0.54, 0.365), part.x);
  color = mix(color, color * vec3f(0.60, 0.51, 0.44), g.line * 0.55);
  color = mix(color, rgb(0.88, 0.72, 0.50), sat(g.tone * 0.9) * 0.45);
  color *= 1.0 - max(g.pore, 0.0) * 0.2;
  color = mix(color, rgb(0.38, 0.23, 0.13), g.knot * 0.8);
  color = mix(color, color * 0.45, line * 0.75);
  let height = 0.7 + (part.z - 0.5) * 0.1 + g.line * 0.08 - g.pore * 0.05 - line * 0.35;
  return Px(color, height, 0.44 + g.line * 0.07 + sat(g.pore) * 0.14 + line * 0.2);`;

const COPPER = /* wgsl */ `
  let sheet = floor(m.x / 0.5);
  let id = hash(vec2i(i32(sheet), 0), 11u);
  let x = m.x - sheet * 0.5;
  let seam = min(x, 0.5 - x);
  let lip = smoothstep(0.011, 0.008, seam);
  let oil = fbm(warp(uv, vec2f(3.0), 3, 3u, vec2f(0.08)), vec2f(4.0), 4, 5u);
  let dent = fbm(uv + id.xy, vec2f(5.0), 3, 7u);
  let beat = cells(uv, vec2f(46.0), 0.9, 9u);
  let fine = noise(uv, vec2f(300.0), 13u);
  let height = 0.35 + lip * 0.55 + dent * 0.07 + beat.near * 0.012 + fine * 0.001;
  var color = mix(vec3f(0.80, 0.42, 0.285), vec3f(0.60, 0.27, 0.17), sat(oil * 0.9 + 0.45));
  color = mix(color, vec3f(0.36, 0.17, 0.12), smoothstep(0.1, 0.6, fbm(uv, vec2f(9.0), 5, 17u)) * 0.6);
  color *= 1.0 + (id.z - 0.5) * 0.14;
  return Px(color, height, 0.36 + oil * 0.13 + sat(dent) * 0.1 + fine * 0.02);`;

const BRASS = /* wgsl */ `
  let brush = noise(uv, vec2f(8.0, 380.0), 3u) * 0.6 + noise(uv, vec2f(16.0, 700.0), 4u) * 0.4;
  let cloud = fbm(uv, vec2f(5.0), 5, 7u);
  let spot = smoothstep(0.42, 0.7, fbm(uv, vec2f(22.0), 4, 11u));
  var color = mix(vec3f(0.86, 0.64, 0.30), vec3f(0.74, 0.49, 0.19), sat(cloud + 0.4));
  color = mix(color, vec3f(0.42, 0.27, 0.12), spot * 0.5);
  return Px(color * (1.0 + brush * 0.05), 0.6 + brush * 0.05 + cloud * 0.22 - spot * 0.05, 0.27 + brush * 0.05 + cloud * 0.09 + spot * 0.22);`;

const IRON = /* wgsl */ `
  let bumps = fbm(uv, vec2f(26.0), 4, 3u);
  let skin = noise(uv, vec2f(150.0), 5u);
  let run = noise(uv, vec2f(40.0, 5.0), 7u);
  let chip = smoothstep(0.52, 0.58, fbm(uv, vec2f(7.0), 6, 9u));
  let height = 0.6 + bumps * 0.24 + skin * 0.07 + run * 0.04 - chip * 0.18;
  var color = mix(rgb(0.175, 0.215, 0.205), rgb(0.235, 0.27, 0.25), sat(bumps + 0.5));
  color = mix(color, mix(rgb(0.36, 0.24, 0.17), rgb(0.28, 0.25, 0.23), sat(skin + 0.5)), chip * 0.75);
  return Px(color, height, 0.40 + bumps * 0.12 + chip * 0.35);`;

const ROOFTILE = /* wgsl */ `
  let w = uv + vec2f(0.0, noise(uv, vec2f(16.0, 5.0), 3u) * 0.0022);
  let at = vec2i(floor(w * PERIOD / vec2f(0.2, 0.3)));
  let id = hash(wrapi(at, vec2i(8, 5)), 11u);
  let t = fract(w * PERIOD / vec2f(0.2, 0.3));
  // A pantile: a wide hollow and a round roll that covers the joint to the neighbour.
  let roll = smoothstep(0.62, 0.84, t.x) * smoothstep(1.06, 0.88, t.x);
  let rest = smoothstep(0.04, 0.0, t.x) * 0.55;
  let hollow = pow(abs(t.x - 0.36) / 0.36, 2.0) * 0.16 * (1.0 - roll);
  let profile = max(roll, rest) * 0.52 + hollow;
  let lip = smoothstep(0.0, 0.045, t.y);
  let slope = (1.0 - t.y) * 0.26;
  let gap = smoothstep(0.012, 0.0, abs(t.x - 0.055)) * 0.12;
  let rough = fbm(uv + id.xy, vec2f(16.0, 15.0), 5, 5u);
  let grain = noise(uv, vec2f(300.0, 280.0), 9u);
  let height = (0.08 + profile + slope + (id.z - 0.5) * 0.06) * mix(0.55, 1.0, lip) - gap + rough * 0.025 + grain * 0.007;
  var color = mix(rgb(0.68, 0.40, 0.28), rgb(0.78, 0.54, 0.39), id.x);
  color = mix(color, rgb(0.61, 0.32, 0.23), smoothstep(0.65, 1.0, id.y) * 0.8);
  color = mix(color, rgb(0.87, 0.68, 0.49), smoothstep(0.78, 1.0, id.w) * 0.65);
  color *= 1.0 + rough * 0.26 + grain * 0.06;
  color = mix(color, color * 0.55, smoothstep(0.75, 1.0, t.y) * 0.45);
  let lichen = smoothstep(0.3, 0.42, fbm(uv, vec2f(26.0, 24.0), 4, 21u)) * smoothstep(0.0, 0.4, fbm(uv, vec2f(3.0), 2, 23u));
  color = mix(color, rgb(0.80, 0.77, 0.62), lichen * 0.5);
  return Px(color, height, 0.78 + rough * 0.1 + lichen * 0.1);`;

const SLATE = /* wgsl */ `
  let w = uv + vec2f(0.0, fbm(uv, vec2f(32.0, 8.0), 3, 3u) * 0.004);
  let q = w * PERIOD;
  let b = block(q, vec2f(0.2, 0.15), 0.5, 0.004, 0.003, 11u);
  let id = b.id;
  let t = fract(q.y / 0.15);
  let side = smoothstep(0.0, 0.003, 0.1 - 0.002 - abs(b.local.x));
  let p = uv + id.xy;
  let cleave = fbm(warp(p, vec2f(6.0), 3, 5u, vec2f(0.05)), vec2f(7.0, 11.0), 5, 7u);
  let step1 = smoothstep(0.02, 0.06, cleave) * 0.10 + smoothstep(0.22, 0.25, cleave) * 0.10;
  let grain = noise(uv, vec2f(320.0, 240.0), 9u);
  let lip = smoothstep(0.0, 0.03, t);
  let height = ((1.0 - t) * 0.5 + 0.22 + (id.z - 0.5) * 0.16 + step1 + cleave * 0.05 + grain * 0.012) * lip * mix(0.35, 1.0, side);
  var color = mix(rgb(0.335, 0.365, 0.385), rgb(0.42, 0.435, 0.43), id.x);
  color = mix(color, rgb(0.42, 0.375, 0.40), step(0.72, id.y) * 0.7);
  color = mix(color, rgb(0.38, 0.42, 0.37), step(0.78, id.w) * 0.8);
  color *= 1.0 + cleave * 0.28 + grain * 0.07;
  color = mix(color, color * 1.45, smoothstep(0.09, 0.03, t) * lip * 0.5);
  return Px(color * mix(0.5, 1.0, side * lip), height, 0.56 + cleave * 0.16 + grain * 0.03);`;

const PLANTER = /* wgsl */ `
  let hill = fbm(uv, vec2f(5.0), 4, 3u);
  let fuzz = noise(uv, vec2f(150.0), 5u) * 0.6 + noise(uv, vec2f(290.0), 6u) * 0.4;
  let cushion = cells(warp(uv, vec2f(18.0), 3, 7u, vec2f(0.03)), vec2f(17.0), 1.0, 9u);
  let dome = sqrt(sat(cushion.edge * 2.4));
  var height = 0.16 + dome * 0.16 + hill * 0.10 + fuzz * 0.035;
  var color = mix(rgb(0.22, 0.29, 0.10), rgb(0.43, 0.50, 0.17), sat(dome * 0.7 + fuzz * 0.6 + cushion.id.x * 0.3 - 0.1));
  color = mix(color, rgb(0.27, 0.19, 0.12), smoothstep(0.1, 0.35, hill) * smoothstep(0.35, 0.0, dome) * 0.8);
  var rough = 0.9;
  let patchy = smoothstep(-0.28, 0.12, fbm(uv, vec2f(4.0), 3, 13u));
  for (var i = 0; i < 3; i++) {
    let s = scatter(uv + f32(i) * 0.37, vec2f(34.0 + f32(i) * 5.0), 0.86, patchy * (0.62 + f32(i) * 0.13), 0, 41u + u32(i) * 7u);
    let top = 0.18 + f32(i) * 0.10 + s.height * 0.34;
    if (s.inside > 0.0 && top > height) {
      let l = length(s.local);
      let mark = smoothstep(0.13, 0.05, abs(l - 0.52)) * 0.35;
      let leaf = mix(rgb(0.24, 0.40, 0.14), rgb(0.45, 0.60, 0.22), s.id.x * 0.6 + f32(i) * 0.2);
      color = mix(color, leaf * (0.72 + 0.42 * l) + mark * vec3f(0.10, 0.14, 0.08), s.inside);
      height = mix(height, top, s.inside);
      rough = 0.62;
    }
  }
  let leafy = scatter(uv, vec2f(22.0), 0.95, 0.30, 4, 91u);
  let leafTop = 0.42 + leafy.height * 0.38;
  if (leafy.inside > 0.0 && leafTop > height) {
    let rib = smoothstep(0.05, 0.0, abs(leafy.local.y)) * 0.3;
    color = mix(color, mix(rgb(0.25, 0.43, 0.22), rgb(0.50, 0.62, 0.30), leafy.id.x) * (0.9 + rib), leafy.inside);
    height = leafTop + abs(leafy.local.y) * 0.08;
    rough = 0.5;
  }
  let bloom = scatter(uv, vec2f(26.0), 0.42, 0.24, 1, 97u);
  if (bloom.inside > 0.0) {
    let l = length(bloom.local);
    var petal = mix(rgb(0.96, 0.94, 0.88), rgb(0.93, 0.72, 0.78), step(0.6, bloom.id.x));
    petal = mix(petal, rgb(0.95, 0.80, 0.36), step(0.84, bloom.id.x));
    let heart = smoothstep(0.30, 0.22, l);
    color = mix(color, mix(petal * (0.75 + 0.3 * l), rgb(0.90, 0.66, 0.16), heart), bloom.inside);
    height = mix(height, 0.86 + bloom.height * 0.12, bloom.inside);
    rough = 0.7;
  }
  return Px(color, sat(height), rough);`;

const SOLAR = /* wgsl */ `
  let q = fract(m / 0.16) - 0.5;
  let id = hash(vec2i(floor(m / 0.16)), 11u);
  let a = abs(q) * 0.16;
  let corner = (a.x + a.y) - 0.147;
  let edge = max(max(a.x, a.y) - 0.0782, corner);
  let cell = smoothstep(0.0006, -0.0006, edge);
  let fingers = smoothstep(0.22, 0.06, abs(fract(m.y / 0.0032) - 0.5)) * 0.0 + smoothstep(0.30, 0.5, abs(fract(m.y / 0.004) - 0.5));
  let bus = smoothstep(0.0011, 0.0004, abs(abs(q.x * 0.16) - 0.0267)) ;
  let flake = cells(uv, vec2f(44.0), 1.0, 13u);
  let cloud = fbm(uv, vec2f(4.0), 4, 17u);
  var color = mix(rgb(0.035, 0.135, 0.175), rgb(0.055, 0.205, 0.215), id.x * 0.6 + flake.id.x * 0.25);
  color = mix(color, rgb(0.20, 0.33, 0.35), fingers * 0.14);
  color = mix(color, rgb(0.42, 0.48, 0.47), bus * 0.6);
  color = mix(rgb(0.27, 0.33, 0.33), color, cell);
  return Px(color, 0.6 + cloud * 0.05, 0.10 + cloud * 0.04);`;

const GLASS = /* wgsl */ `
  let wave = fbm(uv, vec2f(3.0, 2.0), 3, 3u);
  let dust = sat(fbm(uv, vec2f(9.0, 5.0), 5, 7u) + 0.35);
  let drops = scatter(uv, vec2f(60.0), 0.5, 0.16, 3, 13u);
  let run = smoothstep(0.35, 0.6, noise(uv, vec2f(46.0, 3.0), 17u)) * 0.5;
  let film = sat(dust * 0.6 + run * 0.5 + drops.inside * 0.07);
  return Px(vec3f(film), 0.5 + wave * 0.42, 0.045 + film * 0.12);`;

const FABRIC = /* wgsl */ `
  let n = vec2f(200.0);
  let q = warp(uv, vec2f(8.0), 3, 3u, vec2f(0.0035)) * n;
  let i = vec2i(floor(q));
  let f = fract(q) - 0.5;
  let c = vec2i(n);
  let over = ((i.x + i.y) & 1) == 0;
  let warpThread = hash(vec2i(wrapi(i, c).x, 7), 11u);
  let weftThread = hash(vec2i(wrapi(i, c).y, 9), 12u);
  let id = select(weftThread, warpThread, over);
  let across = select(f.y, f.x, over);
  let along = select(f.x, f.y, over);
  let thread = sqrt(sat(1.0 - across * across * 3.6)) * (0.72 + 0.28 * cos(along * TAU * 0.5));
  let fold = fbm(uv, vec2f(3.0), 3, 21u);
  let fibre = noise(uv, vec2f(620.0), 23u);
  let color = rgb(0.90, 0.87, 0.80) * (0.62 + thread * 0.40) * (0.93 + id.x * 0.12 + fibre * 0.05) * (1.0 + fold * 0.08);
  return Px(color, 0.2 + thread * (0.32 + id.y * 0.10) + fold * 0.35, 0.88);`;

const COBBLE = /* wgsl */ `
  let w = warp(uv, vec2f(12.0), 2, 1u, vec2f(0.006));
  let b = block(w * PERIOD, vec2f(0.12), 0.5, 0.0, 0.0, 11u);
  let id = b.id;
  let halfSize = 0.0605 - vec2f(id.x, id.y) * 0.0065 - 0.0035;
  let r = b.local + (id.zw - 0.5) * 0.005;
  let a = (id.x - 0.5) * 0.22;
  let t = vec2f(r.x * cos(a) - r.y * sin(a), r.x * sin(a) + r.y * cos(a)) / halfSize;
  let k = pow(pow(abs(t.x), 3.6) + pow(abs(t.y), 3.6), 1.0 / 3.6) + fbm(uv, vec2f(48.0), 3, 5u) * 0.09;
  let stone = smoothstep(1.02, 0.95, k);
  let dome = pow(sat(1.0 - pow(sat(k), 3.2)), 0.6);
  let p = uv + id.xy;
  let rough = fbm(p, vec2f(34.0), 4, 7u);
  let grain = noise(uv, vec2f(400.0), 9u);
  let speck = noise(uv, vec2f(250.0), 10u);
  let height = 0.36 + dome * 0.42 + (id.z - 0.5) * 0.12 + rough * 0.07 + grain * 0.012;
  let sand = 0.2 + fbm(uv, vec2f(70.0), 3, 15u) * 0.12 + grain * 0.03;
  var color = mix(rgb(0.66, 0.605, 0.52), rgb(0.755, 0.69, 0.585), id.x);
  color = mix(color, rgb(0.57, 0.54, 0.50), step(0.66, id.y) * 0.8);
  color = mix(color, rgb(0.71, 0.555, 0.44), step(0.80, id.w) * 0.65);
  color *= 1.0 + rough * 0.2 + speck * 0.11 + dome * 0.07;
  let fill = rgb(0.56, 0.485, 0.375) * (1.0 + grain * 0.22);
  return Px(mix(fill, color, stone), mix(sand, height, stone), mix(0.95, 0.66 + rough * 0.14 - dome * 0.08, stone));`;

const PAVING = /* wgsl */ `
  let w = warp(uv, vec2f(20.0), 2, 1u, vec2f(0.0010));
  let b = block(w * PERIOD, vec2f(0.6, 0.4), 0.5, 0.006, 0.006, 11u);
  var edge = b.edge;
  var id = b.id;
  if (id.x > 0.72) {
    let at = b.local.x + (id.y - 0.5) * 0.12;
    edge = min(edge, abs(at) - 0.003);
    id = select(id, id.wzyx, at > 0.0);
  }
  let chip = fbm(uv, vec2f(56.0), 3, 5u);
  let face = smoothstep(0.0, 0.006 + sat(chip) * 0.008, edge + chip * 0.003);
  let p = uv + id.xy;
  let cloud = fbm(p, vec2f(5.0), 5, 13u);
  let vein = ridged(warp(p, vec2f(4.0), 4, 19u, vec2f(0.09)), vec2f(4.0, 6.0), 3, 21u);
  let grain = noise(uv, vec2f(330.0), 23u);
  let pits = smoothstep(0.38, 0.6, fbm(p, vec2f(70.0), 3, 17u));
  let saw = noise(uv, vec2f(3.0, 260.0), 27u) * step(0.5, id.z);
  let height = 0.74 + (id.z - 0.5) * 0.2 + cloud * 0.08 + saw * 0.02 + grain * 0.02 - pits * 0.2;
  var color = mix(rgb(0.80, 0.735, 0.63), rgb(0.70, 0.635, 0.54), id.w);
  color = mix(color, rgb(0.74, 0.60, 0.48), step(0.8, id.y) * 0.5);
  color = mix(color, rgb(0.87, 0.82, 0.73), smoothstep(0.62, 0.84, vein) * 0.4);
  color *= 1.0 + cloud * 0.16 + grain * 0.05 - pits * 0.25;
  let fill = rgb(0.53, 0.465, 0.37) * (1.0 + grain * 0.2);
  return Px(mix(fill, color, face), mix(0.28 + chip * 0.1, height, face), mix(0.95, 0.62 + cloud * 0.12 + pits * 0.15, face));`;

const GRAVEL = /* wgsl */ `
  let base = cells(uv, vec2f(74.0), 1.0, 3u);
  let small = cells(uv + 0.31, vec2f(130.0), 1.0, 5u);
  let dust = noise(uv, vec2f(280.0), 9u);
  var height = 0.10 + sat(small.edge * 2.2) * 0.22 + small.id.x * 0.06;
  var id = small.id;
  let d1 = sat(base.edge * 2.3);
  let h1 = 0.12 + sqrt(d1) * (0.30 + base.id.y * 0.22);
  if (h1 > height && base.id.x > 0.25) { height = h1; id = base.id.yzwx; }
  let big = scatter(uv, vec2f(34.0), 0.60, 0.42, 3, 21u);
  let h2 = 0.30 + big.height * 0.55;
  if (big.inside > 0.0 && h2 > height) { height = h2; id = big.id.zxyw; }
  var color = mix(rgb(0.72, 0.64, 0.52), rgb(0.82, 0.755, 0.645), id.x);
  color = mix(color, rgb(0.60, 0.56, 0.51), step(0.62, id.y) * 0.8);
  color = mix(color, rgb(0.70, 0.52, 0.39), step(0.80, id.z) * 0.7);
  color = mix(color, rgb(0.90, 0.875, 0.81), step(0.9, id.w) * 0.8);
  color *= (0.62 + 0.55 * smoothstep(0.08, 0.55, height)) * (1.0 + dust * 0.10);
  let sand = smoothstep(0.1, 0.4, fbm(uv, vec2f(5.0), 4, 31u)) * smoothstep(0.42, 0.22, height);
  color = mix(color, rgb(0.71, 0.615, 0.48) * (1.0 + dust * 0.14), sand * 0.8);
  return Px(color, height + dust * 0.015, 0.88);`;

const GRASS = /* wgsl */ `
  let hill = fbm(uv, vec2f(6.0), 4, 3u);
  var height = 0.08 + hill * 0.06 + noise(uv, vec2f(160.0), 5u) * 0.03;
  var color = mix(rgb(0.17, 0.20, 0.08), rgb(0.26, 0.25, 0.12), sat(hill + 0.5));
  for (var i = 0; i < 5; i++) {
    let k = f32(i);
    let s = scatter(uv + vec2f(0.17, 0.41) * k, vec2f(42.0 + k * 5.0), 1.75, 0.95, 2, 41u + u32(i) * 7u);
    let top = 0.10 + k * 0.085 + s.height * 0.5;
    if (s.inside > 0.0 && top > height) {
      let t = s.local.x * 0.5 + 0.5;
      var blade = mix(rgb(0.27, 0.40, 0.13), rgb(0.50, 0.60, 0.23), s.id.x * 0.65 + t * 0.35);
      blade = mix(blade, rgb(0.70, 0.66, 0.36), step(0.90, s.id.z) * 0.7);
      color = mix(color, blade * (0.55 + t * 0.35 + k * 0.05), s.inside);
      height = top;
    }
  }
  let clover = scatter(uv, vec2f(30.0), 0.72, 0.9 * smoothstep(0.08, 0.35, fbm(uv, vec2f(4.0), 3, 61u)), 0, 63u);
  if (clover.inside > 0.0 && 0.42 + clover.height * 0.3 > height) {
    color = mix(color, mix(rgb(0.24, 0.42, 0.16), rgb(0.42, 0.58, 0.24), clover.id.x), clover.inside);
    height = 0.42 + clover.height * 0.3;
  }
  let daisy = scatter(uv, vec2f(16.0), 0.26, 0.12, 1, 67u);
  if (daisy.inside > 0.0) {
    let l = length(daisy.local);
    color = mix(color, mix(rgb(0.95, 0.93, 0.87), rgb(0.92, 0.70, 0.2), smoothstep(0.32, 0.24, l)), daisy.inside);
    height = mix(height, 0.92, daisy.inside);
  }
  return Px(color, sat(height), 0.72);`;

const EARTH = /* wgsl */ `
  let hill = fbm(uv, vec2f(4.0), 5, 3u);
  let clod = cells(warp(uv, vec2f(20.0), 3, 5u, vec2f(0.02)), vec2f(30.0), 1.0, 7u);
  let crumb = fbm(uv, vec2f(70.0), 4, 9u);
  let lump = sqrt(sat(clod.edge * 2.0)) * smoothstep(0.35, 0.8, clod.id.x);
  var height = 0.35 + hill * 0.24 + lump * 0.16 + crumb * 0.13;
  var color = mix(rgb(0.335, 0.265, 0.195), rgb(0.50, 0.41, 0.31), sat(hill * 0.8 + crumb * 0.5 + 0.4));
  color *= 1.0 + crumb * 0.2 + lump * 0.1;
  let pebble = scatter(uv, vec2f(26.0), 0.34, 0.13, 3, 21u);
  let top = 0.42 + pebble.height * 0.3;
  if (pebble.inside > 0.0 && top > height) {
    height = top;
    color = mix(rgb(0.60, 0.53, 0.43), rgb(0.72, 0.66, 0.56), pebble.id.x) * (1.0 + crumb * 0.1);
  }
  return Px(color, height, 0.93);`;

const ROCK = /* wgsl */ `
  // Beds of sandstone: every bed and every piece of it stands out by another amount.
  let w = warp(uv, vec2f(3.0), 5, 3u, vec2f(0.075, 0.055));
  let y = w.y * 10.0 + fbm(uv, vec2f(2.0, 5.0), 3, 5u) * 0.9;
  let bed = floor(y);
  let fy = y - bed;
  let rows = vec2i(64, 10);
  var out = array<f32, 2>(0.0, 0.0);
  var split = 1.0;
  for (var i = 0; i < 2; i++) {
    let r = i32(bed) - i;
    let h = hash(wrapi(vec2i(0, r), rows), 7u);
    let n = 2.0 + floor(h.y * 3.0);
    let x = fract(w.x + h.z) * n;
    let k = i32(floor(x));
    let p1 = hash(wrapi(vec2i(k + 1, r), rows), 8u).x;
    let p0 = hash(wrapi(vec2i((k + i32(n) - 1) % i32(n) + 1, r), rows), 8u).x;
    let fx = fract(x) / n;
    out[i] = h.x * 0.55 + mix(p0, p1, smoothstep(0.0, 0.020, fx)) * 0.45;
    if (i == 0) { split = smoothstep(0.0, 0.010, min(fx, 1.0 / n - fx)); }
  }
  let step1 = mix(out[1], out[0], smoothstep(0.0, 0.16, fy));
  let under = smoothstep(0.0, 0.07, fy) * smoothstep(1.0, 0.90, fy);
  let ridge = ridged(w, vec2f(7.0, 11.0), 6, 9u);
  let worn = fbm(uv, vec2f(12.0), 6, 11u);
  let grain = fbm(uv, vec2f(120.0), 3, 13u);
  let laminae = noise(vec2f(w.x, w.y + step1), vec2f(5.0, 90.0), 15u) * smoothstep(0.35, 0.65, out[0]);
  let height = 0.16 + step1 * 0.42 + ridge * 0.17 + worn * 0.13 + laminae * 0.018 + grain * 0.02 - (1.0 - under) * 0.07 - (1.0 - split) * 0.06;
  var color = mix(rgb(0.665, 0.58, 0.46), rgb(0.79, 0.715, 0.59), sat(out[0] * 0.8 + worn * 0.5));
  color = mix(color, rgb(0.56, 0.51, 0.445), sat(fbm(uv, vec2f(5.0), 5, 17u) * 1.4) * 0.7);
  color = mix(color, rgb(0.74, 0.55, 0.38), smoothstep(0.10, 0.5, fbm(w, vec2f(3.0, 12.0), 4, 19u)) * 0.55);
  color *= (0.80 + ridge * 0.28) * (1.0 + grain * 0.16 + laminae * 0.10) * (0.78 + 0.22 * under);
  let lichen = smoothstep(0.24, 0.34, fbm(uv, vec2f(26.0), 4, 23u)) * smoothstep(0.0, 0.3, fbm(uv, vec2f(4.0), 2, 29u));
  color = mix(color, rgb(0.74, 0.745, 0.60), lichen * 0.45);
  return Px(color, height, 0.86);`;

const MOSAIC = /* wgsl */ `
  let c = cells(uv, vec2f(62.0), 0.95, 5u);
  let id = c.id;
  let metres = c.edge * PERIOD.x / 62.0;
  let face = smoothstep(0.0014, 0.0030, metres);
  let bevel = smoothstep(0.001, 0.006, metres);
  let field = sin((uv.x + fbm(uv, vec2f(3.0), 2, 7u) * 0.10) * TAU * 3.0 + sin(uv.y * TAU * 2.0) * 1.3) * 0.17 + (id.w - 0.5) * 0.42;
  var color = mix(rgb(0.90, 0.85, 0.74), rgb(0.95, 0.92, 0.85), id.x);
  color = mix(color, mix(rgb(0.23, 0.55, 0.54), rgb(0.45, 0.70, 0.64), id.y), step(0.10, field));
  color = mix(color, mix(rgb(0.80, 0.48, 0.30), rgb(0.89, 0.66, 0.36), id.y), step(field, -0.16));
  color = mix(color, rgb(0.20, 0.38, 0.52), step(0.90, id.z));
  color = mix(color, rgb(0.44, 0.58, 0.33), step(0.82, id.z) * step(id.z, 0.90));
  let grain = noise(uv, vec2f(300.0), 13u);
  let tilt = dot(c.rel, id.xy - 0.5);
  color *= 0.94 + id.x * 0.12 + grain * 0.02;
  let grout = rgb(0.79, 0.74, 0.65) * (1.0 + grain * 0.12);
  return Px(mix(grout, color, face), mix(0.25 + grain * 0.05, 0.62 + bevel * 0.2 + tilt * 0.22, face), mix(0.92, 0.17 + id.y * 0.10, face));`;

const EMISSIVE = /* wgsl */ `
  let frost = fbm(uv, vec2f(9.0), 4, 3u);
  let seed = scatter(uv, vec2f(48.0), 0.22, 0.3, 3, 7u);
  return Px(vec3f(0.72, 0.62, 0.44) * (1.0 + frost * 0.12), 0.5 + frost * 0.2 + seed.inside * 0.12, 0.30 + frost * 0.08);`;

const CERAMIC = /* wgsl */ `
  let b = block(m, vec2f(1.2, 3.4), 0.0, 0.004, 0.03, 11u);
  let face = smoothstep(0.0, 0.006, b.edge);
  let cloud = fbm(uv + b.id.xy, vec2f(5.0, 7.0), 4, 3u);
  let fine = noise(uv, vec2f(260.0, 370.0), 5u);
  let speck = smoothstep(0.52, 0.72, noise(uv, vec2f(330.0, 470.0), 7u));
  let bow = 1.0 - pow(abs(b.local.x) / 0.6, 4.0) * 0.5 - pow(abs(b.local.y) / 1.7, 6.0) * 0.5;
  var color = mix(vec3f(0.735, 0.705, 0.645), vec3f(0.765, 0.745, 0.70), sat(cloud + 0.5));
  color *= 1.0 + fine * 0.014 - speck * 0.10;
  let height = 0.5 + bow * 0.25 + cloud * 0.05 + fine * 0.004;
  return Px(mix(vec3f(0.47, 0.44, 0.39), color, face), mix(0.36, height, face), mix(0.85, 0.24 + cloud * 0.07 + speck * 0.05, face));`;

/** Height around 0.5 brightens or darkens, so that the average stays the same. */
const GRAIN_STONE = /* wgsl */ `
  let a = fbm(uv, vec2f(9.0), 6, 3u);
  let pits = smoothstep(0.24, 0.5, fbm(uv, vec2f(26.0), 4, 5u));
  let grit = noise(uv, vec2f(110.0), 7u) * 0.6 + noise(uv, vec2f(230.0), 8u) * 0.4;
  let height = 0.56 + a * 0.24 + grit * 0.12 - pits * 0.34;
  return Px(vec3f(sat(height)), height, 0.5 + pits * 0.3);`;

const GRAIN_WOOD = /* wgsl */ `
  let a = noise(uv, vec2f(60.0, 3.0), 3u) * 0.4 + noise(uv, vec2f(130.0, 5.0), 4u) * 0.35 + noise(uv, vec2f(280.0, 9.0), 5u) * 0.3;
  let pores = smoothstep(0.42, 0.62, noise(uv, vec2f(110.0, 9.0), 9u));
  let height = 0.56 + a * 0.26 - pores * 0.34;
  return Px(vec3f(sat(height)), height, 0.5 + pores * 0.25);`;

const MOSS = /* wgsl */ `
  let hill = fbm(uv, vec2f(6.0), 4, 3u);
  let cushion = cells(warp(uv, vec2f(14.0), 3, 5u, vec2f(0.04)), vec2f(15.0), 1.0, 7u);
  let dome = sqrt(sat(cushion.edge * 2.2));
  let fine = cells(uv, vec2f(120.0), 1.0, 9u);
  let star = sat(1.0 - fine.near * 1.3);
  let fuzz = noise(uv, vec2f(300.0), 11u);
  let height = 0.2 + dome * 0.36 + hill * 0.18 + star * 0.16 + fuzz * 0.04;
  var color = mix(rgb(0.20, 0.27, 0.085), rgb(0.47, 0.52, 0.17), sat(dome * 0.45 + star * 0.5 + fuzz * 0.2));
  color = mix(color, rgb(0.55, 0.51, 0.22), smoothstep(0.1, 0.5, hill) * 0.4);
  return Px(color, height, 0.95);`;

/** Four independent masks. Colour is stored as a square root, so the values are squared here. */
const MACRO = /* wgsl */ `
  let a = sat(fbm(uv, vec2f(3.0), 6, 3u) * 0.85 + 0.5);
  let b = sat(fbm(warp(uv, vec2f(4.0), 3, 5u, vec2f(0.06)), vec2f(5.0), 5, 7u) * 0.95 + 0.5);
  let c = sat(fbm(uv, vec2f(24.0), 6, 11u) * 0.9 + 0.5);
  let d = sat(fbm(uv, vec2f(11.0), 5, 13u) * 0.95 + 0.5);
  return Px(vec3f(a * a, b * b, c * c), d, 0.5);`;

const rowsOf = (
  along: number,
  across: number,
  bond = 0,
  vertical = false,
): NonNullable<Recipe['rows']> => ({ pitch: [along, across], bond, vertical });

export const RECIPES: Record<SurfaceName, Recipe> = {
  limestone: { period: [2.7, 2.4], relief: 0.022, rows: rowsOf(0.9, 0.4, 0.5), code: LIMESTONE },
  plaster: { period: [2.4, 2.4], relief: 0.012, code: PLASTER },
  brick: { period: [1.5, 1], relief: 0.014, rows: rowsOf(0.25, 1 / 12, 0.5), code: BRICK },
  terracotta: { period: [2.4, 2.4], relief: 0.013, rows: rowsOf(0.2, 0.2), code: TERRACOTTA },
  timber: { period: [1.12, 2.24], relief: 0.012, rows: rowsOf(0, 0.14, 0, true), code: TIMBER },
  beam: { period: [1.6, 0.8], relief: 0.0035, rows: rowsOf(0, 0.04), code: BEAM },
  copper: {
    period: [2, 2],
    relief: 0.03,
    rows: rowsOf(0, 0.5, 0, true),
    metalness: 1,
    code: COPPER,
  },
  brass: { period: [1, 1], relief: 0.0012, metalness: 1, code: BRASS },
  iron: { period: [1, 1], relief: 0.004, code: IRON },
  rooftile: { period: [1.6, 1.5], relief: 0.062, rows: rowsOf(0.2, 0.3), code: ROOFTILE },
  slate: { period: [1.6, 1.2], relief: 0.018, rows: rowsOf(0.2, 0.15, 0.5), code: SLATE },
  planter: { period: [1.3, 1.3], relief: 0.05, code: PLANTER },
  solar: { period: [1.28, 1.28], relief: 0.002, rows: rowsOf(0.16, 0.16), code: SOLAR },
  window: { period: [2, 2], relief: 0.008, code: GLASS },
  glass: { period: [2, 2], relief: 0.008, code: GLASS },
  fabric: { period: [0.6, 0.6], relief: 0.004, code: FABRIC },
  cobble: { period: [1.44, 1.44], relief: 0.034, rows: rowsOf(0.12, 0.12, 0.5), code: COBBLE },
  paving: { period: [2.4, 2.4], relief: 0.014, rows: rowsOf(0.6, 0.4, 0.5), code: PAVING },
  gravel: { period: [1.2, 1.2], relief: 0.024, code: GRAVEL },
  grass: { period: [1.4, 1.4], relief: 0.06, code: GRASS },
  earth: { period: [2, 2], relief: 0.05, code: EARTH },
  rock: { period: [4, 4], relief: 0.22, code: ROCK },
  mosaic: { period: [2.4, 2.4], relief: 0.006, fixed: true, code: MOSAIC },
  emissive: { period: [0.6, 0.6], relief: 0.002, code: EMISSIVE },
  ceramic: { period: [2.4, 3.4], relief: 0.01, rows: rowsOf(1.2, 3.4), code: CERAMIC },
  curtain: { period: [2, 2], relief: 0.008, code: GLASS },
  lightline: { period: [0.6, 0.6], relief: 0.002, code: EMISSIVE },
};

export const HELPERS: Record<HelperName, Recipe> = {
  grainStone: { period: [0.32, 0.32], relief: 0.0016, code: GRAIN_STONE },
  grainWood: { period: [0.3, 0.6], relief: 0.0008, code: GRAIN_WOOD },
  moss: { period: [0.7, 0.7], relief: 0.03, code: MOSS },
  macro: { period: [12, 12], relief: 0.1, code: MACRO },
};
