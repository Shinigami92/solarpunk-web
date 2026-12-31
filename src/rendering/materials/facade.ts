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
  if (h < 0.60) { return vec3f(0.36, 0.47, 0.29); }
  if (h < 0.78) { return vec3f(0.60, 0.35, 0.23); }
  return vec3f(0.30, 0.46, 0.47);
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
      let wide = mix(0.75, dims.x * 0.5 - 0.62, step(0.7, a.w));
      if (abs(q.x) < wide && abs(q.y) < 0.82) {
        let shelf = floor(q.y / 0.41);
        let y = q.y - shelf * 0.41;
        let k = fcHash(floor(q.x / 0.052), shelf, floor(a.w * 97.0));
        let book = step(y, 0.20 + k.x * 0.13) * step(0.12, k.w);
        let ink = mix(mix(vec3f(0.42, 0.14, 0.08), vec3f(0.10, 0.24, 0.24), step(0.4, k.y)), vec3f(0.62, 0.50, 0.30), step(0.7, k.y));
        color = mix(wall * 0.32, ink * (0.72 + 0.4 * k.w), book);
        // Here and there a pot with leaves stands between the books.
        let pot = fcHash(floor(q.x / 0.34), shelf, floor(a.w * 53.0));
        let g = vec2f(q.x - (floor(q.x / 0.34) + 0.5) * 0.34, y);
        let crown = length((g - vec2f(0.0, 0.21)) / vec2f(0.13 + pot.y * 0.03, 0.12));
        if (pot.x > 0.62) {
          color = mix(color, wall * 0.36, step(abs(g.x), 0.15));
          color = mix(color, vec3f(0.62, 0.38, 0.25), step(abs(g.x), 0.055) * step(y, 0.12));
          color = mix(color, mix(vec3f(0.06, 0.17, 0.05), vec3f(0.20, 0.34, 0.10), pot.z), smoothstep(1.0, 0.8, crown + 0.25 * sin(atan2(g.y - 0.21, g.x) * 7.0 + pot.w * 6.0)));
        }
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
    // Wooden panels up to the hip, or a tall bookcase further back.
    let board = 0.78 + 0.22 * smoothstep(0.0, 0.08, abs(fract(hit.z / 0.32) - 0.5));
    color = mix(color, vec3f(0.44, 0.28, 0.16) * board, step(0.1, hit.y) * step(hit.y, 0.98) * step(b.z, 0.6));
    color = mix(color, vec3f(0.62, 0.50, 0.36), step(abs(hit.y - 1.0), 0.025) * step(b.z, 0.6));
    let u = hit.z - dims.z * 0.62;
    if (b.z > 0.6 && u > 0.0 && hit.y < 2.2) {
      let level = floor(hit.y / 0.44);
      let book = fcHash(floor(u / 0.07), level, floor(a.w * 97.0));
      let ink = mix(mix(vec3f(0.46, 0.16, 0.09), vec3f(0.10, 0.27, 0.27), step(0.4, book.y)), vec3f(0.64, 0.51, 0.30), step(0.7, book.y));
      color = mix(wall * 0.34, ink * (0.72 + 0.4 * book.w), step(hit.y - level * 0.44, 0.22 + book.x * 0.12) * step(0.14, book.w));
      color = mix(color, vec3f(0.36, 0.23, 0.13), max(step(0.40, hit.y - level * 0.44), step(u, 0.04)));
    }
  } else if (v.y < 0.0) {
    n = vec3f(0.0, 1.0, 0.0);
    let plank = fcHash(floor(hit.x / 0.16), floor(hit.z / 1.4 + fract(floor(hit.x / 0.16) * 0.37)), 3.0).x;
    color = mix(vec3f(0.36, 0.225, 0.125), vec3f(0.50, 0.33, 0.19), plank);
    let rug = abs(vec2f(hit.x - dims.x * 0.5, hit.z - dims.z * 0.45)) - vec2f(0.95, 0.75);
    let rugEdge = max(rug.x, rug.y);
    color = mix(color, mix(fcWallColor(b.x), vec3f(0.62, 0.52, 0.38), step(-0.12, rugEdge) * step(rugEdge, -0.07)), step(rugEdge, 0.0));
  } else {
    // The ceiling is plaster or has beams of wood.
    n = vec3f(0.0, -1.0, 0.0);
    color = mix(vec3f(0.72, 0.67, 0.59), vec3f(0.46, 0.34, 0.23), step(0.84, fract(hit.x / 0.9)) * step(0.55, a.w));
  }

  // Sofa, sideboard and table.
  let cloth = mix(vec3f(0.55, 0.30, 0.16), vec3f(0.22, 0.34, 0.27), step(0.5, b.y));
  let sx = mix(0.3, dims.x - 1.9, b.z);
  let sz = dims.z * 0.62;
  var k = fcBox(o, inv, vec3f(sx, 0.0, sz), vec3f(sx + 1.6, 0.44, sz + 0.8));
  let k2 = fcBox(o, inv, vec3f(sx, 0.0, sz + 0.55), vec3f(sx + 1.6, 0.86, sz + 0.8));
  if (k2.x < k.x) { k = k2; }
  if (k.x < t) { t = k.x; hit = o + v * t; n = vec3f(0.0); if (k.y == 1.0) { n.y = 1.0; } else if (k.y == 2.0) { n.z = -1.0; } else { n.x = -sign(v.x); }
    let cushion = abs(fract((hit.x - sx) / 0.8 + 0.5) - 0.5);
    color = cloth * (0.45 + 0.55 * smoothstep(0.0, 0.06, cushion)) * (0.55 + 0.45 * smoothstep(0.05, 0.5, hit.y));
    color = mix(color, mix(vec3f(0.70, 0.60, 0.42), vec3f(0.66, 0.34, 0.16), b.w), step(length((vec2f(hit.x - sx - 0.35 - 0.8 * b.w, hit.y - 0.60)) / vec2f(0.21, 0.17)), 1.0)); }
  let tx = mix(0.35, dims.x - 1.25, fract(b.z * 7.3));
  // A round table with one leg and a bowl on it.
  let topAt = (0.72 - p.y) * inv.y;
  let table = (o + v * topAt).xz - vec2f(tx + 0.45, 1.15);
  let leg = (1.15 * inv.z);
  let foot = o + v * leg;
  if (leg > 0.0 && leg < t && foot.y < 0.70 && abs(foot.x - tx - 0.45) < 0.035 + 0.16 * smoothstep(0.12, 0.0, foot.y)) {
    t = leg; hit = foot; n = vec3f(0.0, 0.0, -1.0); color = vec3f(0.24, 0.15, 0.09);
  }
  if (topAt > 0.0 && topAt < t && length(table) < 0.46) {
    t = topAt; hit = o + v * t; n = vec3f(0.0, 1.0, 0.0);
    color = mix(vec3f(0.30, 0.18, 0.10), vec3f(0.40, 0.26, 0.15), 0.5 + 0.5 * sin(table.x * 46.0 + sin(table.y * 7.0) * 1.5)) * (0.7 + 0.3 * smoothstep(0.46, 0.43, length(table)));
    color = mix(color, vec3f(0.66, 0.60, 0.48), step(length(table - vec2f(0.08, 0.05)), 0.12));
  }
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
  let open = day * (0.085 + 0.60 / (1.0 + hit.z * hit.z * 0.36) * (0.55 + 0.45 * max(-n.z, max(n.y, 0.0))));
  var light = color * (warm * (glow + lamp * 0.07) + vec3f(1.0, 0.96, 0.89) * open);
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

