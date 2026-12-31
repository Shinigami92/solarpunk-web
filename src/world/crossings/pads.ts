import type { Crossing, Pad } from '../plan/crossings.ts';
import { lerp, type Random } from '../random.ts';
import { brass, glow, warmLine } from '../street/kinds.ts';
import { ball, bulb, lathe, TAU } from '../street/shapes.ts';
import type { Vec3 } from '../surface.ts';
import type { Draft } from '../towers/draft.ts';
import { fine, steps } from './craft.ts';

const YOUNG: Vec3 = [0.3, 0.6, 0.24];
const DEEP: Vec3 = [0.1, 0.36, 0.2];
const VEIN: Vec3 = [0.62, 0.86, 0.42];
const WINE: Vec3 = [0.62, 0.16, 0.24];
const BLUSH: Vec3 = [1, 0.74, 0.76];

/** Large leaves of glazed clay on slender stems, between real ones. */
export function buildPads(d: Draft, rng: Random, c: Crossing): void {
  c.pads.forEach((pad, i) => leaf(d, pad, rng.range(0, TAU), i));
  if (d.lod > 1) return;
  // A lamp like a lotus flower on both leaves in the middle, away from the way over them.
  const [a, b] = [c.pads[2]!, c.pads[3]!];
  lotus(d, a.x, a.y, a.z + Math.sign(a.z - b.z) * (a.r + 0.2), 0.3);
  lotus(d, b.x, b.y, b.z + Math.sign(b.z - a.z) * (b.r + 0.18), 0.24);
  if (!d.out.plants) return;
  // Real leaves around the feet, clear of the line that the boats take.
  for (const side of [-1, 1]) {
    for (const along of [-1, 1]) {
      const scale = rng.range(0.42, 0.56);
      d.plant('lily', side * 0.12, 0.02, along * rng.range(2.7, 3.3) + side * 0.3, {
        angle: rng.range(0, TAU),
        scale,
        stretch: 1,
        seed: rng.next(),
      });
    }
  }
}

function leaf(d: Draft, { x, y, z, r }: Pad, turn: number, index: number): void {
  // Every third line is a vein.
  const veins = d.by(11, 6, 5, 4);
  const n = veins * d.by(3, 2, 1, 1);
  const point = (i: number, s: number): readonly [number, number] => {
    const a = turn - ((i % n) / n) * TAU;
    const wave = 1 + 0.018 * Math.sin(a * 5 + index) + 0.012 * Math.sin(a * 9);
    return [x + Math.cos(a) * r * s * wave, z + Math.sin(a) * r * s * wave];
  };
  const rim = 0.085 + 0.02 * Math.sin(index * 2.1);
  const ring = (
    cuts: readonly (readonly [s: number, y: number])[],
    color?: (i: number, j: number) => Vec3,
    dark?: (j: number) => number,
  ): void => {
    d.grid(
      n,
      cuts.length - 1,
      true,
      (i, j, p) => {
        const [s, h] = cuts[j]!;
        const [px, pz] = point(i, s);
        p[0] = px;
        // Veins stand a little proud of the leaf.
        p[1] = y + h + (d.lod === 0 && i % 3 === 0 && s > 0.15 && s < 0.86 && h === 0 ? 0.014 : 0);
        p[2] = pz;
        p[3] = px;
        p[4] = pz + h;
        if (dark) p[5] = dark(j);
      },
      color,
    );
  };
  const tone = (i: number, j: number, last: number): Vec3 => {
    if (d.lod < 2 && i % (n / veins) === 0 && j < last) return VEIN;
    const t = j / last;
    return [0, 1, 2].map((k) => lerp(YOUNG[k]!, DEEP[k]!, t * 0.9)) as unknown as Vec3;
  };
  d.use('ceramic', DEEP, 0.05, index * 0.137);
  const top = d.by([0.9, 0.66, 0.34, 0], [0.9, 0.5, 0], [0.92, 0], [0.92, 0]);
  ring(
    top.map((s) => [s, 0] as const),
    (i, j) => tone(i, top.length - 1 - j, top.length - 1),
  );
  // The bent rim: green inside, the colour of wine outside.
  if (d.lod < 3) {
    ring(
      d.lod
        ? [
            [1.0, rim],
            [0.9, 0],
          ]
        : [
            [1.005, rim],
            [0.985, rim * 0.72],
            [0.95, 0.012],
            [0.9, 0],
          ],
      (_, j) => (j === 0 ? BLUSH : DEEP),
    );
  }
  ring(
    d.by(
      [
        [0.12, -0.24],
        [0.55, -0.13],
        [0.9, -0.08],
        [1.02, rim * 0.3],
        [1.005, rim],
      ],
      [
        [0.12, -0.24],
        [0.86, -0.085],
        [1.005, rim],
      ],
      [
        [0.12, -0.24],
        [1, 0.05],
      ],
      [
        [0.12, -0.2],
        [1, 0.05],
      ],
    ),
    () => WINE,
    (j) => (j < 2 ? 0.55 : 0.9),
  );
  fine(d, () => {
    // Close to the skin below the rim
    const skin = (s: number): number => lerp(-0.08, rim * 0.3, (s - 0.9) / 0.12) - 0.007;
    warmLine(d);
    ring([
      [0.94, skin(0.94)],
      [0.97, skin(0.97)],
    ]);
  });
  // The stem swings a little on its way to the ground.
  d.use('ceramic', [0.34, 0.5, 0.24], 0.05, index * 0.137, 0.8);
  const rows = d.by(6, 3, 1, 1);
  const lean = Math.sin(index * 1.7) * 0.12;
  d.tube(
    steps(0, 1, rows).map((t): Vec3 => {
      const h = lerp(-2.4, y - 0.15, t);
      return [x + lean * Math.sin(t * Math.PI), h, z + lean * Math.sin(t * Math.PI)];
    }),
    (t) => 0.12 - 0.065 * Math.sin(Math.min(1, t * 1.1) * Math.PI) + 0.1 * t ** 6,
    d.by(8, 5, 3, 3),
  );
}

