import { wgsl, wgslFn } from 'three/tsl';

/**
 * Rooms behind glass. A ray through the pane is followed into a box with a few pieces of
 * furniture, so that the view changes with parallax. Nothing here reads a texture.
 *
 * Space: x along the wall, y up, z into the building, all in metres.
 */
const HELPERS = wgsl(/* wgsl */ `
// Float only, because integer products are slow on many GPUs.
fn fcHash(x: f32, y: f32, z: f32) -> vec4f {
  var p = fract(vec4f(x, y, x, z) * vec4f(0.1031, 0.1030, 0.0973, 0.1099) + vec4f(0.0, 0.0, z * 0.0371, 0.0));
  p += dot(p, p.wzxy + 33.33);
  return fract((p.xxyz + p.yzzw) * p.zywx);
}

fn fcNoise(p: vec2f, s: f32) -> f32 {
  let i = floor(p);
  let f = fract(p);
  let u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(fcHash(i.x, i.y, s).x, fcHash(i.x + 1.0, i.y, s).x, u.x),
    mix(fcHash(i.x, i.y + 1.0, s).x, fcHash(i.x + 1.0, i.y + 1.0, s).x, u.x), u.y);
}

/** Share of the pixel that is covered by stripes. It fades to the average instead of flickering. */
fn fcStripe(x: f32, period: f32, width: f32, pixel: f32) -> f32 {
  let w = max(pixel, 0.0005);
  let a = (x - w * 0.5) / period;
  let b = (x + w * 0.5) / period;
  let ia = floor(a) * width + min(fract(a) * period, width);
  let ib = floor(b) * width + min(fract(b) * period, width);
  return clamp((ib - ia) / w, 0.0, 1.0);
}

/** Distance to a box and the axis of the side that is hit. */
fn fcBox(o: vec3f, inv: vec3f, lo: vec3f, hi: vec3f) -> vec2f {
  let a = (lo - o) * inv;
  let b = (hi - o) * inv;
  let n = min(a, b);
  let f = max(a, b);
  let t = max(max(n.x, n.y), n.z);
  if (t > min(min(f.x, f.y), f.z) || t < 0.0) { return vec2f(1e9, 0.0); }
  return vec2f(t, select(select(2.0, 1.0, n.y >= n.z && n.y >= n.x), 0.0, n.x >= n.y && n.x >= n.z));
}

/** Leaves on a plane. x: cover, y: light, z: hue. */
fn fcLeaves(p: vec2f, size: f32, dense: f32, s: f32) -> vec3f {
  let q = p / size - 0.5;
  let i = floor(q);
  var best = vec3f(0.0);
  var top = -1.0;
  for (var k = 0; k < 4; k++) {
    let c = i + vec2f(f32(k & 1), f32(k >> 1));
    let h = fcHash(c.x, c.y, s);
    if (h.w > dense || h.z < top) { continue; }
    let r = q - c - (h.xy - 0.5) * 0.6;
    let a = h.z * 25.13;
    let l = vec2f(r.x * cos(a) - r.y * sin(a), (r.x * sin(a) + r.y * cos(a)) * 2.1) / 0.70;
    let d = dot(l, l);
    if (d < 1.0) {
      top = h.z;
      best = vec3f(1.0, 0.45 + 0.55 * h.x + l.x * 0.2 - smoothstep(0.1, 0.0, abs(l.y)) * 0.12, h.y);
    }
  }
  return best;
}

fn fcWallColor(h: f32) -> vec3f {
  if (h < 0.42) { return vec3f(0.66, 0.57, 0.44); }
  if (h < 0.60) { return vec3f(0.35, 0.42, 0.31); }
  if (h < 0.78) { return vec3f(0.60, 0.35, 0.23); }
  return vec3f(0.46, 0.50, 0.50);
}

fn fcRoom(p: vec2f, dims: vec3f, dir: vec3f, a: vec4f, b: vec4f, day: f32, lamp: f32) -> vec3f {
  let o = vec3f(p, 0.0);
  let v = select(dir, vec3f(1e-4), abs(dir) < vec3f(1e-4));
  let inv = 1.0 / v;
  let side = select(vec3f(0.0), dims, v > vec3f(0.0));
  let to = (side - o) * inv;
  var t = min(to.x, min(to.y, to.z));
  var hit = o + v * t;
  var n = vec3f(0.0, 0.0, -1.0);
  let wall = fcWallColor(a.x);
  var color = wall;
  if (t == to.z) {
    // Back wall: a door on one side, shelves or pictures on the other.
    let doorAt = mix(0.55, dims.x - 0.55, step(0.5, a.y));
    let door = max(abs(hit.x - doorAt) - 0.43, hit.y - 2.1);
    color = mix(color, vec3f(0.30, 0.19, 0.11), smoothstep(0.02, 0.0, door));
    color = mix(color, wall * 1.25 + 0.05, smoothstep(0.06, 0.04, abs(door - 0.05)));
    let q = vec2f(hit.x - (dims.x - doorAt), hit.y - 1.45);
    if (a.z > 0.45) {
      if (abs(q.x) < 0.75 && abs(q.y) < 0.82) {
        let shelf = floor(q.y / 0.41);
        let y = q.y - shelf * 0.41;
        let k = fcHash(floor(q.x / 0.052), shelf, floor(a.w * 97.0));
        let book = step(y, 0.20 + k.x * 0.13) * step(0.12, k.w);
        let ink = mix(mix(vec3f(0.42, 0.14, 0.08), vec3f(0.10, 0.24, 0.24), step(0.4, k.y)), vec3f(0.62, 0.50, 0.30), step(0.7, k.y));
        color = mix(wall * 0.32, ink, book);
        color = mix(color, vec3f(0.36, 0.23, 0.13), step(0.375, y));
      }
    } else {
      let frame = max(abs(q.x) - 0.52, abs(q.y - 0.1) - 0.38);
      let art = mix(fcWallColor(a.w), vec3f(0.12, 0.27, 0.29), smoothstep(-0.05, 0.05, q.y - 0.1 + sin(q.x * 6.0 + a.w * 9.0) * 0.09));
      color = mix(color, vec3f(0.24, 0.15, 0.08), step(frame, 0.0));
      color = mix(color, art, step(frame, -0.035));
    }
    color = mix(color, vec3f(0.68, 0.61, 0.50), step(hit.y, 0.1));
  } else if (t == to.x) {
    n = vec3f(-sign(v.x), 0.0, 0.0);
    color = mix(wall * 0.96, vec3f(0.68, 0.61, 0.50), step(hit.y, 0.1));
    let q = abs(vec2f(hit.z - dims.z * 0.5, hit.y - 1.55)) - vec2f(0.45, 0.32);
    color = mix(color, fcWallColor(b.w), step(max(q.x, q.y), 0.0) * step(0.4, b.x));
  } else if (v.y < 0.0) {
    n = vec3f(0.0, 1.0, 0.0);
    let plank = fcHash(floor(hit.x / 0.16), floor(hit.z / 1.4 + fract(floor(hit.x / 0.16) * 0.37)), 3.0).x;
    color = mix(vec3f(0.36, 0.225, 0.125), vec3f(0.50, 0.33, 0.19), plank);
    let rug = abs(vec2f(hit.x - dims.x * 0.5, hit.z - dims.z * 0.45)) - vec2f(0.95, 0.75);
    let rugEdge = max(rug.x, rug.y);
    color = mix(color, mix(fcWallColor(b.x), vec3f(0.62, 0.52, 0.38), step(-0.12, rugEdge) * step(rugEdge, -0.07)), step(rugEdge, 0.0));
  } else {
    n = vec3f(0.0, -1.0, 0.0);
    color = vec3f(0.72, 0.67, 0.59);
  }

  // Sofa, sideboard and table.
  let cloth = mix(vec3f(0.55, 0.30, 0.16), vec3f(0.22, 0.34, 0.27), step(0.5, b.y));
  let sx = mix(0.3, dims.x - 1.9, b.z);
  let sz = dims.z * 0.62;
  var k = fcBox(o, inv, vec3f(sx, 0.0, sz), vec3f(sx + 1.6, 0.44, sz + 0.8));
  let k2 = fcBox(o, inv, vec3f(sx, 0.0, sz + 0.55), vec3f(sx + 1.6, 0.86, sz + 0.8));
  if (k2.x < k.x) { k = k2; }
  if (k.x < t) { t = k.x; hit = o + v * t; n = vec3f(0.0); if (k.y == 1.0) { n.y = 1.0; } else if (k.y == 2.0) { n.z = -1.0; } else { n.x = -sign(v.x); }
    color = cloth * (0.9 + 0.1 * step(0.02, abs(fract((hit.x - sx) / 0.8 + 0.5) - 0.5))); }
  let tx = mix(0.35, dims.x - 1.25, fract(b.z * 7.3));
  k = fcBox(o, inv, vec3f(tx, 0.68, 0.7), vec3f(tx + 0.9, 0.73, 1.35));
  if (k.x < t) { t = k.x; hit = o + v * t; n = vec3f(0.0, 0.6, -0.4); color = vec3f(0.42, 0.26, 0.14); }
  // Something green in most rooms: leaves on three planes, one behind the other.
  if (b.w > 0.3) {
    let c = vec3f(mix(0.5, dims.x - 0.5, step(0.5, fract(b.w * 5.0))), 1.15, dims.z * 0.34);
    k = fcBox(o, inv, c - vec3f(0.17, 1.15, 0.17), c + vec3f(0.17, -0.72, 0.17));
    if (k.x < t) { t = k.x; hit = o + v * t; n = vec3f(0.0, 0.0, -1.0); color = vec3f(0.62, 0.40, 0.27) * (0.8 + 0.2 * step(0.36, hit.y)); }
    for (var i = 0; i < 3; i++) {
      let s = (c.z - 0.16 + f32(i) * 0.15) * inv.z;
      if (s <= 0.0 || s >= t) { continue; }
      let q = o + v * s;
      let r = (q.xy - c.xy) / vec2f(0.52, 0.72);
      let leaf = fcLeaves(q.xy + f32(i) * 1.3, 0.24, smoothstep(1.05, 0.55, length(r)), 5.0 + f32(i));
      if (leaf.x > 0.0) {
        t = s; hit = q; n = vec3f(0.0, 0.5, -0.5);
        color = mix(vec3f(0.045, 0.13, 0.035), vec3f(0.17, 0.30, 0.08), leaf.z) * (0.35 + leaf.y * 0.9) * (1.0 - f32(i) * 0.2);
      }
    }
  }

  let bulb = vec3f(dims.x * 0.5, dims.y - 0.62, dims.z * 0.46);
  let away = bulb - hit;
  let d2 = dot(away, away);
  let warm = mix(vec3f(1.0, 0.47, 0.17), vec3f(1.0, 0.68, 0.36), b.x);
  let glow = lamp * 2.1 * (0.35 + 0.65 * max(dot(n, away) / sqrt(d2), 0.0)) / (0.55 + d2);
  let open = day * (0.055 + 0.55 / (1.0 + hit.z * hit.z * 0.42) * (0.55 + 0.45 * max(-n.z, max(n.y, 0.0))));
  var light = color * (warm * (glow + lamp * 0.07) + vec3f(0.95, 0.98, 1.0) * open);
  // A patch of sun on the floor near the window.
  let patch1 = abs(vec2f(fract((hit.x + hit.z * 0.55) / 1.25) - 0.5, hit.z - 0.95)) - vec2f(0.36, 0.62);
  light += color * vec3f(1.0, 0.84, 0.62) * day * 0.62 * step(max(patch1.x, patch1.y), 0.0) * step(0.5, n.y) * step(a.w, 0.6);
  // Corners collect less light.
  let e = min(min(hit.x, dims.x - hit.x), min(hit.y, dims.y - hit.y));
  light *= 0.62 + 0.38 * smoothstep(0.0, 0.45, e + 0.05);

  // The lamp itself, a paper globe.
  let oc = o - bulb;
  let h = dot(oc, v);
  let d = h * h - (dot(oc, oc) - 0.034) * dot(v, v);
  if (d > 0.0 && (-h - sqrt(d)) / dot(v, v) < t) {
    let globe = normalize(o + v * ((-h - sqrt(d)) / dot(v, v)) - bulb);
    light = warm * lamp * (2.2 + 2.0 * max(-globe.z, 0.0)) + vec3f(0.72, 0.66, 0.55) * day * (0.10 + 0.22 * max(-globe.z, 0.0) + 0.06 * globe.y);
  }
  return light;
}
`);