/** A shop or workshop behind a tall pane: shelves on three sides, a counter, lamps and plants. */
const SHOP = wgsl(/* wgsl */ `
/** What a shop sells: 0 books, 1 food, 2 pottery, 3 cloth, 4 repaired things, 5 tea and spices. */
fn fcTrade(s: f32) -> f32 { return floor(fract(s * 0.381) * 6.0); }

fn fcInk(h: f32) -> vec3f {
  let i = floor(h * 6.0);
  if (i < 1.0) { return vec3f(0.56, 0.19, 0.10); }
  if (i < 2.0) { return vec3f(0.08, 0.28, 0.30); }
  if (i < 3.0) { return vec3f(0.70, 0.47, 0.16); }
  if (i < 4.0) { return vec3f(0.76, 0.68, 0.54); }
  if (i < 5.0) { return vec3f(0.20, 0.32, 0.15); }
  return vec3f(0.38, 0.18, 0.25);
}

/**
 * One thing for sale, lit from the upper left. It stands at the origin and is up to 0.3 m wide
 * and 0.5 m high. In w whether the point is on it.
 */
fn fcWare(x: f32, y: f32, trade: f32, h: vec4f) -> vec4f {
  let ink = fcInk(h.y);
  if (y < 0.0) { return vec4f(0.0); }
  if (trade < 3.0) {
    // Vases and bowls, turned on a wheel.
    let tall = 0.13 + 0.34 * h.x;
    let t = y / tall;
    if (t > 1.0) {
      // Three twigs with leaves in some of the tall ones.
      let u = y - tall;
      let side = clamp(round(x / (u * 0.34 + 0.001)), -1.0, 1.0);
      let off = x - side * u * 0.34;
      // Slim leaves that point upwards, in turns on the left and the right.
      let pair = floor(u / 0.034);
      let hand = select(-1.0, 1.0, fract(pair * 0.5) < 0.25);
      let l = vec2f(off * hand - 0.017, (fract(u / 0.034) - 0.5) * 0.034);
      let leaf = length(vec2f((l.x - l.y * 0.6) / 0.019, (l.y + l.x * 0.35) / 0.0095));
      let long = 0.22 - 0.05 * abs(side);
      let has = step(0.45, h.x) * step(0.4, h.z) * step(u, long);
      return vec4f(mix(vec3f(0.14, 0.28, 0.08), vec3f(0.34, 0.44, 0.14), h.y) * (0.75 + 0.25 * step(0.0, hand)), has * max(step(abs(off), 0.004), step(leaf, 1.0) * step(0.03, u)));
    }
    let w = select(tall * (0.12 + 0.19 * sin(3.1416 * pow(t, 0.62)) + 0.06 * smoothstep(0.82, 1.0, t)), 0.055 + 0.105 * sqrt(t), h.x < 0.22);
    if (abs(x) > w) { return vec4f(0.0); }
    let n = x / w;
    let line = 0.28 + 0.4 * h.z;
    var color = mix(ink, vec3f(0.80, 0.74, 0.62), smoothstep(0.02, 0.0, abs(t - line) - 0.045) * step(0.4, h.z));
    color = mix(color, vec3f(0.42, 0.25, 0.15), step(t, 0.10));
    let shine = smoothstep(0.16, 0.04, abs(n + 0.42)) * step(0.10, t);
    return vec4f(color * (0.42 + 0.62 * sqrt(1.0 - n * n) - 0.14 * n) + 0.20 * shine, 1.0);
  }
  if (trade < 4.0) {
    if (h.x < 0.5) {
      // A pile of folded cloth.
      let k = floor(y / 0.045);
      if (k > 1.0 + floor(h.z * 5.0)) { return vec4f(0.0); }
      let c = fcHash(k, floor(h.w * 91.0), 5.0);
      let e = abs(fract(y / 0.045) - 0.5) * 2.0;
      let half = 0.13 + 0.02 * c.x - 0.02 * e * e;
      let tone = mix(ink, fcInk(c.y), 0.6) * (0.42 + 0.58 * sqrt(1.0 - 0.9 * e * e));
      return vec4f(tone * (0.95 - 1.6 * x), step(abs(x), half));
    }
    // A jacket on a stand.
    let u = (y - 0.12) / 0.40;
    if (u > 1.0) { return vec4f(0.0); }
    if (u < 0.0) { return vec4f(vec3f(0.30, 0.19, 0.11), step(abs(x), 0.009 + 0.07 * step(y, 0.014))); }
    var half = mix(0.108, 0.076, smoothstep(0.0, 0.42, u));
    if (u > 0.42) { half = mix(0.076, 0.122, smoothstep(0.42, 0.74, u)); }
    if (u > 0.78) { half = mix(0.122, 0.028, smoothstep(0.78, 0.90, u)); }
    if (abs(x) > half) { return vec4f(0.0); }
    let n = x / half;
    var cloth = mix(ink, vec3f(0.78, 0.70, 0.56), step(abs(x), (u - 0.45) * 0.10) + step(0.93, u));
    cloth = mix(cloth, vec3f(0.28, 0.17, 0.10), step(abs(u - 0.42), 0.028));
    return vec4f(cloth * (0.36 + 0.66 * sqrt(1.0 - n * n) - 0.16 * n) * (0.92 + 0.08 * sin(x * 160.0 + u * 5.0)), 1.0);
  }
  if (trade < 5.0) {
    if (h.x < 0.45) {
      // A cog wheel with five spokes.
      let r = 0.09 + 0.07 * h.z;
      let c = vec2f(x, y - r);
      let d = length(c);
      let turn = atan2(c.y, c.x) + h.w * 6.0;
      let rim = r - 0.014 + 0.014 * smoothstep(-0.4, 0.4, sin(turn * 16.0));
      let spoke = step(abs(fract(turn / 1.2566) - 0.5) * 1.2566 * d, 0.012);
      let on = step(d, rim) * max(max(step(r * 0.68, d), step(d, r * 0.26)), spoke);
      let metal = mix(vec3f(0.62, 0.42, 0.18), vec3f(0.40, 0.42, 0.42), step(0.5, h.y));
      return vec4f(metal * (0.62 + 0.38 * (c.y - c.x) / r), on);
    }
    // A radio in a wooden case.
    let wide = 0.10 + 0.04 * h.z;
    let c = vec2f(x, y - 0.09);
    let box = length(max(abs(c) - vec2f(wide - 0.02, 0.07), vec2f(0.0))) - 0.02;
    let grip = abs(length(vec2f(x / 0.075, (y - 0.175) / 0.05)) - 1.0) - 0.12;
    if (box > 0.0) { return vec4f(vec3f(0.30, 0.20, 0.12), step(grip, 0.0) * step(0.175, y)); }
    let dial = length(c - vec2f(wide * 0.52, 0.0));
    var front = mix(ink * 0.9, vec3f(0.74, 0.62, 0.42), step(c.x, wide * 0.15) * step(max(abs(c.x + wide * 0.38) - wide * 0.42, abs(c.y) - 0.055), 0.0) * step(0.45, fract(c.y / 0.018)));
    front = mix(front, vec3f(0.80, 0.72, 0.56), step(dial, 0.034));
    front = mix(front, vec3f(0.20, 0.12, 0.08), step(dial, 0.012));
    return vec4f(front * (0.72 + 2.4 * c.y - 0.6 * c.x) * (0.6 + 0.4 * smoothstep(0.0, -0.012, box)), 1.0);
  }
  // A glass jar with a wooden lid and a label.
  let tall = 0.16 + 0.12 * h.x;
  let w = 0.058 + 0.035 * h.z;
  let t = y / tall;
  if (t > 1.0 || abs(x) > w * (1.0 - 0.18 * smoothstep(0.80, 0.86, t))) { return vec4f(0.0); }
  let n = x / w;
  var color = mix(ink, vec3f(0.50, 0.52, 0.46), smoothstep(0.0, 0.02, t - 0.52 - 0.25 * h.w));
  color = mix(color, vec3f(0.84, 0.78, 0.64), step(abs(n), 0.62) * step(abs(t - 0.36), 0.13));
  color = mix(color, vec3f(0.44, 0.28, 0.15), step(0.86, t));
  return vec4f(color * (0.48 + 0.55 * sqrt(1.0 - n * n) - 0.12 * n) + 0.22 * smoothstep(0.12, 0.03, abs(n + 0.62)) * step(t, 0.84), 1.0);
}

fn fcShelf(q: vec2f, pixel: f32, s: f32, wall: vec3f, day: f32, lamp: f32) -> vec3f {
  let warm = vec3f(1.0, 0.62, 0.30) * lamp;
  // Cases of 1.28 m. Each has its own boards, so that no row runs through the whole shop.
  let bay = floor(q.x / 1.28);
  let bx = q.x - bay * 1.28;
  let g = fcHash(bay, 7.0, s);
  let pitch = 0.40 + 0.11 * floor(g.x * 2.99);
  let foot = 0.46 + 0.22 * g.y;
  let rows = floor((2.62 - foot) / pitch) - step(0.62, g.w);
  let top = foot + rows * pitch;
  let timber = mix(vec3f(0.34, 0.21, 0.12), mix(vec3f(0.50, 0.36, 0.22), vec3f(0.13, 0.24, 0.22), step(0.5, fract(s * 0.29))), step(0.45, fract(s * 0.17)));
  let side = min(bx, 1.28 - bx);
  if (q.y > top) {
    let near = 0.68 + 0.32 * smoothstep(0.0, 0.35, q.y - top);
    return mix(wall * near, timber * 1.2, step(q.y, top + 0.03)) * (day * 0.16 + warm * 0.34);
  }
  if (q.y < foot) {
    // Drawers below the boards.
    let cell = vec2f(0.4267, (foot - 0.06) / (1.0 + step(0.5, g.z)));
    let e = abs(fract(vec2f(bx, q.y - 0.06) / cell) - 0.5) * cell;
    let line = max(e.x - cell.x * 0.5, e.y - cell.y * 0.5) + 0.018;
    let front = mix(timber * (0.70 + 0.34 * smoothstep(0.012, 0.004, abs(line))), vec3f(0.70, 0.52, 0.26), step(length(e), 0.016));
    return front * step(0.06, q.y) * (0.72 + 0.28 * smoothstep(foot, foot - 0.10, q.y)) * (day * 0.22 + warm * (0.20 + 0.45 * q.y));
  }
  let board = floor((q.y - foot) / pitch);
  let y = q.y - foot - board * pitch;
  let main = fcTrade(s);
  let trade = select(main, floor(fract(g.z * 7.3) * 6.0), g.z > 0.78);
  let wide = mix(0.19, 0.31, fcHash(bay, board + 20.0, s).x);
  let slot = floor((bx - 0.03) / wide);
  let h = fcHash(slot + bay * 8.0, board, s);
  let x = bx - 0.03 - (slot + 0.5) * wide;
  let fits = step((slot + 1.0) * wide, 1.23);
  // The case is darker in its corners and behind the goods.
  var color = wall * 0.50 * (0.50 + 0.50 * smoothstep(0.0, 0.16, side)) * (0.55 + 0.45 * smoothstep(0.0, 0.16, y));
  if (trade < 1.0) {
    // Books of different width. Some lean, some lie in piles.
    let lean = bx + y * select(0.0, 0.26, h.z > 0.74);
    let at = lean / 0.046;
    let k = fcHash(floor(at) + bay * 40.0, board, s + 3.0);
    let bow = fract(at) * 2.0 - 1.0;
    let tall = min(0.19 + 0.12 * k.x, pitch - 0.08);
    var spine = fcInk(k.y) * (0.66 + 0.5 * k.w) * (0.40 + 0.60 * sqrt(1.0 - bow * bow));
    spine = mix(spine, vec3f(0.72, 0.60, 0.36), step(abs(y - tall * 0.74), 0.008) * step(0.4, k.z));
    let mean = mix(vec3f(0.27, 0.20, 0.13), color, smoothstep(0.20, 0.32, y));
    var row = mix(mix(color, spine, step(y, tall)), mean, smoothstep(0.018, 0.05, pixel));
    if (h.w < 0.32) {
      let layer = floor(y / 0.044);
      let c = fcHash(layer, slot + bay * 8.0, s + 9.0);
      let e = abs(fract(y / 0.044) - 0.5) * 2.0;
      row = mix(color, fcInk(c.y) * (0.45 + 0.55 * sqrt(1.0 - 0.9 * e * e)), fits * step(layer, floor(h.x * 5.0)) * step(abs(x + (c.x - 0.5) * 0.03), wide * (0.33 + 0.10 * c.z)));
    }
    color = row;
  } else if (trade < 2.0) {
    // Crates with fruit, or trays with loaves.
    let half = wide * 0.46;
    let bread = step(0.5, fract(s * 0.23 + 0.4 * step(0.8, h.z)));
    let r = mix(0.030, 0.052, bread) * (0.9 + 0.3 * h.y);
    let heap = 0.09 + (0.07 + 0.09 * h.x) * (1.0 - 0.8 * x * x / (half * half));
    let line = floor((y - 0.06) / (r * 1.25));
    let v = vec2f((fract(x / (r * 2.0) + 0.5 * line) - 0.5) * 2.0, (fract((y - 0.06) / (r * 1.25)) - 0.45) * 1.5);
    let ball = 0.34 + 0.62 * sqrt(max(1.0 - dot(v, v) * 0.9, 0.0)) + 0.20 * v.y;
    let ripe = mix(mix(mix(vec3f(0.72, 0.42, 0.10), vec3f(0.66, 0.13, 0.07), step(0.3, h.x)), vec3f(0.36, 0.48, 0.11), step(0.6, h.x)), vec3f(0.34, 0.14, 0.26), step(0.85, h.x));
    let goods = mix(ripe, vec3f(0.64, 0.38, 0.17) * (0.85 + 0.3 * h.y), bread) * mix(ball, 0.72, smoothstep(0.02, 0.05, pixel));
    let on = fits * step(h.w, 0.90) * step(abs(x), half);
    color = mix(color, goods, on * step(y, heap));
    let slat = 0.55 + 0.45 * step(0.22, fract(y / 0.036));
    color = mix(color, vec3f(0.52, 0.35, 0.19) * slat * (1.0 - 1.2 * x), on * step(y, 0.075));
  } else {
    let size = wide / 0.34;
    let on = fits * step(h.w, 0.88);
    color *= 1.0 - 0.45 * on * smoothstep(0.16, 0.03, length(vec2f(x - 0.02, y * 1.6)));
    let ware = fcWare(x / size, y / size, trade, fract(h * vec4f(1.0, 5.7, 3.1, 7.9)));
    color = mix(color, ware.xyz, ware.w * on);
  }
  // A pot with leaves in some of the gaps.
  if (h.w > 0.90) {
    let l = vec2f(x, y - 0.21);
    let crown = length(l / vec2f(0.115, 0.13)) + 0.22 * sin(atan2(l.y, l.x) * 8.0 + h.x * 9.0);
    color = mix(color, vec3f(0.60, 0.36, 0.23) * (0.9 - 4.0 * x), step(abs(x), 0.045 + 0.10 * y) * step(y, 0.11));
    color = mix(color, mix(vec3f(0.05, 0.16, 0.05), vec3f(0.24, 0.40, 0.10), clamp(h.z * 0.5 + l.y * 3.0, 0.0, 1.0)), smoothstep(1.0, 0.85, crown));
  }
  // A strip of light under every board.
  let glow = day * 0.27 + warm * (0.20 + 1.1 * smoothstep(0.0, pitch, y));
  color = mix(color, timber * 0.9, max(step(pitch - 0.032, y), step(side, 0.022)));
  return color * glow;
}

/**
 * One row of goods on the stage behind the pane, as round bodies on a plane. q.y starts at the
 * boards. The trade is the same as on the shelves. In w how much of the view they cover.
 */
fn fcGoods(q: vec2f, trade: f32, s: f32) -> vec4f {
  let slot = floor(q.x / 0.46);
  let h = fcHash(slot, 3.0, s);
  if (h.w < 0.24 || q.y < 0.0 || q.y > 0.80) { return vec4f(0.0); }
  // Large and small things stand at irregular distances.
  let size = 0.86 + 0.42 * fract(h.w * 9.7);
  let x = (q.x - (slot + 0.5 + (h.z - 0.5) * 0.34) * 0.46) / size;
  let y = q.y / size;
  if (trade > 1.5) { return fcWare(x, y, trade, fract(h * vec4f(1.0, 5.7, 3.1, 7.9))); }
  let glaze = fcInk(h.y);
  if (trade < 1.0) {
    if (h.x < 0.45) {
      // A pile of books. The pages show at one end.
      let k = floor(y / 0.05);
      if (k > 2.0 + floor(h.z * 4.0)) { return vec4f(0.0); }
      let b = fcHash(slot, k + 5.0, s);
      let bx = x + (b.y - 0.5) * 0.05;
      let cover = mix(mix(vec3f(0.52, 0.16, 0.10), vec3f(0.08, 0.27, 0.29), step(0.4, b.x)), vec3f(0.66, 0.50, 0.24), step(0.7, b.x));
      let edge = abs(fract(y / 0.05) - 0.5);
      let page = step(edge, 0.32) * step(0.07, bx);
      return vec4f(mix(cover, vec3f(0.80, 0.73, 0.58), page) * (0.65 + 0.35 * smoothstep(0.5, 0.36, edge)), step(abs(bx), 0.13 + 0.03 * b.z));
    }
    // A book that faces the street, with a frame and a round picture.
    let tall = 0.29 + 0.07 * h.z;
    let inner = max(abs(x) - 0.088, abs(y - tall * 0.5) - tall * 0.5 + 0.022);
    let moon = length(vec2f(x, y - tall * 0.58)) - 0.048;
    var cover = mix(glaze, vec3f(0.84, 0.72, 0.42), smoothstep(0.006, 0.003, abs(inner)));
    cover = mix(cover, vec3f(0.84, 0.72, 0.42), step(moon, 0.0) * step(0.0, length(vec2f(x - 0.018, y - tall * 0.62)) - 0.036));
    return vec4f(cover * (0.72 + 0.35 * y / tall), step(abs(x), 0.112) * step(y, tall));
  }
  // Baskets with loaves or fruit, each lit like a ball.
  let ripe = mix(mix(vec3f(0.74, 0.45, 0.18), vec3f(0.72, 0.16, 0.07), step(0.4, h.x)), vec3f(0.42, 0.54, 0.12), step(0.72, h.x));
  var color = vec4f(0.0);
  for (var i = 0; i < 5; i++) {
    let k = f32(i);
    let c = vec2f((select(k - 3.5, k - 1.0, i < 3)) * 0.098, select(0.262, 0.178, i < 3));
    let r = (vec2f(x, y) - c) / vec2f(0.064, 0.060);
    let d = dot(r, r);
    if (d < 1.0) { color = vec4f(ripe * (0.55 + 0.38 * sqrt(1.0 - d) + 0.26 * r.y - 0.10 * r.x), 1.0); }
  }
  let w = 0.125 + 0.32 * y;
  if (y < 0.165 && abs(x) < w) {
    let weave = 0.70 + 0.30 * step(0.5, fract(x / 0.052 + 0.5 * floor(y / 0.027))) * step(0.18, fract(y / 0.027));
    color = vec4f(vec3f(0.60, 0.40, 0.20) * weave * (0.55 + 0.45 * sqrt(1.0 - x * x / (w * w))) * (1.0 + 0.25 * step(0.143, y)), 1.0);
  }
  return color;
}

fn fcShop(p: vec2f, pixel: f32, dims: vec3f, dir: vec3f, a: vec4f, b: vec4f, day: f32, lamp: f32) -> vec3f {
  let o = vec3f(p, 0.0);
  let v = select(dir, vec3f(1e-4), abs(dir) < vec3f(1e-4));
  let inv = 1.0 / v;
  let to = (select(vec3f(0.0), dims, v > vec3f(0.0)) - o) * inv;
  var t = min(to.x, min(to.y, to.z));
  var hit = o + v * t;
  let warm = mix(vec3f(1.0, 0.48, 0.18), vec3f(1.0, 0.74, 0.44), b.x);
  let wall = fcWallColor(a.x);
  let open = day * (0.10 + 0.55 / (1.0 + hit.z * hit.z * 0.30));
  var light = vec3f(0.0);
  if (t == to.z) {
    light = fcShelf(hit.xy, pixel, floor(a.w * 97.0), wall, day, lamp);
  } else if (t == to.x) {
    light = fcShelf(hit.zy + vec2f(a.y * 7.0, 0.0), pixel, floor(a.w * 97.0), wall, day * 1.5, lamp);
  } else if (v.y < 0.0) {
    let tile = floor(hit.xz / 0.4);
    let shade = 0.82 + 0.18 * fcHash(tile.x, tile.y, 5.0).x;
    let seam = max(abs(fract(hit.x / 0.4) - 0.5), abs(fract(hit.z / 0.4) - 0.5));
    light = mix(vec3f(0.50, 0.38, 0.26), vec3f(0.44, 0.42, 0.36), step(0.5, a.z)) * shade * (0.75 + 0.25 * step(seam, 0.485)) * (open + warm * lamp * 0.55);
    let sun = abs(vec2f(fract((hit.x + hit.z * 0.55) / 1.6) - 0.5, hit.z - 0.9)) - vec2f(0.38, 0.6);
    light += vec3f(0.42, 0.30, 0.18) * day * step(max(sun.x, sun.y), 0.0);
  } else {
    let beam = step(0.80, fract(hit.z / 0.9));
    light = mix(vec3f(0.62, 0.56, 0.46), vec3f(0.30, 0.19, 0.11), beam) * (day * 0.16 + warm * lamp * 0.36);
  }
  light *= 0.6 + 0.4 * smoothstep(0.0, 0.5, min(min(hit.x, dims.x - hit.x), min(hit.y, dims.y - hit.y)) + 0.06);

  // The counter with a slatted front.
  let cx = mix(0.5, dims.x - 2.4, b.z);
  let k = fcBox(o, inv, vec3f(cx, 0.0, dims.z * 0.42), vec3f(cx + 1.9, 0.98, dims.z * 0.42 + 0.6));
  if (k.x < t) {
    t = k.x;
    hit = o + v * t;
    let up = step(0.93, hit.y);
    let wood = mix(vec3f(0.36, 0.21, 0.11), vec3f(0.12, 0.26, 0.24), step(0.6, b.y));
    let slat = 0.55 + 0.45 * smoothstep(0.08, 0.2, abs(fract(hit.x / 0.11) - 0.5) * 2.0);
    light = mix(wood * slat, vec3f(0.60, 0.50, 0.36), up) * (day * 0.30 + warm * lamp * (0.25 + 0.5 * hit.y));
  }

  // A stage behind the pane with goods in two rows, so that something stands within reach.
  let show = day * 0.60 + warm * lamp * 0.52;
  let high = 0.50;
  let m = fcBox(o, inv, vec3f(-1.0, 0.0, 0.07), vec3f(dims.x + 1.0, high, 0.66));
  if (m.x < t) {
    t = m.x;
    hit = o + v * t;
    let wood = mix(vec3f(0.50, 0.33, 0.19), vec3f(0.62, 0.54, 0.42), step(0.5, b.y));
    let front = step(1.5, m.y);
    // Boards on top, panels in front.
    let seam = mix(abs(fract(hit.z / 0.147) - 0.5), abs(fract(hit.x / 0.55) - 0.5), front);
    let panel = max(abs(fract(hit.x / 0.55) - 0.5) * 0.55 - 0.21, abs(hit.y - 0.25) - 0.17);
    // Some fronts are painted, some have slats.
    let coat = mix(wood, fcInk(fract(b.y * 7.0)) * 0.85, front * step(0.35, fract(b.y * 3.7)));
    let slats = mix(1.0, 0.55 + 0.45 * smoothstep(0.10, 0.24, abs(fract(hit.x / 0.09) - 0.5) * 2.0), front * step(0.7, fract(b.y * 5.3)) * smoothstep(0.03, 0.012, pixel));
    // The board on top throws a shadow.
    let lip = mix(1.0, 0.45 + 0.55 * smoothstep(0.0, 0.09, high - 0.035 - hit.y) + 0.55 * step(high - 0.035, hit.y), front);
    let line = mix(smoothstep(0.5, 0.47, seam), 1.0 - 0.45 * smoothstep(0.012, 0.004, abs(panel)), front);
    // The goods keep the light away from the boards around their feet.
    let own = fcHash(floor(hit.x / 0.46), 3.0, floor(a.w * 97.0));
    let near = (fract(hit.x / 0.46) - 0.5 - (own.z - 0.5) * 0.34) * 0.46;
    let foot = smoothstep(0.20, 0.06, length(vec2f(near, (hit.z - 0.30) * 0.8))) * (1.0 - front) * step(0.24, own.w);
    light = coat * slats * lip * (0.72 + 0.28 * line) * (1.0 - 0.45 * foot) * show * mix(0.95, 0.62 + 0.5 * hit.y, front);
  }
  // Leaves in the window: some plants on the stage, some shoots from the ceiling.
  let z = 0.60;
  let q = o + v * (z * inv.z);
  if (z * inv.z < t && (b.w > 0.55 || q.y > dims.y - 1.0)) {
    let grow = high + 0.1 + 0.85 * pow(fcNoise(vec2f(q.x * 1.1, 1.0), floor(b.w * 61.0)), 2.0) * step(0.55, b.w) * step(high, q.y);
    let hang = dims.y - 0.12 - 0.75 * pow(fcNoise(vec2f(q.x * 1.7, 9.0), floor(a.w * 31.0)), 2.0) * step(0.4, a.y);
    let leaf = fcLeaves(q.xy, 0.15, max(smoothstep(grow + 0.12, grow - 0.12, q.y) * step(0.55, b.w), smoothstep(hang - 0.1, hang + 0.1, q.y)), 7.0);
    light = mix(light, mix(vec3f(0.045, 0.14, 0.035), vec3f(0.20, 0.34, 0.08), leaf.z) * leaf.y * (day * 0.62 + warm * lamp * 0.42), leaf.x);
  }

  let trade = fcTrade(floor(a.w * 97.0));
  let fade = smoothstep(0.034, 0.016, pixel);
  if (fade > 0.0) {
    for (var row = 1; row >= 0; row--) {
      let gz = select(0.21, 0.47, row == 1);
      let gt = gz * inv.z;
      if (gt > t) { continue; }
      let gq = p + v.xy * gt;
      // The goods at the back stand on a step.
      let base = high + select(0.0, 0.13, row == 1);
      if (row == 1 && gq.y > high && gq.y < base) {
        light = mix(light, vec3f(0.56, 0.42, 0.27) * show * (0.55 + 2.6 * (gq.y - high)), fade);
        continue;
      }
      let goods = fcGoods(vec2f(gq.x + f32(row) * 0.23, gq.y - base), trade, floor(a.w * 97.0) + f32(row) * 17.0);
      light = mix(light, goods.xyz * show * select(1.05, 0.80, row == 1), goods.w * fade);
    }
  }

  // Three lamps in a row.
  let spacing = dims.x / 3.0;
  let lz = dims.z * 0.36;
  let at = o + v * (lz * inv.z);
  let lx = (floor(at.x / spacing) + 0.5) * spacing;
  let g = vec2f(at.x - lx, at.y - (dims.y - 0.85));
  if (lz * inv.z < t && abs(g.x) < 0.3) {
    let shade = max(abs(g.x) - 0.17 + 0.5 * max(g.y, 0.0), abs(g.y) - 0.13);
    light = mix(light, vec3f(0.05), step(abs(g.x), 0.008) * step(0.1, g.y));
    light = mix(light, mix(vec3f(0.60, 0.42, 0.22), wall, 0.4) * day * 0.5 + warm * lamp * (1.6 + 1.8 * smoothstep(0.1, -0.13, g.y)), step(shade, 0.0));
    light += warm * lamp * 0.22 * exp(-dot(g, g) * 26.0);
  }
  return light;
}

/**
 * What a pane mirrors: sky with clouds, a skyline on the horizon, and streets below it. The
 * direction is in the space of the wall, x along it, y up and z away from it.
 */
fn fcMirror(r: vec3f, s: f32, day: f32, dusk: f32) -> vec3f {
  let up = max(r.y, 0.0);
  let high = sqrt(up);
  let blue = mix(vec3f(0.36, 0.53, 0.70), vec3f(0.035, 0.15, 0.47), smoothstep(0.05, 0.9, high)) * day;
  let evening = mix(vec3f(0.62, 0.30, 0.20), vec3f(0.035, 0.075, 0.22), smoothstep(0.0, 0.62, high)) * dusk;
  var sky = blue + evening;
  // Most panes see either clouds or houses. The branches save the noise of the other half.
  if (r.y > 0.03) {
    let q = r.xz / (up + 0.16) * vec2f(0.9, 0.55) + s * 3.7;
    let cloud = smoothstep(0.44, 0.86, fcNoise(q * 1.3, 3.0));
    sky = mix(sky, vec3f(0.88, 0.86, 0.80) * day + vec3f(0.42, 0.22, 0.22) * dusk, cloud * 0.62 * smoothstep(0.03, 0.25, up));
  }
  if (r.y > 0.25) { return sky; }
  // Other houses and towers stand between the wall and the sky.
  let way = r.x / (abs(r.z) + 0.35) * 5.0 + s * 7.0;
  let house = fcHash(floor(way), 0.0, s);
  let roof = 0.035 + 0.20 * house.x * house.x;
  let front = mix(vec3f(0.09, 0.15, 0.17), vec3f(0.36, 0.29, 0.20), house.y * house.y) * (0.72 + 0.28 * fract(way)) * day + vec3f(0.05, 0.045, 0.07) * dusk + vec3f(0.55, 0.30, 0.12) * dusk * 0.35 * step(0.55, house.z);
  let street = vec3f(0.13, 0.17, 0.08) * day + vec3f(0.05, 0.035, 0.03) * dusk;
  let land = mix(front, street, smoothstep(-0.03, -0.30, r.y));
  return mix(land, sky, smoothstep(roof - 0.012, roof + 0.012, r.y));
}
`);

