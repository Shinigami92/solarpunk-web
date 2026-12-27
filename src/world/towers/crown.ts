import { clamp, type Random } from '../random.ts';
import type { Vec3 } from '../surface.ts';
import { BASE, type Design } from './design.ts';
import type { Draft, Tint } from './draft.ts';
import { tree } from './foliage.ts';
import { locate, spot, type Plan } from './shape.ts';
import { frame } from './skins.ts';

const s = spot();
const TAU = Math.PI * 2;

/** The top of a tower. Each family has its own silhouette. */
export function crown(d: Draft, design: Design, rng: Random): void {
  const { family, height, bodies, terraces } = design;
  const lift = height - BASE;
  const roof = terraces.find((t) => t.y === height)!.outline;
  if (family === 'wave') {
    pergola(d, design, roof, height, 0.55);
    const x = roof.x - roof.hx + 1.6;
    for (const side of [-1, 1])
      turbine(d, design, x, height, roof.z + side * (roof.hz - 2), clamp(lift * 0.09, 8, 13), rng);
  } else if (family === 'blades') {
    const low = terraces[1]!.outline;
    sailRoof(d, design, roof, height, clamp(lift * 0.17, 8, 30), -1);
    sailRoof(d, design, low, terraces[1]!.y, clamp(lift * 0.1, 7, 16), 1);
  } else if (family === 'pods') {
    const r = Math.min(roof.hx, roof.hz) * 0.44;
    const c = Math.cos(roof.turn);
    const n = Math.sin(roof.turn);
    const back = roof.hx - r - 1.2;
    const x = roof.x - back * c;
    const z = roof.z - back * n;
    dome(d, design, x, height, z, r, rng);
    mast(d, design, x, height + r * 1.15, z, clamp(lift * 0.15, 8, 26));
  } else if (family === 'lily') {
    const reach = Math.min(design.hx, design.hz) + 2.3;
    petals(
      d,
      design,
      bodies[1]!.at(height),
      height,
      clamp(lift * 0.14, 10, 25),
      8,
      reach,
      0.5,
      0.75,
    );
    petals(
      d,
      design,
      bodies[1]!.at(height),
      height,
      clamp(lift * 0.17, 12, 30),
      8,
      reach * 0.72,
      0,
      0.45,
    );
  } else if (family === 'sail') {
    fin(d, design, clamp(lift * 0.21, 10, 42));
  }
}

/** Glass house with white ribs. */
function dome(
  d: Draft,
  design: Design,
  x: number,
  y: number,
  z: number,
  r: number,
  rng: Random,
): void {
  const { palette } = design;
  const tall = r * 1.15;
  const across = d.by(18, 10, 6, 4);
  const rows = d.by(6, 4, 2, 1);
  const at = (a: number, t: number, grow: number): Vec3 => {
    const lift = t * 1.5708;
    const flat = Math.max(0, Math.cos(lift)) ** 0.8 * r * grow;
    return [x + Math.cos(a) * flat, y + Math.sin(lift) * tall * grow, z + Math.sin(a) * flat];
  };
  d.use('glass', [0.9, 1.05, 1], 0.05, 0.4);
  d.grid(across, rows, true, (i, j, p) => {
    const v = at((-(i % across) / across) * TAU, j / rows, 1);
    p[0] = v[0];
    p[1] = v[1];
    p[2] = v[2];
    p[3] = (i / across) * TAU * r;
    p[4] = (j / rows) * r * 1.5;
  });
  if (d.lod > 2) return;
  if (d.lod < 2)
    for (let k = 0; k < 3; k++)
      tree(d, rng, x + Math.cos(k * 2.1) * r * 0.4, y, z + Math.sin(k * 2.1) * r * 0.4, r * 0.8);
  frame(d, palette, false);
  const count = d.by(9, 9, 5, 0);
  for (let k = 0; k < count; k++) {
    const line: Vec3[] = [];
    const steps = d.by(7, 4, 2, 1);
    for (let j = 0; j <= steps; j++) line.push(at((k / count) * TAU, (j / steps) * 0.98, 1.02));
    d.tube(line, 0.11, 3);
  }
}