type Args = [
  uv: import('three/webgpu').Node<'vec2'>,
  pixel: import('three/webgpu').Node<'vec2'>,
  dir: import('three/webgpu').Node<'vec3'>,
  seed: import('three/webgpu').Node<'float'>,
  day: import('three/webgpu').Node<'float'>,
  dusk: import('three/webgpu').Node<'float'>,
  awake: import('three/webgpu').Node<'float'>,
];

/**
 * A single window. Its uv starts at 0 in the lower left corner of the pane. Curtains hang at
 * both ends of bays of 1.25 m.
 *
 * Result: light from inside, and in w how much of the view a curtain covers.
 */
export const windowRoom = wgslFn<Args>(
  /* wgsl */ `
fn windowRoom(uv: vec2f, pixel: vec2f, dir: vec3f, seed: f32, day: f32, dusk: f32, awake: f32) -> vec4f {
  let s = floor(seed * 4093.0);
  let h = fcHash(s, 1.0, 7.0);
  let dims = vec3f(3.6, 2.85, 3.2 + h.x * 1.6);
  let at = uv + vec2f(0.95 + h.y * 0.6, 0.85);
  let cell = floor(at / dims.xy);
  let p = at - cell * dims.xy;
  let a = fcHash(cell.x, cell.y, s + 11.0);
  let b = fcHash(cell.x, cell.y, s + 23.0);
  let on = step(h.z, mix(0.16, 0.82, awake));
  let lamp = on * dusk * (0.7 + 0.5 * h.w);
  var light = fcRoom(p, dims, dir, a, b, day, lamp);

  let z = 0.09;
  let q = uv + dir.xy / max(dir.z, 0.12) * z;
  let bay = abs(fract(q.x / 1.25 + 0.5) - 0.5) * 1.25;
  let width = 0.10 + 0.30 * h.w * step(0.25, a.w);
  let hem = width + sin(q.y * 2.1 + s) * 0.012;
  let soft = max(pixel.x, 0.004);
  let cover = smoothstep(hem + soft, hem - soft, bay) * step(0.2, a.z);
  let fold = 0.68 + 0.32 * sin(bay * 92.0 + sin(q.y * 1.7 + s) * 0.7) * smoothstep(0.03, 0.008, pixel.x);
  var cloth = mix(vec3f(0.74, 0.67, 0.55), vec3f(0.64, 0.36, 0.22), step(0.55, b.y));
  cloth = mix(cloth, vec3f(0.42, 0.48, 0.34), step(0.8, b.y));
  let shine = cloth * fold * (day * 0.30 + vec3f(1.0, 0.62, 0.32) * lamp * 0.62);
  light = mix(light, shine, cover);
  return vec4f(light, cover);
}`,
  [HELPERS],
);

