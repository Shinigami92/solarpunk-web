/** Shared WGSL for all recipes. Every noise tiles, because its lattice wraps after `n` cells. */
export const NOISE = /* wgsl */ `
const TAU = 6.2831853;

struct Px {
  albedo: vec3f, // linear
  height: f32,   // 0 to 1, scaled by RELIEF metres
  rough: f32,
}

fn rgb(r: f32, g: f32, b: f32) -> vec3f { return pow(vec3f(r, g, b), vec3f(2.2)); }
fn sat(x: f32) -> f32 { return clamp(x, 0.0, 1.0); }
fn wrapi(p: vec2i, n: vec2i) -> vec2i { return ((p % n) + n) % n; }

fn hash(p: vec2i, s: u32) -> vec4f {
  var v = vec4u(bitcast<u32>(p.x), bitcast<u32>(p.y), s, bitcast<u32>(p.x ^ (p.y * 7919)));
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.w; v.y += v.z * v.x; v.z += v.x * v.y; v.w += v.y * v.z;
  v ^= v >> vec4u(16u);
  v.x += v.y * v.w; v.y += v.z * v.x; v.z += v.x * v.y; v.w += v.y * v.z;
  return vec4f(v) * (1.0 / 4294967296.0);
}

fn grad(p: vec2i, n: vec2i, s: u32, d: vec2f) -> f32 {
  let a = hash(wrapi(p, n), s).x * TAU;
  return dot(vec2f(cos(a), sin(a)), d);
}

/** Gradient noise from about -1 to 1. */
fn noise(uv: vec2f, n: vec2f, s: u32) -> f32 {
  let q = uv * n;
  let i = vec2i(floor(q));
  let f = fract(q);
  let u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  let c = vec2i(n);
  let a = grad(i, c, s, f);
  let b = grad(i + vec2i(1, 0), c, s, f - vec2f(1.0, 0.0));
  let d = grad(i + vec2i(0, 1), c, s, f - vec2f(0.0, 1.0));
  let e = grad(i + vec2i(1, 1), c, s, f - vec2f(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(d, e, u.x), u.y) * 1.5;
}

fn fbm(uv: vec2f, n: vec2f, octaves: i32, s: u32) -> f32 {
  var sum = 0.0;
  var a = 0.5;
  var m = n;
  for (var i = 0; i < octaves; i++) {
    sum += noise(uv, m, s + u32(i) * 101u) * a;
    a *= 0.5;
    m *= 2.0;
  }
  return sum;
}

fn ridged(uv: vec2f, n: vec2f, octaves: i32, s: u32) -> f32 {
  var sum = 0.0;
  var a = 0.5;
  var m = n;
  for (var i = 0; i < octaves; i++) {
    let r = 1.0 - abs(noise(uv, m, s + u32(i) * 101u));
    sum += r * r * a;
    a *= 0.5;
    m *= 2.0;
  }
  return sum;
}

fn warp(uv: vec2f, n: vec2f, octaves: i32, s: u32, amount: vec2f) -> vec2f {
  return uv + vec2f(fbm(uv, n, octaves, s), fbm(uv, n, octaves, s + 57u)) * amount;
}

struct Cell {
  id: vec4f,
  rel: vec2f, // from the centre, in cells
  near: f32,
  edge: f32,  // distance to the border, in cells
}

fn cells(uv: vec2f, n: vec2f, jitter: f32, s: u32) -> Cell {
  let q = uv * n;
  let i = vec2i(floor(q));
  let f = fract(q);
  let c = vec2i(n);
  var best = 1e9;
  var at = vec2i(0);
  var toward = vec2f(0.0);
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      let o = vec2i(x, y);
      let h = hash(wrapi(i + o, c), s).xy;
      let r = vec2f(o) + 0.5 + (h - 0.5) * jitter - f;
      let d = dot(r, r);
      if (d < best) { best = d; at = o; toward = r; }
    }
  }
  var edge = 1e9;
  for (var y = -2; y <= 2; y++) {
    for (var x = -2; x <= 2; x++) {
      let o = at + vec2i(x, y);
      let h = hash(wrapi(i + o, c), s).xy;
      let r = vec2f(o) + 0.5 + (h - 0.5) * jitter - f;
      let d = r - toward;
      if (dot(d, d) > 1e-5) { edge = min(edge, dot(0.5 * (toward + r), normalize(d))); }
    }
  }
  return Cell(hash(wrapi(i + at, c), s + 977u), -toward, sqrt(best), edge);
}

struct Block {
  id: vec4f,
  local: vec2f, // metres from the centre
  edge: f32,    // metres to the rounded outline, negative in the joint
  at: vec2i,
}

/** Rows of blocks. 'bond' shifts every other row by a share of the width. */
fn block(m: vec2f, pitch: vec2f, bond: f32, joint: f32, radius: f32, s: u32) -> Block {
  let row = floor(m.y / pitch.y);
  let odd = f32(abs(i32(row)) % 2);
  let x = m.x / pitch.x - bond * odd;
  let col = floor(x);
  let at = wrapi(vec2i(i32(col), i32(row)), vec2i(round(PERIOD / pitch)));
  let local = (vec2f(x - col, m.y / pitch.y - row) - 0.5) * pitch;
  let q = abs(local) - (pitch - joint) * 0.5 + radius;
  let d = length(max(q, vec2f(0.0))) + min(max(q.x, q.y), 0.0) - radius;
  return Block(hash(at, s), local, -d, at);
}

struct Wood { tone: f32, line: f32, pore: f32, knot: f32 }

/** Grain along the first axis. 'uv' may be shifted per board, 'n' is the size of the patch in cells. */
fn wood(along: f32, across: f32, spread: f32, id: vec4f, s: u32) -> Wood {
  // Each board is cut from another place, so the noise doesn't have to tile across boards.
  let p = vec2f(along + id.x, across + id.y);
  var y = (across + id.y * 3.0) * spread;
  y += fbm(p, vec2f(3.0, 9.0), 3, s) * 0.9 + noise(p, vec2f(9.0, 30.0), s + 9u) * 0.12;
  var knot = 0.0;
  let k = cells(vec2f(along, 0.5) + id.zw, vec2f(4.0, 4.0), 0.9, s + 5u);
  if (k.id.x > 0.72) {
    let d = length(k.rel * vec2f(1.0, 1.9));
    knot = smoothstep(0.12, 0.03, d);
    y += exp(-d * d * 28.0) * 1.7;
  }
  let ring = fract(y);
  let line = smoothstep(0.0, 0.75, ring) * smoothstep(1.0, 0.86, ring);
  let pore = noise(p, vec2f(20.0, 420.0), s + 21u) * 0.6 + noise(p, vec2f(50.0, 700.0), s + 22u) * 0.4;
  let tone = fbm(p, vec2f(2.0, 14.0), 3, s + 33u);
  return Wood(tone, line, pore, knot);
}

struct Scatter { id: vec4f, height: f32, inside: f32, local: vec2f }

/**
 * Throws one shape into each cell and keeps the highest one.
 * kind 0: clover, 1: small flower, 2: blade, 3: pebble, 4: oval leaf
 */
fn scatter(uv: vec2f, n: vec2f, size: f32, share: f32, kind: i32, s: u32) -> Scatter {
  let q = uv * n;
  let i = vec2i(floor(q));
  let f = fract(q);
  let c = vec2i(n);
  var result = Scatter(vec4f(0.0), 0.0, 0.0, vec2f(0.0));
  for (var y = -2; y <= 2; y++) {
    for (var x = -2; x <= 2; x++) {
      let o = vec2i(x, y);
      let w = wrapi(i + o, c);
      let h = hash(w, s);
      let g = hash(w, s + 31u);
      if (g.w > share) { continue; }
      var r = f - vec2f(o) - h.xy;
      let a = h.z * TAU;
      r = vec2f(r.x * cos(a) - r.y * sin(a), r.x * sin(a) + r.y * cos(a)) / (size * mix(0.65, 1.2, h.w));
      var inside = 0.0;
      var top = 0.0;
      if (kind == 2) {
        let t = r.x * 0.5 + 0.5;
        let bend = (g.x - 0.5) * 0.5 * r.x * r.x;
        let wide = 0.11 * (1.0 - t * t);
        let d = abs(r.y - bend);
        if (t > 0.0 && t < 1.0 && d < wide) {
          inside = smoothstep(wide, wide * 0.6, d);
          top = 0.25 + g.y * 0.35 + sin(t * 2.4) * 0.35 + d / wide * 0.08;
        }
      } else {
        let l = length(r);
        let b = atan2(r.y, r.x);
        var outline = 0.0;
        if (kind == 0) { outline = 0.52 + 0.42 * abs(cos(b * 1.5)); }
        else if (kind == 1) { outline = 0.62 + 0.3 * abs(cos(b * 2.5)); }
        else if (kind == 3) { outline = 0.8 + 0.1 * cos(b * 2.0 + g.x * TAU) + 0.07 * cos(b * 3.0 + g.y * TAU); }
        else { outline = 0.85 * (1.0 - 0.45 * abs(sin(b))); }
        if (l < outline) {
          inside = smoothstep(outline, outline * 0.86, l);
          let e = l / outline;
          if (kind == 3) { top = g.z * 0.25 + 0.75 * sqrt(max(0.0, 1.0 - e * e)); }
          else { top = 0.45 + g.z * 0.4 + 0.15 * (1.0 - e * e) * inside; }
        }
      }
      if (top > result.height) { result = Scatter(vec4f(g.xyz, h.w), top, inside, r); }
    }
  }
  return result;
}
`;