/** A lamp between petals of white clay. */
function lotus(d: Draft, x: number, y: number, z: number, r: number): void {
  const base = y - 0.02;
  glow(d);
  if (d.lod === 0) ball(d, x, base + r * 0.5, z, r * 0.36, 8, 1.25);
  else bulb(d, x, base + r * 0.5, z, r * 0.36, 1.25);
  const petals = d.by(8, 5, 4, 4);
  for (const [ring, tilt, size] of d.lod
    ? ([[0, 0.62, 1]] as const)
    : ([
        [0, 0.42, 1],
        [0.5, 0.95, 1.08],
      ] as const)) {
    for (let k = 0; k < petals; k++) {
      const a = ((k + ring) / petals) * TAU;
      const [cs, sn] = [Math.cos(a), Math.sin(a)];
      const at = (i: number, j: number, p: Float64Array): void => {
        const t = j / d.by(3, 2, 2, 2);
        const s = (i / 2) * 2 - 1;
        const wide = Math.sin(Math.PI * t ** 0.75) * 0.34 * r * size + 0.012;
        const out = r * (0.2 + Math.sin(t * 1.5) * tilt * size);
        const h = r * size * (t * 1.18 - tilt * 0.42 * t * t);
        const cup = s * s * 0.07 * r;
        p[0] = x + cs * (out - cup) - sn * s * wide;
        p[1] = base + h;
        p[2] = z + sn * (out - cup) + cs * s * wide;
        p[3] = s * wide;
        p[4] = t;
      };
      const white = (): void => void d.use('ceramic', ring ? BLUSH : [1, 0.94, 0.92], 0.03);
      d.sheet(2, d.by(3, 2, 2, 2), 0.008, at, white, white, 'sharp');
    }
  }
  brass(d);
  const n = d.by(8, 5, 4, 4);
  lathe(
    d,
    x,
    z,
    [
      [0.03, -2.4],
      [0.03, base - 0.16],
      [r * 0.34, base],
      [r * 0.3, base + r * 0.16],
      [0, base + r * 0.1],
    ],
    n,
  );
}