/** Large leaves close behind greenhouse glass, with haze where the panes are steamed up. */
export const greenhouse = wgslFn<Args>(
  /* wgsl */ `
fn greenhouse(uv: vec2f, pixel: vec2f, dir: vec3f, seed: f32, day: f32, dusk: f32, awake: f32) -> vec4f {
  let steep = dir.xy / max(dir.z, 0.14);
  let s = floor(seed * 509.0);
  let far = uv + steep * 4.5;
  let sun = day * vec3f(1.0, 0.95, 0.82);
  let lamp = dusk * vec3f(1.0, 0.60, 0.26) * (0.25 + 0.75 * awake);
  // Bright air inside, the white frame of the far side, and plants in groups in between.
  let glowing = smoothstep(-1.0, 5.0, far.y) * 0.5 + 0.5 * fcNoise(far * 0.55, s);
  var view = mix(vec3f(0.10, 0.16, 0.06), vec3f(0.50, 0.57, 0.47), glowing) * (sun * 0.9 + lamp * 0.45);
  let wide = pixel * (1.0 + 4.5 / max(dir.z, 0.14) * 0.3);
  let frame = max(fcStripe(far.x, 1.6, 0.09, wide.x), fcStripe(far.y, 2.2, 0.09, wide.y));
  view = mix(view, vec3f(0.66, 0.66, 0.60) * (sun * 0.8 + lamp * 0.5), frame * 0.85);
  for (var i = 2; i >= 0; i--) {
    let k = f32(i);
    let q = uv + steep * (0.20 + k * k * 0.55);
    // Plants grow from the floor in stems of different height. Above them is only air.
    let crown = fcNoise(vec2f(q.x * (0.9 + k * 0.25) + k * 5.1, q.y * 0.35), s + 7.0 + k);
    let tall = 0.5 + 3.4 * crown * crown + k * 0.55;
    let vine = smoothstep(0.80, 0.92, fcNoise(vec2f(q.x * 1.7 + k * 3.3, 0.5), s + 17.0 + k)) * 0.8;
    let dense = max(smoothstep(tall + 0.5, tall - 0.6, q.y), vine) * (0.28 + 0.72 * awake);
    let leaf = fcLeaves(q + k * 2.3, 0.23 - k * 0.02, dense, s + 11.0 + k);
    let tone = mix(vec3f(0.035, 0.115, 0.028), vec3f(0.20, 0.33, 0.07), leaf.z * leaf.z);
    let deep = 0.45 + 0.55 * smoothstep(tall - 2.4, tall, q.y);
    view = mix(view, mix(tone, vec3f(0.27, 0.35, 0.21), k * 0.22) * (0.30 + 0.95 * leaf.y) * deep * (sun * 1.05 + lamp * 0.6), leaf.x * 0.96);
  }
  let steam = fcNoise(uv * vec2f(1.3, 0.7), s + 31.0);
  return vec4f(view, smoothstep(0.35, 0.95, steam));
}`,
  [HELPERS],
);