/** Slender mast with rings that shrink towards a small lamp. */
function mast(d: Draft, design: Design, x: number, y: number, z: number, height: number): void {
  const { palette } = design;
  d.use('ceramic', palette.shell, 0.1, 0.5);
  d.tube(
    [
      [x, y - 0.6, z],
      [x, y + height * 0.5, z],
      [x, y + height, z],
    ],
    (t) => 0.42 * (1 - t) + 0.07,
    d.by(6, 4, 3, 3),
  );
  if (d.lod > 2) return;
  for (let k = 0; k < 3; k++) {
    const r = 2.5 - k * 0.65;
    const up = y + height * (0.36 + k * 0.17);
    const line = circle(x, up, z, r, d.by(20, 10, 6, 4));
    d.use('ceramic', palette.shell, 0.1, 0.5);
    d.tube(line, 0.15, d.by(5, 3, 3, 3));
    if (d.lod < 2)
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TAU + k;
        d.tube(
          [
            [x, up - 1, z],
            [x + Math.cos(a) * r, up, z + Math.sin(a) * r],
          ],
          0.06,
          3,
        );
      }
  }
  d.use('emissive', palette.light, 0, 0.95);
  d.block(x, y + height, z, 0.22, y + height + 0.6, 0.22, 0.4);
}

/** Closed line. Seen from above it runs counter-clockwise. */
export function circle(x: number, y: number, z: number, r: number, count: number): Vec3[] {
  const line: Vec3[] = [];
  for (let i = 0; i <= count; i++) {
    const a = (-i / count) * TAU;
    line.push([x + Math.cos(a) * r, y, z + Math.sin(a) * r]);
  }
  return line;
}

/** Arches with solar slats over the back of a roof garden. */
function pergola(d: Draft, design: Design, roof: Plan, y: number, share: number): void {
  const { palette } = design;
  const count = d.by(6, 5, 3, 2);
  const x0 = roof.x - roof.hx + 0.6;
  const x1 = x0 + roof.hx * 2 * share;
  const half = roof.hz - 0.5;
  const tall = 7.6;
  const arch = (t: number, up: number): [number, number] => {
    const a = Math.PI * t;
    return [
      -Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.7 * half,
      y + Math.sin(a) ** 0.75 * tall * up,
    ];
  };
  const steps = d.by(12, 7, 4, 3);
  for (let k = 0; k < count; k++) {
    const f = k / (count - 1);
    const line: Vec3[] = [];
    for (let j = 0; j <= steps; j++) {
      const [z, h] = arch(j / steps, 0.82 + 0.22 * Math.sin(f * 2.6));
      line.push([x0 + (x1 - x0) * f, h, roof.z + z]);
    }
    d.use('beam', [1, 0.95, 0.86], 0.2, 0.3);
    d.tube(line, d.by(0.2, 0.2, 0.32, 0.5), d.by(5, 4, 3, 3), 1.5);
  }
  const slats = d.by(9, 7, 4, 1);
  const wide = d.by(0.62, 0.62, 0.7, 0.9);
  for (let k = 0; k < slats; k++) {
    const mid = 0.22 + (0.56 * (k + 0.5)) / slats;
    const w = ((0.56 / slats) * wide) / 2;
    const bend = d.by(5, 4, 1, 1);
    d.sheet(
      bend,
      1,
      0.08,
      (i, j, p) => {
        const f = i / bend;
        const [z, h] = arch(mid + (j * 2 - 1) * w, 0.82 + 0.22 * Math.sin(f * 2.6));
        p[0] = x0 + (x1 - x0) * f;
        p[1] = h + 0.2;
        p[2] = roof.z + z;
        p[3] = p[0]!;
        p[4] = j * 0.9;
      },
      () => d.use('timber', palette.accent, 0.2, 0.2, 0.7),
      () => d.use('solar', [1, 1, 1], 0.1, 0.5),
    );
  }
}

