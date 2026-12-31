import { clamp, Random } from '../random.ts';
import type { Vec3 } from '../surface.ts';
import { BASE, domeOf, LILY_GATE, lilyReach, petalRadius, type Design } from './design.ts';
import type { Draft, Tint } from './draft.ts';
import { tree } from './foliage.ts';
import { finOf, onFin, onWave, wavesOf, type Fin, type Wave } from './sails.ts';
import { lightTube } from './lights.ts';
import { locate, spot, type Plan } from './shape.ts';
import { frame } from './skins.ts';

const TAU = Math.PI * 2;

/** The top of a tower. Each family has its own silhouette. */
export function crown(d: Draft, design: Design, rng: Random): void {
  const { family, height, bodies, terraces } = design;
  const lift = height - BASE;
  const roof = terraces.find((t) => t.y === height)!.outline;
  // Its own numbers keep everything else as it is.
  const taste = new Random((design.seed ^ 0xc701) >>> 0).int(0, 2);
  if (family === 'wave') {
    pergola(d, design, roof, height, 0.55);
    const x = roof.x - roof.hx + 1.6;
    for (const side of [-1, 1]) {
      const z = roof.z + side * (roof.hz - 2);
      const tall = clamp(lift * 0.09, 8, 13);
      if (taste === 0 || (taste === 1 && side > 0)) turbine(d, design, x, height, z, tall, rng);
      else solarStem(d, design, x, height, z, tall * (side > 0 ? 1.5 : 1.15));
    }
  } else if (family === 'blades') {
    for (const wave of wavesOf(design)) sailRoof(d, design, wave);
  } else if (family === 'pods') {
    const { x, z, r } = domeOf(design);
    dome(d, design, x, height, z, r, rng);
    const tall = clamp(lift * 0.15, 8, 26);
    if (taste > 0) mast(d, design, x, height + r * 1.15, z, tall);
    else solarStem(d, design, x, height + r * 1.1, z, tall);
  } else if (family === 'lily') {
    const reach = lilyReach(design);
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
      undefined,
      LILY_GATE,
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
      undefined,
      LILY_GATE,
    );
  } else if (family === 'sail') {
    const fin = finOf(design)!;
    drawFin(d, design, fin);
    // A second, slender tip answers the sail from the edge on the other side of the roof.
    const edge = locate(roof, fin.nx * fin.nz > 0 ? 4.5 : 2.5, 0.42, spot());
    if (taste > 0) solarStem(d, design, edge.x, height, edge.z, (fin.end - height) * 0.55);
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

/** A mast like the stem of a plant: solar leaves wind up around it, with a lamp at the tip. */
function solarStem(
  d: Draft,
  design: Design,
  x: number,
  y: number,
  z: number,
  height: number,
): void {
  const { palette } = design;
  d.use('ceramic', palette.shell, 0.1, 0.5);
  d.tube(
    [
      [x, y - 0.6, z],
      [x, y + height * 0.5, z],
      [x, y + height, z],
    ],
    (t) => 0.26 * (1 - t) + 0.06,
    d.by(6, 4, 3, 3),
  );
  d.barrier(x, z, 0, 0.27, 0.27, y, y + height * 0.24, false);
  if (d.lod > 2) return;
  const count = Math.round(clamp(height * 0.75, 6, 14) * d.by(1, 1, 0.5, 0));
  const [across, rows] = [d.by(2, 1, 1, 1), d.by(4, 2, 1, 1)];
  for (let k = 0; k < count; k++) {
    const share = k / count;
    const foot = y + height * (0.24 + 0.68 * share);
    const a = (k * d.by(1, 1, 2, 1) * 2.4) % TAU;
    const long = clamp(height * 0.16, 1.5, 2.7) * (1 - 0.55 * share);
    const [c, n] = [Math.cos(a), Math.sin(a)];
    d.sheet(
      across,
      rows,
      0.04,
      (i, j, p) => {
        const t = clamp(j / rows, 0, 1);
        // Pointed at both ends and folded along the middle like a leaf
        const w = ((i / across) * 2 - 1) * long * (0.05 + 0.3 * Math.sin(Math.PI * t ** 0.8));
        const out = 0.1 + long * t;
        p[0] = x + c * out - n * w;
        p[1] = foot + long * (0.5 * t - 0.35 * t * t) + Math.abs(w) * 0.35;
        p[2] = z + n * out + c * w;
        p[3] = w;
        p[4] = out;
      },
      () => d.use('ceramic', palette.accent, 0.1, 0.4),
      () => d.use('solar', [1, 1.05, 1.05], 0.1, 0.5),
    );
  }
  if (d.lod > 1) return;
  d.use('emissive', palette.light, 0, 0.95);
  d.block(x, y + height, z, 0.14, y + height + 0.42, 0.14, 0.4);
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
    for (const side of [-1, 1])
      d.barrier(line[0]![0], roof.z + side * (half - 0.08), 0, 0.2, 0.26, y, y + 2.4, false);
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
  d.barrier(x, z, 0, 0.18, 0.18, y, y + height * 0.3, false);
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
function sailRoof(d: Draft, design: Design, wave: Wave): void {
  const { palette } = design;
  const { roof, rise, way } = wave;
  const rows = d.by(12, 7, 4, 3);
  const across = d.by(3, 2, 1, 1);
  const sheet = (i: number, j: number, p: Float64Array): void => {
    const t = j / rows;
    const [x, y, z] = onWave(wave, (i / across) * 2 - 1, t);
    p[0] = x;
    p[1] = y;
    p[2] = z;
    p[3] = (roof.z - z) * way;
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
      const thin = lightTube(d, palette.glow, 0.9);
      d.tube(
        rim.map(([a, b, c]) => [a + way * 0.24, b + 0.12, c] as const),
        thin,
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
  /** Radius of the lines of light along the edges. */
  line?: number,
  /** Half angle around the front in which no petal grows. */
  gate = 0,
): void {
  const { shell, glow } = design.palette;
  const rows = d.by(9, 6, 3, 2);
  const across = d.by(4, 2, 2, 1);
  const r0 = stem.hx + 0.6;
  for (let k = 0; k < count; k++) {
    const a = ((k + offset) / count) * TAU;
    if (Math.min(a, TAU - a) < gate) continue;
    const c = Math.cos(a);
    const n = Math.sin(a);
    const wide = ((TAU * (r0 + (reach - r0) * 0.55)) / count) * 0.6;
    const sheet = (i: number, j: number, p: Float64Array): void => {
      const t = Math.min(1, Math.max(0, j / rows));
      const w = (i / across) * 2 - 1;
      const r = petalRadius(t, r0, reach, open);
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
    const p = new Float64Array(6);
    if (d.lod === 0)
      // Around the roof garden the petals are walls. They lean out, so each has three rows.
      for (const [low, high] of [
        [0, 0.7],
        [0.7, 1.5],
        [1.5, 2.6],
      ] as const) {
        const at = (w: number, h: number): readonly [x: number, z: number] => {
          let [from, to] = [0, rows];
          for (let i = 0; i < 12; i++) {
            sheet(((w + 1) / 2) * across, (from + to) / 2, p);
            if (p[1]! < y + h) from = (from + to) / 2;
            else to = (from + to) / 2;
          }
          return [p[0]!, p[2]!];
        };
        const [near, far] = [at(0, low), at(0, high)];
        const lean = Math.hypot(far[0] - near[0], far[1] - near[1]);
        for (const w of [-1, -1 / 3, 1 / 3]) {
          const [ax, az] = at(w, (low + high) / 2);
          const [bx, bz] = at(w + 2 / 3, (low + high) / 2);
          const long = Math.hypot(bx - ax, bz - az) / 2;
          const turn = Math.atan2(bz - az, bx - ax);
          const deep = 0.11 + lean * 0.35;
          d.barrier((ax + bx) / 2, (az + bz) / 2, turn, long, deep, y + low, y + high, false);
        }
      }
    if (d.lod > 1 && line === undefined) continue;
    const rim: Vec3[] = [];
    for (let j = 1; j <= rows; j++) {
      sheet(0, j, p);
      rim.push([p[0]!, p[1]!, p[2]!]);
    }
    for (let j = rows - 1; j >= 1; j--) {
      sheet(across, j, p);
      rim.push([p[0]!, p[1]!, p[2]!]);
    }
    const thin = lightTube(d, glow, 0.8);
    d.tube(rim, line ?? thin, 3);
  }
}

/** A tall solar sail that grows out of one edge and passes the roof. */
function drawFin(d: Draft, design: Design, fin: Fin): void {
  const { palette } = design;
  const rows = d.by(18, 10, 6, 4);
  const across = d.by(3, 2, 1, 1);
  const { x, z, nx, nz, base, end } = fin;
  const sheet = (i: number, j: number, p: Float64Array): void => {
    const t = j / rows;
    const [px, py, pz] = onFin(fin, i / across, t);
    p[0] = px;
    p[1] = py;
    p[2] = pz;
    p[3] = (px - x) * nx + (pz - z) * nz;
    p[4] = base + (end - base) * t;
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
  const thin = lightTube(d, palette.glow, 0.9);
  const off = d.by(0.42, 0.42, 0.55, 0.8);
  d.tube(
    rim.map(([a, b, c]) => [a + nx * off, b, c + nz * off] as const),
    thin,
    3,
  );
}
