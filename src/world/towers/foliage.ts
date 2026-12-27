import type { Random } from '../random.ts';
import type { Vec3 } from '../surface.ts';
import type { Draft, Tint } from './draft.ts';

/** Leaf colours as factors on the planter surface, from deep to fresh green, with some blossom. */
const GREENS: readonly Tint[] = [
  [0.72, 0.98, 0.62],
  [0.95, 1.18, 0.6],
  [0.62, 0.9, 0.7],
  [1.2, 1.3, 0.62],
  [0.82, 1.1, 0.85],
];
const BLOSSOM: readonly Tint[] = [
  [2.6, 1.5, 1.7],
  [2.7, 2.4, 1.9],
  [2.5, 1.5, 0.7],
];
const BARK: Tint = [0.62, 0.5, 0.42];

const shade = (c: Tint, f: number): Tint => [c[0] * f, c[1] * f, c[2] * f];

/**
 * Leafy volume: a soft body that closes the shape, and leaves or fronds that break its outline.
 * Their normals follow the volume, so that all of it is lit like one plant.
 */
export function bush(
  d: Draft,
  rng: Random,
  x: number,
  y: number,
  z: number,
  rx: number,
  ry: number,
  rz: number,
  density = 1,
  whole = false,
): void {
  const tone = rng.pick(GREENS);
  const seed = rng.next();
  const phase = rng.range(0, 6.28);
  const kind = rng.next();
  const flowers = rng.chance(0.24) ? rng.pick(BLOSSOM) : null;
  const across = d.by(7, 6, 5, 4);
  const rows = d.by(3, 2, 2, 1);
  const lumps: number[] = [];
  for (let i = 0; i < across * (rows + 1); i++) lumps.push(rng.next());
  const start = whole ? -0.8 : -0.1;
  // The top is one point, so it has one height.
  const lump = (i: number, j: number): number =>
    j === rows && d.lod < 3 ? lumps[0]! : lumps[j * across + (i % across)]!;
  d.use('planter', tone, 0.4, seed, 0.9);
  d.grid(
    across,
    rows,
    true,
    (i, j, p) => {
      const lift = start + (1.5708 - start) * (j / (rows + (d.lod === 3 ? 0.4 : 0)));
      const angle = phase - ((i % across) / across) * 6.2832 + (j % 2) * 0.4;
      const r = 0.86 + lump(i, j) * 0.3;
      const flat = Math.cos(lift) * r;
      p[0] = x + Math.cos(angle) * flat * rx;
      p[1] = y + Math.sin(lift) * r * ry;
      p[2] = z + Math.sin(angle) * flat * rz;
      p[3] = (i / across) * 6.28 * rx;
      p[4] = lift * ry;
      p[5] = 0.5 + 0.5 * (j / rows);
    },
    (i, j) => shade(tone, (d.lod === 0 ? 0.5 : 0.62) + 0.42 * (j / rows) + 0.36 * lump(i, j)),
  );
  if (d.lod > 0 || density <= 0) return;
  const size = Math.sqrt((rx * ry + ry * rz + rx * rz) / 3);
  const { brush } = d.out;
  if (!whole && kind < 0.4) {
    // Arching fronds, like a fern
    const count = Math.round(11 * density);
    for (let k = 0; k < count; k++) {
      const angle = phase + k * 2.39996;
      const c = Math.cos(angle);
      const n = Math.sin(angle);
      const reach = rng.range(0.95, 1.5);
      const high = rng.range(0.75, 1.35);
      const half = size * rng.range(0.1, 0.15);
      const bright = rng.range(0.8, 1.35);
      let last = -1;
      for (let j = 0; j <= 3; j++) {
        const t = j / 3;
        const out = 0.1 + t * reach;
        const px = x + c * out * rx;
        const py = y + ry * high * (0.35 + 1.5 * t - 1.35 * t * t);
        const pz = z + n * out * rz;
        const w = half * (j === 3 ? 0.08 : 0.75 + t * 0.9 - t * t * 0.8);
        brush.color = shade(tone, bright * (0.7 + t * 0.5));
        const nx = c * (0.1 + t * 0.75);
        const nz = n * (0.1 + t * 0.75);
        const ny = Math.sqrt(1 - nx * nx - nz * nz);
        const a = d.vertex(px + n * w, py, pz - c * w, nx, ny, nz, 0, t * reach, 0.7 + 0.3 * t);
        d.vertex(px - n * w, py, pz + c * w, nx, ny, nz, w * 2, t * reach, 0.7 + 0.3 * t);
        if (last >= 0) {
          d.out.triangle(last, a + 1, a);
          d.out.triangle(last, last + 1, a + 1);
        }
        last = a;
      }
    }
    return;
  }
  const count = Math.round(Math.min(whole ? 40 : 30, 24 * size ** 0.6) * density);
  const tuft = 0.14 + size * (whole ? 0.13 : 0.1);
  for (let k = 0; k < count; k++) {
    const sin = rng.range(start * 0.7, 1);
    const cos = Math.sqrt(1 - sin * sin);
    const angle = k * 2.39996 + phase;
    const nx = Math.cos(angle) * cos;
    const nz = Math.sin(angle) * cos;
    const far = rng.range(0.93, 1.12);
    leaf(
      d,
      rng,
      [x + nx * rx * far, y + sin * ry * far, z + nz * rz * far],
      [nx, sin * 0.9 + 0.12, nz],
      tuft * rng.range(0.7, 1.35),
      flowers && rng.chance(0.4)
        ? flowers
        : shade(tone, 0.8 + 0.3 * sin + rng.range(-0.12, 0.3)),
    );
  }
}