/** A round pool: a tiled floor seen through clear water that moves around the jets. */
const POOL = wgsl(/* wgsl */ `
fn fcPool(uv: vec2f, pixel: vec2f, dir: vec3f, r: f32, day: f32, dusk: f32, awake: f32, t: f32) -> vec3f {
  let size = max(pixel.x, pixel.y);
  let near = smoothstep(0.30, 0.03, size);
  // Slow swell, and rings where the twelve jets of the fountain fall into the water.
  var bend = 0.055 * vec2f(sin(uv.y * 4.3 + 1.8 * sin(uv.x * 1.9 + t * 0.7) - t * 0.9), sin(uv.x * 3.9 + 1.7 * sin(uv.y * 2.3 - t * 0.6) + t * 0.8));
  bend += 0.030 * near * vec2f(sin(uv.y * 13.0 + 2.1 * sin(uv.x * 5.3 - t * 1.3) + t * 1.7), sin(uv.x * 11.0 + 2.3 * sin(uv.y * 6.1 + t * 1.1) - t * 1.9));
  let k = floor((atan2(uv.y, uv.x) / 6.28319 + 1.0) * 12.0);
  let jet = (k + 0.5) * 0.523599;
  let reach = 0.15 + (r - 0.39) * select(0.62, 0.44, fract(k * 0.5) > 0.25);
  let off = uv - vec2f(cos(jet), sin(jet)) * reach;
  let drop = length(off);
  bend += off / max(drop, 0.02) * sin(drop * 34.0 - t * 8.0) * exp(-drop * 3.6) * 0.16 * near;

  let d = normalize(vec3f(dir.xy + bend, max(dir.z, 0.03)));
  let under = d.xy * 0.75;
  let down = sqrt(1.0 - dot(under, under));
  let path = 0.55 / down;
  let q = uv + under * path;
  let far = length(q);

  // Glass tiles in rings, with petals around the lotus.
  let turn = atan2(q.y, q.x);
  let ring = floor(far / 0.16);
  let count = max(6.0, floor(ring * 6.2832 * 0.9));
  let along = (turn / 6.2832 + 0.5) * count + ring * 0.37;
  let tile = fcHash(floor(along), ring, 3.0);
  let petal = far / r - 0.60 - 0.17 * cos(turn * 8.0);
  var floorColor = mix(vec3f(0.10, 0.42, 0.44), vec3f(0.07, 0.27, 0.40), smoothstep(-0.02, 0.02, petal));
  floorColor = mix(floorColor, vec3f(0.78, 0.66, 0.38), smoothstep(0.045, 0.025, abs(petal)));
  floorColor = mix(floorColor, vec3f(0.66, 0.72, 0.62), smoothstep(0.10, 0.06, abs(far / r - 0.26)));
  let fine = smoothstep(0.05, 0.015, size);
  floorColor *= mix(0.92, 0.66 + 0.52 * tile.x, fine);
  let joint = min(0.5 - abs(fract(along) - 0.5), (0.5 - abs(fract(far / 0.16) - 0.5)) * 1.1);
  floorColor = mix(floorColor, vec3f(0.44, 0.50, 0.46), smoothstep(0.08, 0.04, joint) * fine * 0.7);

  // Bright lines of refracted sun wander over the floor.
  let c = q * 2.7 + bend * 9.0;
  let net = 1.0 - abs(sin(c.x + 1.3 * sin(c.y * 1.3)) + sin(c.y * 1.2 + 1.5 * sin(c.x * 0.9))) * 0.5;
  let caustic = pow(max(net, 0.0), 7.0);
  let shade = 0.40 + 0.60 * smoothstep(r + 0.12, r - 0.55, far);
  let clear = exp(-path * vec3f(1.55, 0.36, 0.30));
  let lit = day * (0.30 + 0.62 * caustic) * shade;
  // Lamps under the rim at night.
  let lamps = dusk * (0.25 + 0.75 * awake) * vec3f(0.42, 1.0, 0.82) * (0.10 + 0.95 * exp(-max(r - far, 0.0) * 1.1)) * (1.0 + 0.9 * caustic);
  var light = floorColor * clear * (lit + lamps) + vec3f(0.010, 0.060, 0.062) * day * path;

  // Water mirrors little from above and much at a flat angle. The material adds the sky, so this
  // is mostly the houses and trees around the square.
  let fresnel = 0.02 + 0.62 * pow(1.0 - d.z, 4.0);
  let seen = fcMirror(normalize(vec3f(d.x, d.z * 0.5, d.y)), 0.37, day, dusk) * vec3f(0.62, 0.80, 0.82);
  light = mix(light, seen, fresnel);
  let foam = smoothstep(0.17, 0.03, drop + 0.05 * sin(atan2(off.y, off.x) * 5.0 + t * 2.3 + k)) * near;
  return mix(light, vec3f(0.78, 0.88, 0.86) * (day * 0.55 + dusk * 0.10), foam * 0.55);
}
`);