/** Vertical wind turbine: three blades that wind around a mast. */
export function turbine(
  d: Draft,
  design: Design,
  x: number,
  y: number,
  z: number,
  height: number,
  rng: Random,
): void {
  const { palette } = design;
  const r = height * 0.17;
  const low = y + height * 0.3;
  const high = y + height * 0.95;
  const start = rng.range(0, 6);
  d.use('ceramic', palette.shell, 0.1, 0.5);
  d.tube(
    [
      [x, y, z],
      [x, y + height, z],
    ],
    (t) => 0.2 - t * 0.1,
    d.by(6, 4, 3, 3),
  );
  const rows = d.by(9, 5, 3, 1);
  const count = d.lod === 3 ? 2 : 3;
  for (let k = 0; k < count; k++) {
    const line = (i: number, j: number, p: Float64Array): void => {
      const t = j / rows;
      const a = start + (k / count) * TAU + t * 2.2;
      const wide = r * (0.35 + 0.65 * Math.sin(Math.min(1, Math.max(0, t)) * Math.PI) ** 0.6);
      const side = (i - 0.5) * r * 0.42;
      p[0] = x + Math.cos(a) * wide - Math.sin(a) * side;
      p[1] = low + (high - low) * t;
      p[2] = z + Math.sin(a) * wide + Math.cos(a) * side;
      p[3] = i * 0.6;
      p[4] = p[1]!;
    };
    d.sheet(
      1,
      rows,
      0.06,
      line,
      () => d.use('ceramic', palette.shell, 0.1, 0.4),
      () => d.use('ceramic', palette.accent, 0.1, 0.4),
    );
  }
}

/** A solar wave that rises from the back of the facade and rolls over the roof. */
function sailRoof(
  d: Draft,
  design: Design,
  roof: Plan,
  y: number,
  rise: number,
  way: number,
): void {
  const { palette } = design;
  const rows = d.by(12, 7, 4, 3);
  const across = d.by(3, 2, 1, 1);
  const edge = roof.x + way * (roof.hx + 0.85);
  const line = (t: number): [number, number] => {
    const a = (1 - t) * (1 - t);
    const b = 2 * t * (1 - t);
    const c = t * t;
    return [
      a * edge + b * (edge + way * 1.3) + c * (roof.x + way * roof.hx * -0.35),
      a * (y - rise * 0.9) + b * (y + rise * 0.85) + c * (y + rise),
    ];
  };
  const sheet = (i: number, j: number, p: Float64Array): void => {
    const t = j / rows;
    const [x, h] = line(t);
    const w = (i / across) * 2 - 1;
    const half = (roof.hz - 0.2) * (1 - 0.72 * t ** 2.4) * (0.6 + 0.4 * Math.min(1, t * 3));
    p[0] = x - way * (1 - w * w) * -0.35;
    p[1] = h;
    p[2] = roof.z - way * w * half;
    p[3] = w * half;
    p[4] = t * rise * 2;
  };
  d.sheet(
    across,
    rows,
    0.3,
    sheet,
    () => d.use('solar', [1, 1.05, 1.05], 0.1, 0.5),
    () => frame(d, palette, false),
  );
  const p = new Float64Array(6);
  for (const i of [0, across]) {
    const rim: Vec3[] = [];
    for (let j = 0; j <= rows; j++) {
      sheet(i, j, p);
      rim.push([p[0]!, p[1]!, p[2]!]);
    }
    frame(d, palette, false);
    d.tube(rim, d.by(0.26, 0.26, 0.34, 0.45), d.by(6, 4, 3, 3));
    if (d.lod < 2) {
      d.use('lightline', palette.glow, 0, 0.9);
      d.tube(
        rim.map(([a, b, c]) => [a + way * 0.24, b + 0.12, c] as const),
        0.07,
        3,
      );
    }
  }
}