/** A pointed leaf that leans out of the volume. */
function leaf(d: Draft, rng: Random, at: Vec3, out: Vec3, size: number, tint: Tint): void {
  const l = Math.sqrt(out[0] * out[0] + out[1] * out[1] + out[2] * out[2]);
  const ox = out[0] / l;
  const oy = out[1] / l;
  const oz = out[2] / l;
  let nx = ox + rng.range(-0.45, 0.45);
  let ny = oy + rng.range(-0.2, 0.5);
  let nz = oz + rng.range(-0.45, 0.45);
  const m = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
  nx /= m;
  ny /= m;
  nz /= m;
  // Two directions in the plane of the leaf
  const spin = rng.range(0, 6.2832);
  let ax = Math.abs(ny) < 0.9 ? nz : 1;
  let ay = 0;
  let az = Math.abs(ny) < 0.9 ? -nx : 0;
  const dot = ax * nx + az * nz;
  ax -= dot * nx;
  ay -= dot * ny;
  az -= dot * nz;
  const n = Math.sqrt(ax * ax + ay * ay + az * az) || 1;
  ax /= n;
  ay /= n;
  az /= n;
  const bx = ny * az - nz * ay;
  const by = nz * ax - nx * az;
  const bz = nx * ay - ny * ax;
  const c = Math.cos(spin) * size;
  const s = Math.sin(spin) * size;
  const lx = ax * c + bx * s;
  const ly = ay * c + by * s;
  const lz = az * c + bz * s;
  const wx = (bx * c - ax * s) * 0.42;
  const wy = (by * c - ay * s) * 0.42;
  const wz = (bz * c - az * s) * 0.42;
  d.out.brush.color = tint;
  const [x, y, z] = at;
  const i = d.vertex(x - lx, y - ly, z - lz, ox, oy, oz, 0, 0, 0.75);
  d.vertex(x + wx, y + wy, z + wz, nx, ny, nz, size, size * 0.4, 1);
  d.vertex(x + lx, y + ly, z + lz, ox, oy, oz, size * 2, 0, 1);
  d.vertex(x - wx, y - wy, z - wz, nx, ny, nz, size, -size * 0.4, 1);
  // Length x width points along the normal.
  d.out.triangle(i, i + 3, i + 2);
  d.out.triangle(i, i + 2, i + 1);
}