/** Strands of falling water, which get faster and whiter on their way down. */
const FALL = wgsl(/* wgsl */ `
fn fcFall(uv: vec2f, pixel: vec2f, own: f32, day: f32, dusk: f32, awake: f32, t: f32) -> vec3f {
  let down = max(uv.y, 0.0);
  let way = sqrt(down + 0.01) * 5.2 - t * 5.5 + own * 23.0;
  let fine = smoothstep(0.02, 0.004, max(pixel.x, pixel.y));
  let sway = 0.8 * sin(way * 0.9 + own * 40.0);
  let broad = 0.5 + 0.5 * sin(way * 1.7 + 1.6 * sin(uv.x * 41.0 + sway));
  let thin = 0.5 + 0.5 * sin(way * 4.6 + 2.2 * sin(uv.x * 97.0 - sway));
  let white = clamp(0.12 + 0.42 * broad * broad + 0.34 * thin * thin * fine + 0.5 * down * down, 0.0, 1.0);
  let lit = day * 0.52 + dusk * (0.10 + 0.30 * awake);
  return mix(vec3f(0.24, 0.50, 0.52), vec3f(0.90, 0.97, 0.95), white) * lit;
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
 * both ends of bays of 1.25 m. A seed from 2 marks panes that reach down to the floor, a seed
 * from 4 shops and a seed from 6 shops above a low sill. From 8 on it is no window but the water
 * of a round pool, and the rest of the seed is its radius in metres. From 60 on it is water that
 * falls, with metres across and downwards as uv.
 *
 * Result: light from inside with the reflection on the pane, and in w how much of the view a
 * curtain covers.
 */
export const windowRoom = wgslFn<[...Args, time: import('three/webgpu').Node<'float'>]>(
  /* wgsl */ `
fn windowRoom(uv: vec2f, pixel: vec2f, dir: vec3f, mark: f32, day: f32, dusk: f32, awake: f32, time: f32) -> vec4f {
  if (mark >= 60.0) { return vec4f(fcFall(uv, pixel, mark - 60.0, day, dusk, awake, time), 0.0); }
  if (mark >= 8.0) { return vec4f(fcPool(uv, pixel, dir, mark - 8.0, day, dusk, awake, time), 0.0); }
  let kind = floor(mark * 0.5);
  let seed = mark - kind * 2.0;
  let s = floor(seed * 4093.0);
  let h = fcHash(s, 1.0, 7.0);
  let deep = kind > 0.5;
  let dims = vec3f(select(3.6, 4.4, deep), select(2.85, 3.25, deep), 3.2 + h.x * 1.6);
  let at = uv + vec2f(0.95 + h.y * 0.6, select(select(0.85, 0.02, deep), 0.48, kind > 2.5));
  let cell = floor(at / dims.xy);
  let p = at - cell * dims.xy;
  let a = fcHash(cell.x, cell.y, s + 11.0);
  let b = fcHash(cell.x, cell.y, s + 23.0);
  let shop = kind > 1.5;
  // Few people are at home in a sleeping block. Window by window they light their lamps as it wakes.
  let up = clamp((awake - 0.5) * 2.1, 0.0, 1.0);
  let on = step(h.z, mix(select(0.20, 0.42, shop), select(0.95, 0.99, shop), up));
  // A few lamps burn by day too and give the rooms a warm heart.
  let lamp = on * (dusk * select(1.45, 1.75, shop) + day * 0.16) * (0.60 + 0.70 * h.w);
  let facing = clamp(dir.z, 0.0, 1.0);
  let q = uv + dir.xy / max(dir.z, 0.12) * 0.09;
  let soft = max(pixel.x, 0.004);
  var light = vec3f(0.0);
  var cover = 0.0;
  var cloth = mix(vec3f(0.74, 0.67, 0.55), vec3f(0.64, 0.36, 0.22), step(0.55, b.y));
  cloth = mix(cloth, vec3f(0.42, 0.48, 0.34), step(0.8, b.y));
  // Furniture that is smaller than a pixel only flickers. Far windows show the mean of their room.
  let far = smoothstep(0.06, 0.15, max(pixel.x, pixel.y));
  if (far > 0.99) {
    cover = 0.2;
  } else if (shop) {
    light = fcShop(p, pixel.x, dims, dir, a, b, day, lamp);
    // Some shops have lowered their blinds a little.
    let hem = 3.02 - (0.2 + 0.9 * h.w) * step(0.45, a.z);
    cover = smoothstep(hem - soft, hem + soft, q.y);
    let slat = 0.80 + 0.20 * smoothstep(0.2, 0.35, abs(fract(q.y / 0.09) - 0.5) * 2.0) * smoothstep(0.05, 0.02, pixel.y);
    light = mix(light, cloth * slat * (day * 0.26 + vec3f(1.0, 0.62, 0.32) * lamp * 0.5), cover);
  } else {
    light = fcRoom(p, dims, dir, a, b, day, lamp);
    let bay = abs(fract(q.x / 1.25 + 0.5) - 0.5) * 1.25;
    let width = 0.10 + 0.30 * h.w * step(0.25, a.w);
    let hem = width + sin(q.y * 2.1 + s) * 0.012;
    cover = smoothstep(hem + soft, hem - soft, bay) * step(select(0.2, 0.5, deep), a.z);
    let fold = 0.68 + 0.32 * sin(bay * 92.0 + sin(q.y * 1.7 + s) * 0.7) * smoothstep(0.03, 0.008, pixel.x);
    let shine = cloth * fold * (day * 0.30 + vec3f(1.0, 0.62, 0.32) * lamp * 0.62);
    light = mix(light, shine, cover);
  }
  if (far > 0.0) {
    // By day a room is a dark hole behind its glass. Here and there a pale curtain is drawn.
    let drawn = step(0.84, a.z) * (0.35 + 0.65 * b.z);
    let hole = mix(fcWallColor(a.x), vec3f(0.24, 0.42, 0.54), 0.8) * (0.06 + 0.16 * a.y * a.y);
    let mean = hole * day + mix(fcWallColor(a.x), vec3f(0.46, 0.37, 0.27), 0.5) * vec3f(1.0, 0.60, 0.30) * lamp * 0.50;
    light = mix(light, mix(mean, cloth * (day * 0.24 + vec3f(1.0, 0.62, 0.32) * lamp * 0.55), 0.06 + 0.8 * drawn), far);
  }
  // Panes are never flat: long waves bend what they mirror.
  let bend = (h.xy - 0.5) * 0.05 + sin(uv.yx * vec2f(1.9, 2.3) + s) * vec2f(0.012, 0.008);
  // In the evening a lit room outshines the dark sky in its panes.
  let gloss = (0.10 + 0.86 * pow(1.0 - facing, 2.6)) * (1.0 - 0.55 * dusk * on);
  let seen = fcMirror(normalize(vec3f(dir.xy + bend, max(dir.z, 0.02))), fract(seed * 7.0), day, dusk);
  var view = mix(light, seen, gloss);
  // Far houses have no bars of their own. The glass draws them, as wide as the pixel needs them.
  let framed = smoothstep(0.05, 0.10, pixel.x);
  if (framed > 0.0) {
    let wide = select(0.075, 0.10, deep);
    let post = fcStripe(uv.x + wide * 0.5, 1.25, wide, pixel.x);
    // Tall panes of far houses run over several floors.
    let level = uv.y - floor(uv.y / 3.4) * 3.4;
    let bar = clamp((pixel.y * 0.5 + 0.045 - abs(level - select(1.42, 2.36, deep))) / pixel.y, 0.0, 0.09 / max(pixel.y, 0.09));
    let foot = clamp((0.10 - level) / pixel.y + 0.5, 0.0, 1.0);
    let wood = mix(mix(vec3f(0.20, 0.13, 0.085), vec3f(0.44, 0.28, 0.16), step(0.36, h.y)), vec3f(0.62, 0.59, 0.53), step(0.7, h.y));
    view = mix(view, wood * (day * 0.40 + dusk * 0.05), max(max(post, bar), foot) * framed);
  }
  return vec4f(view, cover);
}`,
  [HELPERS, SHOP, POOL, FALL],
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
  // Single leaves are worth their price only up close. Far panes show green below and air above.
  let tiny = smoothstep(0.08, 0.18, max(pixel.x, pixel.y));
  let mass = smoothstep(3.6, 0.6, uv.y + steep.y * 0.7) * (0.28 + 0.72 * awake);
  let plain = mix(view, vec3f(0.115, 0.185, 0.065) * (sun * 0.75 + lamp * 0.45), mass * 0.8);
  for (var i = select(-1, 2, tiny < 0.99); i >= 0; i--) {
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
  view = mix(view, plain, tiny);
  let steam = fcNoise(uv * vec2f(1.3, 0.7), s + 31.0);
  return vec4f(view, smoothstep(0.35, 0.95, steam));
}`,
  [HELPERS],
);