/**
 * The glass front of a tower: floors of 3.4 m, panes of 1.5 m, rooms of two panes, a planted
 * floor every twelve storeys and fields of solar glass. Every stripe is filtered by the size of
 * the pixel, so the facade turns into its own average with distance.
 *
 * Columns: albedo + roughness, light + glass share, tilt xy + occlusion + metalness, F0.
 */
export const curtainWall = wgslFn<Args>(
  /* wgsl */ `
fn curtainWall(uv: vec2f, pixel: vec2f, dir: vec3f, seed: f32, day: f32, dusk: f32, awake: f32) -> mat4x4<f32> {
  let s = floor(seed * 251.0);
  let pane = floor(uv / vec2f(1.5, 3.4));
  let f = uv - pane * vec2f(1.5, 3.4);
  let size = max(pixel.x / 1.5, pixel.y / 3.4);
  let near = 1.0 - smoothstep(0.16, 0.5, size);
  let dry = 1.0 - awake;

  let slab = fcStripe(uv.y, 3.4, 0.36, pixel.y);
  let fin = fcStripe(uv.x + 0.10, 9.0, 0.20, pixel.x);
  let bar = fcStripe(uv.x + 0.028, 1.5, 0.056, pixel.x);
  let rail = fcStripe(uv.y - 1.30, 3.4, 0.045, pixel.y);
  let garden = fcStripe(uv.y - 11.0 * 3.4, 12.0 * 3.4, 3.4, pixel.y);
  let shell = max(slab, fin);
  let metal = (1.0 - shell) * max(bar, rail) * (1.0 - garden * 0.6);
  let glass = max(1.0 - shell - metal, 0.0);

  // Large soft fields decide where the solar panes are. They stay visible from far away.
  // They are read at the centre of the pane, so that a field never ends in the middle of one.
  let middle = (pane + 0.5) * vec2f(1.5, 3.4);
  let field = fcNoise(middle / vec2f(17.0, 31.0) + s * 3.1, s) * 0.65 + fcNoise(middle / vec2f(7.0, 12.0) + s, s + 1.0) * 0.35;
  let solarShare = smoothstep(0.50, 0.66, field) * (1.0 - garden);
  let hp = fcHash(pane.x, pane.y, s);
  let solar = mix(solarShare, step(hp.z, solarShare), near);

  let room = vec2f(floor(uv.x / 3.0), pane.y);
  let a = fcHash(room.x, room.y, s + 11.0);
  let b = fcHash(room.x, room.y, s + 23.0);
  // Lit rooms: beyond one pixel per room, groups of rooms share a value that varies less.
  let share = mix(0.06, 0.44, awake) * (0.45 + 1.1 * field);
  let level = max(log2(max(pixel.x / 3.0, pixel.y / 3.4) * 2.2), 0.0);
  let l0 = floor(level);
  let g0 = fcHash(floor(room.x / exp2(l0)), floor(room.y / exp2(l0)), s + l0 + 40.0);
  let g1 = fcHash(floor(room.x / exp2(l0 + 1.0)), floor(room.y / exp2(l0 + 1.0)), s + l0 + 41.0);
  let lit0 = select(share * (1.0 + (g0.x - 0.5) * 1.5 * exp2(-l0 * 0.6)), step(g0.x, share), l0 == 0.0);
  let lit1 = share * (1.0 + (g1.x - 0.5) * 1.5 * exp2(-(l0 + 1.0) * 0.6));
  let lit = mix(lit0, lit1, level - l0);
  let warm = mix(vec3f(1.0, 0.42, 0.13), vec3f(1.0, 0.70, 0.38), mix(g0.y, g1.y, level - l0));
  // A few rooms are bright, most of them are dim.
  let bright = mix(0.62, 0.18 + 2.2 * pow(g0.z, 4.0), exp2(-l0 * 0.5));
  let lamp = lit * dusk * bright;

  // From afar a room is one colour.
  var inside = vec3f(0.105, 0.105, 0.095) * day * (0.75 + 0.5 * mix(0.5, a.y, near)) + warm * lamp * 0.62;
  let gardenFar = vec3f(0.070, 0.125, 0.036) * (day * 0.9 + 0.04) + vec3f(1.0, 0.66, 0.30) * dusk * 0.085 * (0.3 + 0.7 * awake);
  inside = mix(inside, gardenFar, garden);
  if (near > 0.01 && glass > 0.01 && solar < 0.99) {
    var view = vec3f(0.0);
    let steep = dir.xy / max(dir.z, 0.10);
    if (garden > 0.5) {
      // An open floor with trees and climbing plants, lit from its ceiling.
      let deep = clamp(1.0 - abs(f.y - 3.3 + steep.y * 1.5) * 0.35, 0.0, 1.0);
      view = vec3f(0.10, 0.11, 0.07) * day * (0.5 + deep) + vec3f(1.0, 0.62, 0.27) * dusk * (0.05 + deep * deep * 0.42) * (0.3 + 0.7 * awake);
      for (var i = 2; i >= 0; i--) {
        let z = 0.3 + f32(i) * 1.0;
        let q = vec2f(uv.x, f.y) + steep * z;
        let crown = fcNoise(vec2f(uv.x + steep.x * z, room.y * 7.0) * vec2f(0.9, 1.0) + f32(i) * 3.7, s + f32(i));
        let hang = smoothstep(2.35, 3.2, q.y + crown * 0.7) * 0.85;
        let grow = smoothstep(0.9 + crown * 2.3, 0.35 + crown * 1.2, q.y) * 0.95;
        let leaf = fcLeaves(q + f32(i) * 1.7, 0.24 - f32(i) * 0.02, max(hang, grow), s + f32(i));
        let light = (day * (0.95 - f32(i) * 0.17) + dusk * vec3f(1.0, 0.66, 0.30) * (0.10 + 0.55 * smoothstep(1.2, 3.4, q.y)) * (0.3 + 0.7 * awake)) * leaf.y;
        view = mix(view, mix(vec3f(0.055, 0.15, 0.035), vec3f(0.22, 0.33, 0.075), leaf.z) * light, leaf.x);
      }
      view = mix(view, mix(view, vec3f(fcLuma(view)) * vec3f(1.3, 1.05, 0.6), 0.7), dry);
    } else {
      view = fcRoom(vec2f(uv.x - room.x * 3.0, max(f.y - 0.36, 0.0)), vec3f(3.0, 3.04, 4.2), dir, a, b, day, lamp);
      if (a.w > 0.70) { // a hedge of house plants behind the glass
        let q = vec2f(uv.x, f.y - 0.36) + steep * 0.35;
        let tall = 0.35 + 1.1 * fcNoise(vec2f(q.x * 1.6, room.y), s + 5.0);
        let leaf = fcLeaves(q, 0.17, smoothstep(tall + 0.25, tall - 0.2, q.y), s + 2.0);
        view = mix(view, mix(vec3f(0.05, 0.14, 0.035), vec3f(0.20, 0.31, 0.08), leaf.z) * (day * 0.62 + lamp * vec3f(0.8, 0.5, 0.24)) * leaf.y, leaf.x);
      }
      let drop = step(0.52, b.x) * (0.25 + 0.75 * fract(b.y * 7.7 + hp.w * 0.12)) * 2.6;
      let q = f.y + steep.y * 0.12;
      let blind = smoothstep(3.4 - drop - 0.01, 3.4 - drop + 0.01, q);
      let slat = 0.88 + 0.12 * fcStripe(q, 0.08, 0.05, pixel.y);
      view = mix(view, vec3f(0.74, 0.68, 0.57) * slat * (day * 0.27 + warm * lamp * (0.24 + 0.34 * smoothstep(0.6, 3.2, q))), blind * 0.94);
    }
    inside = mix(inside, view, near);
  }
  // The slab above throws a shadow on the pane.
  let under = mix(0.86, 1.0 - 0.5 * exp(-(3.4 - f.y) * 4.5), near);

  let facing = clamp(dir.z, 0.0, 1.0);
  let f0 = mix(mix(vec3f(0.135, 0.165, 0.178), vec3f(0.082, 0.098, 0.104), near), vec3f(0.060, 0.082, 0.100), solar);
  // The planted floors have no panes at all.
  let open = garden * glass;
  let fresnel = (f0 + (1.0 - f0) * pow(1.0 - facing, 5.0)) * (1.0 - garden);
  let grid = fcStripe(uv.x, 0.16, 0.004, pixel.x) + fcStripe(uv.y, 0.16, 0.004, pixel.y) + 0.35 * fcStripe(uv.x + 0.053, 0.0533, 0.0016, pixel.x);
  let cells = mix(mix(vec3f(0.010, 0.042, 0.058), vec3f(0.016, 0.066, 0.074), mix(0.5, hp.x, near)), vec3f(0.115, 0.15, 0.15), min(grid, 1.0) * 0.6);
  let light = inside * (1.0 - fresnel) * vec3f(0.86, 0.95, 0.92) * under * glass * (1.0 - solar);

  let tone = mix(1.0, 0.94 + 0.10 * fcHash(floor(uv.x / 3.0), pane.y, s + 77.0).x, near);
  var dirt = 0.0;
  if (dry > 0.01) { dirt = fcNoise(uv * vec2f(1.3, 0.24), s + 9.0); }
  let dust = dry * (0.05 + 0.10 * dirt);
  let ceramic = vec3f(0.725, 0.695, 0.635) * tone;
  let bronze = mix(vec3f(0.40, 0.315, 0.215), vec3f(0.62, 0.58, 0.51), 0.35);
  var albedo = ceramic * shell + bronze * metal + glass * (mix(vec3f(0.010, 0.014, 0.014), cells, solar) + vec3f(0.50, 0.44, 0.35) * dust);
  albedo *= mix(1.0, 0.72, dry * shell * dirt);

  // Panes never sit perfectly flat, so each one reflects another piece of the sky.
  let calm = 1.0 - smoothstep(0.10, 0.45, size);
  let bend = (f - vec2f(0.75, 1.88)) * vec2f(0.0045, 0.0022);
  var tilt = (1.0 - garden) * ((hp.xy - 0.5) * vec2f(0.020, 0.026) + bend) * calm * glass;
  let lip = smoothstep(0.05, 0.0, f.y) - smoothstep(0.30, 0.35, f.y) * step(f.y, 0.36);
  tilt.y -= lip * 0.45 * slab * smoothstep(0.02, 0.006, pixel.y);
  let rough = 0.40 * shell + 0.36 * metal + glass * (0.030 + 0.075 * (1.0 - calm) + dust * 1.2 + solar * 0.05 + garden * 0.8);
  let occlusion = mix(0.9, mix(1.0, under, 1.0 - slab), near);
  return mat4x4<f32>(
    vec4f(albedo, rough),
    vec4f(light, glass),
    vec4f(tilt, occlusion, metal * 0.55),
    vec4f(mix(mix(vec3f(0.04), f0, glass), vec3f(0.008), open), solar));
}`,
  [HELPERS, wgsl('fn fcLuma(c: vec3f) -> f32 { return dot(c, vec3f(0.2126, 0.7152, 0.0722)); }')],
);