/** A small tree with a bent trunk and a crown of a few leafy volumes. */
export function tree(d: Draft, rng: Random, x: number, y: number, z: number, height: number): void {
  const lean = rng.range(0, 6.28);
  const bend = height * rng.range(0.04, 0.12);
  const topX = x + Math.cos(lean) * bend;
  const topZ = z + Math.sin(lean) * bend;
  const crown = height * rng.range(0.27, 0.34);
  if (d.lod < 2) {
    d.use('beam', BARK, 0.7, rng.next(), 0.8);
    d.tube(
      [
        [x, y, z],
        [x + (topX - x) * 0.3, y + height * 0.35, z + (topZ - z) * 0.3],
        [topX, y + height * 0.72, topZ],
      ],
      (t) => height * 0.022 * (1.3 - t * 0.7),
      d.by(5, 3, 3, 3),
    );
  }
  const parts = d.by(4, 2, 1, 1);
  const wide = d.by(0.92, 1.2, 1.45, 1.5);
  for (let k = 0; k < parts; k++) {
    const angle = lean + k * 2.4;
    const off = parts === 1 || k === 0 ? 0 : crown * 0.62;
    const r = crown * (k === 0 ? 0.92 : 0.7) * wide;
    bush(
      d,
      rng,
      topX + Math.cos(angle) * off,
      y + height * (k === 0 ? 0.83 : 0.69 + 0.035 * (k % 3)),
      topZ + Math.sin(angle) * off,
      r,
      r * rng.range(0.7, 0.9),
      r,
      0.7,
      true,
    );
  }
}

/** Vines that hang over an edge. `out` is the direction away from the wall. */
export function vine(
  d: Draft,
  rng: Random,
  x: number,
  y: number,
  z: number,
  outX: number,
  outZ: number,
  width: number,
  length: number,
): void {
  const tone = rng.pick(GREENS);
  const strands = Math.max(1, Math.round(width / d.by(0.5, 1.1, 3, 9)));
  const rows = d.by(4, 3, 1, 1);
  const wide = (width / strands) * d.by(0.95, 0.95, 1, 1);
  d.use('planter', tone, 0.4, rng.next(), 0.85);
  const { brush } = d.out;
  // Long in some places and short in others, as if they had grown for years
  const phase = rng.range(0, 6);
  for (let k = 0; k < strands; k++) {
    const share = (k + 0.5) / strands;
    const along = (share - 0.5) * width;
    // Seen from outside, right is (outZ, -outX).
    const cx = x + outZ * along;
    const cz = z - outX * along;
    const grown = 0.5 + 0.35 * Math.sin(phase + share * 5) + rng.range(-0.25, 0.3);
    const drop = length * Math.max(0.2, grown * Math.sin(Math.PI * (0.15 + share * 0.7)));
    const bright = rng.range(0.75, 1.25);
    const curve = rng.range(-0.5, 0.5);
    let last = -1;
    for (let j = 0; j <= rows; j++) {
      const t = j / rows;
      const half = (wide / 2) * (j === rows ? 0.15 : (1 - t * 0.45) * (j % 2 ? 0.72 : 1.05));
      const out = 0.1 + Math.sin(t * 2.4) * 0.3;
      const side = curve * wide * Math.sin(t * 3.5) * (rows > 1 ? 1 : 0);
      const px = cx + outX * out + outZ * side;
      const pz = cz + outZ * out - outX * side;
      const py = y + 0.12 - drop * t;
      brush.color = shade(tone, bright * (1.08 - 0.4 * t));
      const a = d.vertex(
        px - outZ * half,
        py,
        pz + outX * half,
        outX * 0.9 - outZ * 0.3,
        0.316,
        outZ * 0.9 + outX * 0.3,
        along,
        -drop * t,
      );
      d.vertex(
        px + outZ * half,
        py,
        pz - outX * half,
        outX * 0.9 + outZ * 0.3,
        0.316,
        outZ * 0.9 - outX * 0.3,
        along + half * 2,
        -drop * t,
      );
      if (last >= 0) {
        d.out.triangle(a, a + 1, last + 1);
        d.out.triangle(a, last + 1, last);
      }
      last = a;
    }
  }
}