/**
 * The glass front of a tower: floors of 3.4 m, panes of 1.5 m, rooms of two panes, a planted
 * floor every twelve storeys and tall fields of solar glass. Slabs and fins stand in front of the
 * glass, so a slanted view shows their sides and closes the facade. Every stripe is filtered by the
 * size of the pixel, so the facade turns into its own average with distance.
 *
 * The four vectors come from `FRONTS` and make the difference between the finishes.
 *
 * Columns: albedo + roughness, light + glass share, tilt xy + occlusion + metalness, F0.
 */
export const curtainWall = wgslFn<
  [
    ...Args,
    form: import('three/webgpu').Node<'vec4'>,
    more: import('three/webgpu').Node<'vec4'>,
    pale: import('three/webgpu').Node<'vec4'>,
    edge: import('three/webgpu').Node<'vec4'>,
  ]
>(
  /* wgsl */ `
fn curtainWall(uv: vec2f, pixel: vec2f, dir: vec3f, seed: f32, day: f32, dusk: f32, awake: f32, form: vec4f, more: vec4f, pale: vec4f, edge: vec4f) -> mat4x4<f32> {
  let s = floor(seed * 251.0);
  let pane = floor(uv / vec2f(1.5, 3.4));
  let f = uv - pane * vec2f(1.5, 3.4);
  let size = max(pixel.x / 1.5, pixel.y / 3.4);
  let near = 1.0 - smoothstep(0.16, 0.5, size);
  let dry = 1.0 - awake;
  let steep = dir.xy / max(dir.z, 0.10);

  // How far the front of fins and slabs is shifted against the glass behind them
  let shift = clamp(steep, vec2f(-4.0), vec2f(4.0)) * vec2f(more.x, form.y);
  let slab = fcStripe(uv.y - min(shift.y, 0.0), 3.4, min(form.x + abs(shift.y), 3.4), pixel.y);
  let brow = fcStripe(uv.y - shift.y, 3.4, form.x, pixel.y);
  let start = uv.x + form.w * 0.5;
  let fin = fcStripe(start - min(shift.x, 0.0), form.z, min(form.w + abs(shift.x), form.z), pixel.x);
  let nose = fcStripe(start - shift.x, form.z, form.w, pixel.x);
  let bar = fcStripe(uv.x + 0.028, 1.5, 0.056, pixel.x);
  let rail = fcStripe(uv.y - 1.30, 3.4, 0.045, pixel.y);
  let garden = fcStripe(uv.y - 11.0 * 3.4, 12.0 * 3.4, 3.4, pixel.y);

  // Planted troughs on the slabs, with a ragged line on top
  var hedge = 0.0;
  var leaves = vec3f(0.088, 0.180, 0.026);
  if (more.z > 0.0) {
    let y = uv.y - shift.y - form.x;
    let row = floor(y / 3.4);
    let swell = 0.5 + 0.5 * sin(uv.x * 0.39 + row * 2.3 + s);
    var grown = more.z * (0.28 + 0.62 * swell + 0.55 * fcNoise(vec2f(uv.x * 1.5, row * 3.7), s + 61.0));
    if (pixel.y < 0.12 && y - row * 3.4 < more.z * 1.7) {
      let leaf = fcLeaves(vec2f(uv.x, y), 0.26, 1.0, s + 3.0);
      let crown = mix(vec3f(0.040, 0.105, 0.020), vec3f(0.150, 0.240, 0.045), leaf.z) * (0.30 + 0.85 * leaf.y * leaf.x);
      let fine = smoothstep(0.12, 0.03, pixel.y);
      leaves = mix(leaves, crown, fine);
      // Single leaves make the outline.
      grown += (leaf.z - 0.5) * 0.5 * fine;
    }
    hedge = fcStripe(y, 3.4, max(grown, 0.02), pixel.y);
    // Light on top, shade at the foot
    leaves *= mix(0.55 + 0.85 * clamp((y - row * 3.4) / max(grown, 0.1), 0.0, 1.0), 1.0, smoothstep(0.2, 1.0, pixel.y));
    leaves = mix(leaves, vec3f(0.24, 0.18, 0.075), dry * 0.8);
  }

  let shell = max(slab, fin);
  let plant = hedge * (1.0 - shell);
  let metal = (1.0 - shell - plant) * max(bar, rail) * (1.0 - garden * 0.6);
  let glass = max(1.0 - shell - plant - metal, 0.0);

  // Tall fields decide where the solar panes are. They stay visible from far away.
  // They are read at the centre of the pane, so that a field never ends in the middle of one.
  var solarShare = 0.0;
  if (more.y > 0.0) {
    let field = fcNoise((pane + 0.5) * vec2f(1.5, 3.4) / vec2f(8.0, 38.0) + s * 3.1, s);
    solarShare = smoothstep(0.58, 0.68, field) * (1.0 - garden) * more.y;
  }
  let hp = fcHash(pane.x, pane.y, s);
  let solar = mix(solarShare, step(hp.z, solarShare), near);

  let room = vec2f(floor(uv.x / 3.0), pane.y);
  let a = fcHash(room.x, room.y, s + 11.0);
  let b = fcHash(room.x, room.y, s + 23.0);
  // Whole floors are lit, or blocks of rooms above each other. The floors between them are dark.
  // Beyond one pixel per room and per floor both turn into their average.
  // By day nothing of it is visible, so it costs nothing.
  var lamp = 0.0;
  var warm = vec3f(0.0);
  if (dusk > 0.0) {
    let storey = fcHash(pane.y, 1.0, s + 40.0);
    let block = fcHash(floor(uv.x / 9.0), floor(pane.y / 5.0), s + 41.0);
    let use1 = mix(0.34, 1.0, clamp((awake - 0.5) * 2.1, 0.0, 1.0));
    let row = step(storey.x, edge.w * use1);
    let stack = step(block.x, 0.30 * use1) * step(storey.y, 0.86) * (1.0 - row);
    let melt = smoothstep(0.4, 1.0, pixel.x / 3.0);
    let blur = smoothstep(0.6, 1.4, pixel.y / 3.4);
    let some = mix(step(a.z, 0.93), 0.93, melt) * row + mix(step(a.z, 0.86), 0.86, melt) * stack;
    let few = mix(step(a.z, 0.07), 0.07, melt) * (1.0 - row) * (1.0 - stack) * use1;
    let bright = row * (0.80 + 0.45 * storey.w) + stack * (0.55 + 0.55 * block.w) + 0.45 * (1.0 - row) * (1.0 - stack);
    lamp = mix((some + few) * bright, (edge.w + 0.22) * use1, blur) * dusk * mix(1.0, 0.72 + 0.56 * b.w, near);
    // Three temperatures: most of the light is warm, some is neutral, a little is cool.
    let hue = mix(select(block.y, storey.z, row > 0.5), 0.5, blur);
    warm = select(select(vec3f(0.66, 0.84, 1.0), vec3f(1.0, 0.72, 0.41), hue < 0.90), vec3f(1.0, 0.45, 0.13), hue < 0.60);
  }

  // From afar a room is one colour.
  var inside = vec3f(0.060, 0.068, 0.066) * day * (0.75 + 0.5 * mix(0.5, a.y, near)) + warm * lamp * 1.35;
  let gardenFar = vec3f(0.070, 0.125, 0.036) * (day * 0.9 + 0.04) + vec3f(1.0, 0.66, 0.30) * dusk * 0.075 * (0.3 + 0.7 * awake);
  inside = mix(inside, gardenFar, garden);
  // Furniture is worth its price only on panes of more than six pixels.
  let clear = 1.0 - smoothstep(0.07, 0.17, size);
  if (clear > 0.01 && glass > 0.01 && solar < 0.99) {
    var view = vec3f(0.0);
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
        let light = (day * (0.95 - f32(i) * 0.17) + dusk * vec3f(1.0, 0.66, 0.30) * (0.05 + 0.32 * smoothstep(1.2, 3.4, q.y)) * (0.3 + 0.7 * awake)) * leaf.y;
        view = mix(view, mix(vec3f(0.055, 0.15, 0.035), vec3f(0.22, 0.33, 0.075), leaf.z) * light, leaf.x);
      }
      view = mix(view, mix(view, vec3f(fcLuma(view)) * vec3f(1.3, 1.05, 0.6), 0.7), dry);
    } else {
      view = fcRoom(vec2f(uv.x - room.x * 3.0, max(f.y - 0.36, 0.0)), vec3f(3.0, 3.04, 4.2), dir, a, b, day, lamp * 1.4) + warm * lamp * 0.14;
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
    inside = mix(inside, view, clear);
  }
  // The slab above throws a shadow on the pane.
  let under = mix(0.86, 1.0 - 0.5 * exp(-(3.4 - f.y) * 4.5), near);

  let facing = clamp(dir.z, 0.0, 1.0);
  let f0 = mix(mix(vec3f(0.135, 0.165, 0.178), vec3f(0.082, 0.098, 0.104), near) * pale.xyz, vec3f(0.060, 0.082, 0.100), solar);
  // The planted floors have no panes at all.
  let open = garden * glass;
  let fresnel = (f0 + (1.0 - f0) * pow(1.0 - facing, 5.0)) * (1.0 - garden);
  var cells = vec3f(0.0);
  if (solar > 0.0) {
    let grid = fcStripe(uv.x, 0.16, 0.004, pixel.x) + fcStripe(uv.y, 0.16, 0.004, pixel.y) + 0.35 * fcStripe(uv.x + 0.053, 0.0533, 0.0016, pixel.x);
    cells = mix(mix(vec3f(0.010, 0.042, 0.058), vec3f(0.016, 0.066, 0.074), mix(0.5, hp.x, near)), vec3f(0.115, 0.15, 0.15), min(grid, 1.0) * 0.6);
  }
  // Panes never sit perfectly flat, so each one reflects another piece of the sky.
  let calm = 1.0 - smoothstep(0.10, 0.45, size);
  let bend = (f - vec2f(0.75, 1.88)) * vec2f(0.0045, 0.0022);
  let lean = (hp.xy - 0.5) * vec2f(0.034, 0.040) + bend;
  let gloss = mix(pale.w, 0.12, solar) + 0.76 * pow(1.0 - facing, 2.8);
  // Slabs, fins and leaves hide the pane and its mirror image.
  var seen = vec3f(0.0);
  if (glass > 0.003 && garden < 0.997) {
    seen = fcMirror(normalize(vec3f(dir.xy + 2.0 * lean * calm * max(facing, 0.15), max(dir.z, 0.02))), fract(seed * 5.0), day, dusk) * pale.xyz * mix(1.0, 0.78 + 0.44 * hp.w, calm);
  }
  let view = mix(inside * (1.0 - fresnel) * vec3f(0.86, 0.95, 0.92) * (1.0 - solar), seen, gloss * (1.0 - garden));
  // A line of light below every planted floor. It keeps its strength when it is thinner than a pixel.
  let line = fcStripe(uv.y - shift.y + 0.02, 12.0 * 3.4, 0.26, pixel.y) * (1.0 - fin);
  let ring = mix(vec3f(0.10, 0.92, 0.80), vec3f(1.0, 0.60, 0.22), step(0.5, more.w)) * line * dusk * (0.2 + 0.8 * awake) * 2.6;
  let light = view * under * glass + ring;

  let tone = mix(1.0, 0.94 + 0.10 * a.x, near);
  var dirt = 0.0;
  if (dry > 0.01) { dirt = fcNoise(uv * vec2f(1.3, 0.24), s + 9.0); }
  let dust = dry * (0.05 + 0.10 * dirt);
  let ceramic = vec3f(0.725, 0.695, 0.635) * tone;
  let bronze = mix(vec3f(0.40, 0.315, 0.215), vec3f(0.62, 0.58, 0.51), 0.35);
  let band = slab * (1.0 - fin);
  var albedo = ceramic * (band * edge.xyz + min(fin, shell)) + bronze * metal + leaves * plant + glass * (mix(vec3f(0.010, 0.014, 0.014), cells, solar) + vec3f(0.50, 0.44, 0.35) * dust);
  albedo *= mix(1.0, 0.72, dry * shell * dirt);

  var tilt = (1.0 - garden) * lean * calm * glass;
  let g = uv.y - shift.y - floor((uv.y - shift.y) / 3.4) * 3.4;
  let lip = smoothstep(0.05, 0.0, g) - smoothstep(form.x - 0.06, form.x - 0.01, g) * step(g, form.x);
  tilt.y -= lip * 0.45 * band * smoothstep(0.02, 0.006, pixel.y);
  // The sides of fins and slabs face sideways, down or up.
  tilt.x -= sign(shift.x) * 0.80 * max(fin - nose, 0.0);
  tilt.y -= sign(shift.y) * 0.80 * max(slab - brow, 0.0) * (1.0 - fin);
  let rough = 0.40 * shell + 0.36 * metal + 0.9 * plant + glass * (0.030 + 0.075 * (1.0 - calm) + dust * 1.2 + solar * 0.05 + garden * 0.8);
  let occlusion = mix(0.9, mix(1.0, under, 1.0 - max(slab, plant)), near);
  return mat4x4<f32>(
    vec4f(albedo, rough),
    vec4f(light, glass),
    vec4f(tilt, occlusion, metal * 0.55 + fin * fract(more.w * 2.0)),
    vec4f(mix(mix(vec3f(0.04), f0, glass), vec3f(0.008), open + plant), solar));
}`,
  [
    HELPERS,
    SHOP,
    wgsl('fn fcLuma(c: vec3f) -> f32 { return dot(c, vec3f(0.2126, 0.7152, 0.0722)); }'),
  ],
);