/** Large solar petals that open around the roof garden like a flower. */
export function petals(
  d: Draft,
  design: { palette: { shell: Tint; glow: Tint } },
  stem: Plan,
  y: number,
  height: number,
  count: number,
  /** Radius that the tips reach. */
  reach: number,
  offset = 0.5,
  /** 0 closes the tips to a bud, 1 opens them like a water lily. */
  open = 0.7,
  /** Radius of the lines of light along the edges, 0 for none. */
  line = d.lod < 2 ? 0.09 : 0,
): void {
  const { shell, glow } = design.palette;
  const rows = d.by(9, 6, 3, 2);
  const across = d.by(4, 2, 2, 1);
  const r0 = stem.hx + 0.6;
  for (let k = 0; k < count; k++) {
    const a = ((k + offset) / count) * TAU;
    const c = Math.cos(a);
    const n = Math.sin(a);
    const wide = ((TAU * (r0 + (reach - r0) * 0.55)) / count) * 0.6;
    const sheet = (i: number, j: number, p: Float64Array): void => {
      const t = Math.min(1, Math.max(0, j / rows));
      const w = (i / across) * 2 - 1;
      const bud = Math.sin(t * 2.05) - 0.2 * t * t;
      const lily = 0.55 * Math.sin(t * 1.5708) + 0.45 * t ** 2.6;
      const r = r0 + (reach - r0) * (bud + (lily - bud) * open);
      const half = wide * (0.4 + 0.75 * Math.sin(t * 2.4)) * (1 - t ** 4) ** 0.8 + 0.04;
      const cup = w * w * half * 0.34;
      const flat = t * 0.72 + t * t * 0.28;
      p[0] = stem.x + c * (r - cup) + n * w * half;
      p[1] =
        y -
        3.4 +
        (height + 3.4) * (flat + (Math.sin(t * 1.35) / 0.9757 - flat) * open * 0.7) +
        cup * open;
      p[2] = stem.z + n * (r - cup) - c * w * half;
      p[3] = w * half;
      p[4] = t * height;
    };
    // The outside of the petal faces away from the stem.
    d.sheet(
      across,
      rows,
      0.22,
      sheet,
      () => d.use('ceramic', shell, 0.1, 0.5),
      () => d.use('solar', [1, 1.08, 1.05], 0.08, 0.5),
    );
    if (line === 0) continue;
    const p = new Float64Array(6);
    const rim: Vec3[] = [];
    for (let j = 1; j <= rows; j++) {
      sheet(0, j, p);
      rim.push([p[0]!, p[1]!, p[2]!]);
    }
    for (let j = rows - 1; j >= 1; j--) {
      sheet(across, j, p);
      rim.push([p[0]!, p[1]!, p[2]!]);
    }
    d.use('lightline', glow, 0, 0.8);
    d.tube(rim, line, 3);
  }
}

/** A tall solar sail that grows out of one edge and passes the roof. */
function fin(d: Draft, design: Design, rise: number): void {
  const { palette, height, bodies } = design;
  const first = bodies[0]!.at(BASE);
  const sharp = first.other < first.corner ? 5.5 : 3.5;
  const base = BASE + (height - BASE) * 0.16;
  const end = height + rise;
  const rows = d.by(18, 10, 6, 4);
  const across = d.by(3, 2, 1, 1);
  const root = locate(first, sharp, 0, s);
  const { x, z, nx, nz } = root;
  const roof = (height - base) / (end - base);
  const sheet = (i: number, j: number, p: Float64Array): void => {
    const t = j / rows;
    const u = i / across;
    const y = base + (end - base) * t;
    const above = Math.max(0, (t - roof) / (1 - roof));
    const outer = 0.2 + 2.3 * Math.sin(Math.min(1, t / roof) * 1.5708) - above * above * 5.6;
    const inner = -0.6 - 7.4 * Math.min(1, above * 3) ** 0.6 * (1 - 0.15 * above);
    const o = inner + (outer - inner) * u;
    const curl = Math.sin(u * Math.PI) * 0.5 + above * above * 2.4;
    p[0] = x + nx * o + nz * curl;
    p[1] = y - (1 - u) * above * rise * 0.42;
    p[2] = z + nz * o - nx * curl;
    p[3] = o;
    p[4] = y;
  };
  d.sheet(
    across,
    rows,
    0.36,
    sheet,
    () => d.use('solar', [1, 1.05, 1.02], 0.1, 0.5),
    () => frame(d, palette, false),
  );
  const p = new Float64Array(6);
  const rim: Vec3[] = [];
  for (let j = 0; j <= rows; j++) {
    sheet(across, j, p);
    rim.push([p[0]!, p[1]!, p[2]!]);
  }
  frame(d, palette, false);
  d.tube(rim, d.by(0.42, 0.42, 0.55, 0.8), d.by(6, 4, 3, 3));
  d.use('lightline', palette.glow, 0, 0.9);
  const thin = d.by(0.08, 0.11, 0.24, 0.4);
  const off = d.by(0.42, 0.42, 0.55, 0.8);
  d.tube(
    rim.map(([a, b, c]) => [a + nx * off, b, c + nz * off] as const),
    thin,
    3,
  );
}
