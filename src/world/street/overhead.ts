import type { Random } from '../random.ts';
import type { Vec3 } from '../surface.ts';
import type { Draft } from '../towers/draft.ts';
import { grow, mixture, row } from './green.ts';
import { brass, coolLine, glow, shell, soil, warmLine } from './kinds.ts';
import { bulb, lathe, type Profile } from './shapes.ts';

const CLOTH: readonly Vec3[] = [
  [1, 0.42, 0.3],
  [1, 0.72, 0.24],
  [0.3, 0.72, 0.62],
  [1, 0.93, 0.8],
  [0.42, 0.66, 0.95],
  [0.95, 0.5, 0.66],
];

/**
 * A cable from house to house over the street, with lamps and either pennants or hanging plants.
 * Its ends are `size` and `inner` metres away from the middle.
 */
export function garland(d: Draft, rng: Random, seed: number, right: number, left: number): void {
  const height = 5.7 + seed * 0.8;
  const span = right + left;
  const sag = span * 0.085;
  const at = (t: number): Vec3 => {
    const bend = 4 * t * (1 - t);
    return [-left + span * t, height - sag * bend, Math.sin(t * Math.PI) * 0.06];
  };
  const steps = d.by(12, 6, 2, 1);
  d.use('iron', [0.5, 0.52, 0.5], 0.1);
  d.tube(
    Array.from({ length: steps + 1 }, (_, i) => at(i / steps)),
    d.by(0.012, 0.016, 0.02, 0.02),
    3,
  );
  const lamps = Math.max(3, Math.round(span / d.by(1.05, 2.1, 5, 9)));
  glow(d);
  for (let i = 0; i < lamps; i++) {
    const [x, y, z] = at((i + 0.5) / lamps);
    if (d.lod < 2) bulb(d, x, y - 0.13, z, d.lod ? 0.1 : 0.075, 1.25);
  }
  if (d.lod > 1) return;
  brass(d);
  if (d.lod === 0) {
    for (let i = 0; i < lamps; i++) {
      const [x, y, z] = at((i + 0.5) / lamps);
      d.block(x, y - 0.06, z, 0.022, y + 0.01, 0.022);
    }
  }
  if (seed < 0.3) return;
  if (seed > 0.72) {
    if (!d.out.plants) return;
    const count = Math.round(span / 0.8);
    for (let i = 1; i < count; i++) {
      const [x, y, z] = at(i / count);
      const scale = rng.range(0.3, 0.44);
      grow(d, rng, 'trailing', x, y + 0.04, z, scale, rng.range(0.5, 1), Math.PI / 2);
    }
    return;
  }
  // Pennants in the shape of leaves. Both sides are drawn, because light shines through them.
  const first = rng.int(0, CLOTH.length - 1);
  const count = Math.round(span / d.by(0.62, 1.1, 2, 2));
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const [x, y, z] = at(t);
    d.use('fabric', CLOTH[(first + (i % 3) * 2) % CLOTH.length]!, 0.1, 0.1);
    const w = 0.17;
    const h = 0.46 + 0.1 * Math.sin(i * 2.4);
    const blow = Math.sin(i * 1.7 + seed * 40) * 0.1;
    for (const side of [1, -1]) {
      const a = d.vertex(x - w, y - 0.01, z + side * 0.004, 0, 0, side, 0, 0);
      const b = d.vertex(x + w, y - 0.01, z + side * 0.004, 0, 0, side, w * 2, 0);
      const middle = z + blow * 0.5 + side * 0.004;
      const c = d.vertex(x + w * 0.8, y - h * 0.55, middle, 0, 0, side, w * 1.8, h * 0.55);
      const e = d.vertex(x, y - h, z + blow + side * 0.004, 0, 0, side, w, h);
      const f = d.vertex(x - w * 0.8, y - h * 0.55, middle, 0, 0, side, 0, h * 0.55);
      for (const [p, q, r] of [
        [a, f, c],
        [a, c, b],
        [f, e, c],
      ] as const) {
        if (side > 0) d.out.triangle(p, q, r);
        else d.out.triangle(p, r, q);
      }
    }
  }
}

export const ISLAND = { hx: 0.72, hz: 2.5 } as const;

/** Outline of a planted island: a long oval with soft corners. */
const outline = (angle: number): number =>
  (Math.abs(Math.cos(angle) / ISLAND.hx) ** 3.4 + Math.abs(Math.sin(angle) / ISLAND.hz) ** 3.4) **
  (-1 / 3.4);

/** Raised bed at the kerb with a small tree, flowers and a rim to sit on. */
export function island(d: Draft, rng: Random, seed: number): void {
  const sides = d.by(36, 12, 6, 6);
  const ring = (profile: Profile): void =>
    lathe(d, 0, 0, profile, sides, { shape: outline, plain: true });
  if (seed < 0.5) shell(d, seed);
  else d.use('limestone', [1.05, 1, 0.92], 0.3, seed);
  if (d.lod === 0) {
    ring([
      [0.98, -0.4],
      [0.98, 0.32],
      [1, 0.37],
      [1, 0.42],
      [0.97, 0.45],
      [0.86, 0.45],
      [0.84, 0.42],
      [0.84, 0.3],
    ]);
  } else {
    ring([
      [1, -0.3],
      [1, 0.45],
      [0.84, 0.45],
    ]);
  }
  if (d.lod === 0) {
    (seed < 0.7 ? warmLine : coolLine)(d, seed);
    ring([
      [0.985, 0.3],
      [0.995, 0.33],
    ]);
  }
  soil(d);
  ring([
    [0.85, 0.37],
    [0.01, 0.44],
  ]);
  if (d.lod > 1 && !d.out.plants) return;
  const roll = rng.next();
  const y = 0.4;
  if (roll < 0.4) grow(d, rng, 'citrus', 0, y, 0, rng.range(0.72, 0.92));
  else if (roll < 0.62) grow(d, rng, 'cherry', 0, y, 0, rng.range(0.46, 0.56));
  else if (roll < 0.8) grow(d, rng, 'olive', 0, y, 0, rng.range(0.52, 0.62));
  else grow(d, rng, 'jacaranda', 0, y, 0, rng.range(0.36, 0.42));
  if (d.lod > 1) return;
  const mix = mixture(rng);
  for (const x of [-0.24, 0.24]) row(d, rng, mix, x, y, 1.75, d.by(7, 3, 0, 0), 0.36);
}