const MOTIFS = wgsl(/* wgsl */ `
/** A leaf that starts at the origin. x: distance to its outline, y: place along it, z: side. */
fn muLeaf(p: vec2f, angle: f32, long: f32, wide: f32, bow: f32) -> vec3f {
  let s = sin(angle);
  let c = cos(angle);
  let along = p.x * s + p.y * c;
  let t = along / long;
  let across = p.x * c - p.y * s - bow * long * t * t;
  let w = wide * sin(3.1416 * pow(clamp(t, 0.0, 1.0), 0.78));
  return vec3f(max(abs(across) - w, max(-along, along - long)), t, across / max(w, 0.001));
}

/** Colour of a leaf with a midrib and veins. */
fn muLeafColor(l: vec3f, long: f32, dark: vec3f, pale: vec3f, line: vec3f, px: f32) -> vec3f {
  let vein = abs(fract((l.y - abs(l.z) * 0.10) * 9.0) - 0.5) * long / 9.0;
  var color = select(dark, pale, l.z > 0.0);
  color = mix(color, mix(dark, line, 0.45), smoothstep(0.014 + px, 0.014 - px, vein) * step(0.12, abs(l.z)));
  return mix(color, line, smoothstep(0.10, 0.05, abs(l.z)) * step(l.y, 0.95));
}

fn muBird(p: vec2f, size: f32) -> f32 {
  let q = p / size;
  let x = abs(q.x);
  return (abs(q.y - 0.55 * sqrt(x) + 0.42 * x * x) - 0.13 * (1.0 - x)) * size + step(1.0, x);
}
`);

/**
 * Large paintings and mosaics on gable walls. The uv has its origin at the ground in the middle of
 * the wall. The code holds motif, colours and size, see `planMurals` in building.ts.
 *
 * Result: colour and cover. The cover is 2 higher where the picture is made of small tiles.
 */
export const mural = wgslFn<
  [
    uv: import('three/webgpu').Node<'vec2'>,
    pixel: import('three/webgpu').Node<'float'>,
    code: import('three/webgpu').Node<'float'>,
  ]
>(
  /* wgsl */ `
fn mural(uv: vec2f, pixel: f32, code: f32) -> vec4f {
  let c = floor(code) - 8.0;
  let motif = c - floor(c / 4.0) * 4.0;
  let hues = floor(c / 4.0) - floor(c / 16.0) * 4.0;
  let half = (floor(c / 16.0) - floor(c / 1024.0) * 64.0) * 0.25;
  let high = floor(c / 1024.0) * 0.25;

  // The frame has round corners like the windows.
  let low = 0.55;
  let size = vec2f(half - 0.25, (high - 0.8 - low) * 0.5);
  let k = abs(uv - vec2f(0.0, low + size.y)) - size + 0.75;
  let edge = length(max(k, vec2f(0.0))) + min(max(k.x, k.y), 0.0) - 0.75;
  let px = max(pixel, 0.002);
  let cover = smoothstep(px, -px, edge);
  if (cover <= 0.0) { return vec4f(0.0); }

  let tiled = (motif + hues) - floor((motif + hues) * 0.5) * 2.0 < 0.5;
  var p = uv - vec2f(0.0, low);
  let cell = floor(uv / 0.035);
  let chip = fcHash(cell.x, cell.y, 3.0);
  if (tiled && pixel < 0.009) { p = (cell + 0.5 + (chip.xy - 0.5) * 0.3) * 0.035 - vec2f(0.0, low); }

  var ground = vec3f(0.66, 0.46, 0.24);
  var sun = vec3f(0.68, 0.17, 0.035);
  var glow = vec3f(0.80, 0.40, 0.07);
  var dark = vec3f(0.025, 0.17, 0.15);
  var leaf = vec3f(0.17, 0.36, 0.13);
  var water = vec3f(0.035, 0.29, 0.34);
  let line = vec3f(0.80, 0.70, 0.50);
  if (hues > 2.5) {
    ground = vec3f(0.24, 0.37, 0.27); sun = vec3f(0.82, 0.55, 0.16); glow = vec3f(0.68, 0.20, 0.07);
    dark = vec3f(0.03, 0.15, 0.09); leaf = vec3f(0.62, 0.62, 0.22); water = vec3f(0.06, 0.30, 0.36);
  } else if (hues > 1.5) {
    ground = vec3f(0.55, 0.14, 0.07); sun = vec3f(0.84, 0.50, 0.12); glow = vec3f(0.76, 0.28, 0.06);
    dark = vec3f(0.03, 0.13, 0.13); leaf = vec3f(0.09, 0.35, 0.29); water = vec3f(0.04, 0.17, 0.25);
  } else if (hues > 0.5) {
    ground = vec3f(0.035, 0.13, 0.21); sun = vec3f(0.84, 0.40, 0.06); glow = vec3f(0.68, 0.15, 0.05);
    dark = vec3f(0.03, 0.27, 0.23); leaf = vec3f(0.34, 0.47, 0.14); water = vec3f(0.05, 0.36, 0.44);
  }

  let tall = 2.0 * size.y;
  let unit = min(half, size.y);
  var color = ground;
  let hand = select(-1.0, 1.0, chipSide(code) > 0.5);

  // Sun, with rings and rays that fill the sky.
  var at = vec2f(0.22 * half * hand, 0.60 * tall);
  var radius = unit * 0.52;
  if (motif == 1.0) { at = vec2f(0.0, 0.66 * tall); radius = unit * 0.62; }
  if (motif == 2.0) { at = vec2f(0.0, 0.64 * tall); radius = unit * 0.60; }
  if (motif == 3.0) { at = vec2f(-0.35 * half * hand, 0.72 * tall); radius = unit * 0.36; }
  let r = p - at;
  let far = length(r);
  let turn = atan2(r.x, r.y);
  let ray = abs(fract(turn * 3.8197) - 0.5) * 0.2618 * far - 0.0655 * far;
  color = mix(color, mix(ground, glow, 0.30), smoothstep(-px, px, ray) * step(radius * 1.18, far) * step(motif, 2.5));

  if (motif == 2.0) {
    // A sunflower: two crowns of petals around a heart full of seeds.
    let outer = radius * (0.60 + 0.40 * pow(abs(cos(turn * 7.0)), 0.55));
    let inner = radius * (0.42 + 0.30 * pow(abs(sin(turn * 7.0)), 0.55));
    // Stem and leaves come first, the flower covers them.
    let sway = sin(p.y / tall * 5.0) * 0.05 * unit;
    let stem = abs(p.x - sway) - 0.055 * unit;
    color = mix(color, dark, smoothstep(px, -px, stem) * step(p.y, at.y));
    for (var i = 0; i < 6; i++) {
      let n = f32(i);
      let side = select(-1.0, 1.0, (i & 1) == 0);
      let long = unit * (0.92 - 0.07 * n);
      let l = muLeaf(p - vec2f(sway, tall * (0.05 + 0.065 * n)), side * (1.15 - 0.06 * n), long, long * 0.19, -side * 0.22);
      color = mix(color, muLeafColor(l, long, dark, select(leaf, water, i > 3), line, px), smoothstep(px, -px, l.x));
    }
    color = mix(color, glow, smoothstep(px, -px, far - outer));
    color = mix(color, line, smoothstep(px, -px, abs(far - outer) - 0.012 * unit));
    color = mix(color, sun, smoothstep(px, -px, far - inner));
    color = mix(color, dark, smoothstep(px, -px, far - radius * 0.36));
    let seeds = vec2f(turn * 3.1831 + far / radius * 9.0, far / radius * 16.0);
    let seed = length(fract(seeds) - 0.5);
    color = mix(color, glow, smoothstep(0.34, 0.24, seed) * step(far, radius * 0.34) * step(0.06 * radius, far));
  } else {
    let ring = far / radius;
    let band = step(0.5, fract(ring * 2.5 + 0.02));
    color = mix(color, mix(sun, glow, band), smoothstep(px, -px, far - radius));
    color = mix(color, line, smoothstep(px, -px, abs(far - radius * 1.09) - 0.018 * unit) * step(motif, 2.5));
  }

  if (motif == 0.0) {
    // Scales of water, row in front of row, higher at one side.
    let s = unit * 0.24;
    let h = s * 0.52;
    let first = floor(p.y / h) - 1.0;
    let top = floor(tall * (0.36 + 0.09 * hand * p.x / half) / h);
    for (var i = 0; i < 3; i++) {
      let row = first + f32(i);
      let odd = abs(row) - floor(abs(row) * 0.5) * 2.0;
      let x = (fract((p.x + odd * s) / (2.0 * s)) - 0.5) * 2.0 * s;
      let d = length(vec2f(x, p.y - row * h));
      if (d > s) { continue; }
      let col = floor((p.x + odd * s) / (2.0 * s));
      if (row > top + 0.8 * sin(col * 1.9)) { break; }
      let depth = clamp(p.y / (tall * 0.42), 0.0, 1.0);
      let blue = mix(dark, water, depth);
      let wave = d / s * 3.5;
      color = mix(blue, mix(blue, line, 0.82), smoothstep(px / s * 3.5, -px / s * 3.5, abs(fract(wave) - 0.5) - 0.17));
      break;
    }
  } else if (motif == 1.0) {
    // A fan of large leaves that grow from the ground, the tallest in the back.
    for (var i = 0; i < 9; i++) {
      let n = f32(i);
      let h = fcHash(n, hues, 41.0);
      let side = select(-1.0, 1.0, (i & 1) == 0);
      let angle = side * (0.10 + 0.135 * n) + (h.x - 0.5) * 0.16;
      let long = min(tall, half * 2.6) * (0.80 - 0.052 * n + 0.10 * h.y);
      let root = vec2f(side * half * 0.075 * n * (0.6 + h.z), -0.06 * tall);
      let l = muLeaf(p - root, angle, long, long * (0.11 + 0.05 * h.w), side * 0.10);
      var a = dark;
      var b = leaf;
      if (h.z > 0.66) { a = water * 0.7; b = water; } else if (h.z < 0.22) { a = glow * 0.8; b = sun; }
      color = mix(color, muLeafColor(l, long, a, b, line, px), smoothstep(px, -px, l.x));
    }
  } else if (motif == 3.0) {
    // Wind and hills as flowing bands.
    let x = p.x / unit * hand;
    for (var i = 0; i < 6; i++) {
      let n = f32(i);
      let crest = tall * (0.62 - 0.105 * n) + unit * (0.17 * sin(x * (1.5 + n * 0.13) + n * 1.7) + 0.07 * sin(x * 3.3 - n * 2.1));
      var hill = water;
      if (i == 1) { hill = leaf; } else if (i == 2) { hill = glow; } else if (i == 3) { hill = mix(water, line, 0.35); } else if (i == 4) { hill = mix(dark, leaf, 0.35); } else if (i == 5) { hill = dark; }
      let furrow = abs(fract((crest - p.y) / (unit * 0.062)) - 0.5);
      let inside = smoothstep(px, -px, p.y - crest);
      hill = mix(hill, mix(hill, line, 0.55), smoothstep(0.12, 0.05, furrow) * step(p.y, crest - unit * 0.04) * step(crest - unit * 0.24, p.y));
      color = mix(color, hill, inside);
      color = mix(color, line, smoothstep(px, -px, abs(p.y - crest) - 0.011 * unit));
    }
  }
  if (motif == 0.0 || motif == 3.0) {
    for (var i = 0; i < 4; i++) {
      let n = f32(i);
      let q = p - vec2f(half * hand * (0.62 - 0.34 * n), tall * (0.90 - 0.055 * abs(n - 1.2)));
      color = mix(color, line, smoothstep(px, -px, muBird(q, unit * (0.17 - 0.022 * n))));
    }
  }

  // Two lines along the frame.
  color = mix(color, dark, smoothstep(-0.15 - px, -0.15 + px, edge));
  color = mix(color, line, smoothstep(0.022 + px, 0.022 - px, abs(edge + 0.15)));
  if (!tiled) { return vec4f(color, cover); }
  let grout = max(fcStripe(uv.x, 0.035, 0.004, pixel), fcStripe(uv.y, 0.035, 0.004, pixel));
  let tone = mix(1.0, 0.86 + 0.28 * chip.z, smoothstep(0.02, 0.008, pixel));
  return vec4f(mix(color * tone, vec3f(0.55, 0.50, 0.42), grout * 0.7), cover + 2.0);
}`,
  [HELPERS, MOTIFS, wgsl('fn chipSide(code: f32) -> f32 { return fract(floor(code) * 0.37619); }')],
);
