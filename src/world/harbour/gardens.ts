import { hash, lerp, Random } from '../random.ts';
import { trunksOf, type PlantKind, type PlantPlacement } from '../vegetation/kinds.ts';
import { CLIMBER, ISLAND, SKY } from './layout.ts';
import type { Round } from './walk.ts';

/** Plants of the island and of the garden in the sky, in their own frames. */

const TAU = Math.PI * 2;

class Beds {
  readonly list: PlantPlacement[] = [];
  readonly rng: Random;

  constructor(seed: number) {
    this.rng = new Random(seed);
  }

  put(
    kind: PlantKind,
    x: number,
    y: number,
    z: number,
    scale = 1,
    yaw?: number,
    stretch = 1,
  ): void {
    const { rng } = this;
    const seed = rng.next();
    const turn = rng.range(0, TAU);
    this.list.push({
      kind,
      x,
      y,
      z,
      yaw: yaw ?? turn,
      scale: scale * rng.range(0.9, 1.12),
      stretch,
      seed,
    });
  }

  /** By angle and distance to the tether. */
  polar(
    kind: PlantKind,
    angle: number,
    r: number,
    y: number,
    scale = 1,
    yaw?: number,
    stretch = 1,
  ) {
    this.put(kind, Math.cos(angle) * r, y, Math.sin(angle) * r, scale, yaw, stretch);
  }
}

/** Places on the island that stay free: around the benches in the garden. */
const free = (x: number, z: number, off: number): boolean =>
  Math.min(Math.abs(x), Math.abs(z)) > ISLAND.way + off;

function planIsland(): PlantPlacement[] {
  const beds = new Beds(4117);
  const { rng } = beds;
  const { garden, gardenHigh: y, canal, way, plaza } = ISLAND;
  // Rows of trees lead along the four ways to the middle. In the west they bloom.
  for (let q = 0; q < 4; q++) {
    const angle = (q / 4) * TAU;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const kind: PlantKind = q % 2 === 0 ? 'cherry' : 'jacaranda';
    for (let i = 0; i < 4; i++) {
      const out = lerp(43, 67, i / 3);
      for (const side of [-1, 1]) {
        const off = side * (way + (kind === 'cherry' ? 3.1 : 3.9));
        beds.put(kind, c * out - s * off, y, s * out + c * off, kind === 'cherry' ? 1.02 : 0.86);
        // Lavender and small flowers at their feet
        for (let k = 0; k < 5; k++) {
          const along = out + (k - 2) * 1.5;
          const edge = side * (way + 0.95 + rng.range(-0.1, 0.15));
          beds.put('lavender', c * along - s * edge, y, s * along + c * edge, 0.95);
        }
      }
    }
  }
  // Hedges and hanging plants at the rim above the quay
  for (let i = 0; i < 190; i++) {
    const a = (i / 190) * TAU;
    const [x, z] = [Math.cos(a) * garden, Math.sin(a) * garden];
    if (!free(x, z, 1.1)) continue;
    if (i % 2 === 0) beds.polar('trailing', a, garden + 0.42, y + 0.55, 0.62, a, 0.7);
    beds.polar(i % 7 === 3 ? 'oleander' : 'laurel', a, garden - 2.1, y, i % 7 === 3 ? 0.62 : 0.66);
    if (i % 5 === 0) beds.polar('bougainvillea', a, garden + 0.36, y - 1.8, 0.42, a);
  }
  // Four quarters: meadow, orchard, fields for the kitchen of the climbers, and a shady grove.
  const spots = (
    count: number,
    from: number,
    to: number,
    quarter: number,
    draw: (x: number, z: number, i: number) => void,
  ): void => {
    for (let i = 0, tries = 0; i < count && tries < count * 12; tries++) {
      const a = rng.range(quarter * (TAU / 4) + 0.06, (quarter + 1) * (TAU / 4) - 0.06);
      const r = Math.sqrt(rng.range(from * from, to * to));
      const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
      if (!free(x, z, 5.6)) continue;
      draw(x, z, i);
      i++;
    }
  };
  // Quarter 0 lies between east and south, then the south-west and so on.
  spots(16, 44, 66, 0, (x, z) => beds.put('citrus', x, y, z, 1.05));
  spots(90, 40, 68, 0, (x, z, i) => beds.put(i % 3 ? 'daisy' : 'poppy', x, y, z, 1.05));
  for (let row = 0; row < 7; row++) {
    const r = 42 + row * 3.7;
    const kind = (['lettuce', 'bean', 'wheat', 'wheat', 'bean', 'lettuce', 'wheat'] as const)[row]!;
    const count = Math.floor((r * 0.95) / 3);
    for (let i = 0; i < count; i++) {
      const a = TAU / 4 + 0.31 + (i / count) * 0.95;
      const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
      if (free(x, z, 6)) beds.put(kind, x, y, z, 1, a + Math.PI / 2);
    }
  }
  spots(5, 46, 64, 1, (x, z) => beds.put('olive', x, y, z, 0.86));
  spots(230, 39, 68, 2, (x, z, i) =>
    beds.put(i % 4 === 0 ? 'plume' : i % 3 === 0 ? 'poppy' : 'daisy', x, y, z, 1.1),
  );
  spots(4, 47, 62, 2, (x, z) => beds.put('cherry', x, y, z, 0.8));
  spots(6, 46, 65, 3, (x, z, i) =>
    beds.put(i < 2 ? 'willow' : 'olive', x, y, z, i < 2 ? 0.72 : 0.9),
  );
  spots(120, 39, 68, 3, (x, z, i) =>
    beds.put(i % 3 === 0 ? 'hydrangea' : 'fern', x, y, z, i % 3 === 0 ? 0.85 : 1.1),
  );
  spots(9, 40, 66, 3, (x, z) => beds.put('boulder', x, y - 0.12, z, 0.8));
  // The ring canal
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * TAU + rng.range(-0.02, 0.02);
    const inner = i % 2 === 0;
    const r = inner ? plaza + 1.3 : canal - 1.1;
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    if (Math.min(Math.abs(x), Math.abs(z)) < ISLAND.bridge + 1.2) continue;
    if (i % 3 !== 0) beds.put('reed', x, ISLAND.canalWater - 0.45, z, inner ? 0.42 : 0.6);
    if (i % 4 === 1)
      beds.polar('lily', a, (plaza + canal) / 2 + rng.range(-1.6, 1.6), ISLAND.canalWater, 0.9);
  }
  // Round pots on the plaza
  for (const { x, z } of POTS) {
    beds.put('citrus', x, y + 0.82, z, 0.92);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU + x;
      beds.put(
        k % 2 ? 'daisy' : 'lavender',
        x + Math.cos(a) * 0.75,
        y + 0.8,
        z + Math.sin(a) * 0.75,
        0.55,
      );
    }
  }
  for (const { x, z } of QUAY_POTS) beds.put('olive', x, 1.69 + 0.85, z, 0.62);
  return beds.list;
}

/** Pots with orange trees around the stage. */
export const POTS: readonly Round[] = Array.from({ length: 12 }, (_, i) => {
  const a = ((i + 0.5) / 12) * TAU;
  return { x: Math.cos(a) * 24.2, z: Math.sin(a) * 24.2, r: 1.15 };
}).filter(({ x, z }) => free(x, z, 0.4));

/** Olive trees in pots along the quay. */
export const QUAY_POTS: readonly Round[] = Array.from({ length: 20 }, (_, i) => {
  const a = ((i + 0.5) / 20) * TAU;
  return { x: Math.cos(a) * 86.5, z: Math.sin(a) * 86.5, r: 1.05 };
}).filter(({ x, z }) => free(x, z, 2.4));

function planSky(): PlantPlacement[] {
  const beds = new Beds(929);
  const { rng } = beds;
  const { inner, outer, lookout, bed, bench } = SKY;
  const open = (x: number, z: number, room: number): boolean => {
    if (Math.hypot(x - lookout.x, z - lookout.z) < lookout.r + room) return false;
    if (Math.hypot(x - bench.x, z - bench.z) < 1.6 + room) return false;
    const a = Math.atan2(z, x);
    // The bridges end on the ring.
    return SKY.bridges.every((way) => {
      const turn = Math.abs(Math.atan2(Math.sin(a - way), Math.cos(a - way)));
      return Math.hypot(x, z) > 27.5 || turn * inner > SKY.bridge + 0.5 + room;
    });
  };
  // Trees stand on both sides of the way, by turns.
  const trees: readonly PlantKind[] = [
    'cherry',
    'citrus',
    'olive',
    'cherry',
    'citrus',
    'jacaranda',
  ];
  for (let i = 0; i < 24; i++) {
    const a = ((i + 0.5) / 24) * TAU;
    const out = i % 2 === 0;
    const r = out ? outer - 2.9 : inner + 2.4;
    const kind = trees[i % trees.length]!;
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    if (!open(x, z, 0.6)) continue;
    beds.put(
      kind,
      x,
      0,
      z,
      kind === 'jacaranda' ? 0.5 : kind === 'cherry' ? 0.74 : kind === 'olive' ? 0.72 : 0.95,
    );
  }
  for (let i = 0; i < 560; i++) {
    const a = rng.range(0, TAU);
    const side = rng.chance(0.55);
    const r = side ? rng.range(31.9, outer - 0.9) : rng.range(inner + 0.7, 27.1);
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    if (!open(x, z, 0.35)) continue;
    // Each part of the ring has its own flowers.
    const part = Math.floor(((a + rng.range(-0.12, 0.12)) / TAU) * 9 + 9) % 9;
    const kinds = (
      [
        ['lavender', 'daisy'],
        ['fern', 'hydrangea'],
        ['daisy', 'poppy'],
        ['plume', 'lavender'],
        ['daisy', 'plume'],
        ['fern', 'hydrangea'],
        ['poppy', 'lavender'],
        ['daisy', 'broom'],
        ['hydrangea', 'fern'],
      ] as const
    )[part]!;
    const kind = kinds[rng.chance(0.62) ? 0 : 1];
    beds.put(kind, x, 0, z, kind === 'hydrangea' || kind === 'broom' ? 0.7 : 0.88);
  }
  // Flowers around the empty bed
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU;
    const r = bed.r + 0.62 + (i % 2) * 0.35;
    beds.put(
      i % 3 === 0 ? 'lavender' : 'daisy',
      bed.x + Math.cos(a) * r,
      0,
      bed.z + Math.sin(a) * r,
      0.5,
    );
  }
  // Hanging gardens at the hub
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * TAU;
    if (SKY.bridges.some((way) => Math.abs(Math.atan2(Math.sin(a - way), Math.cos(a - way))) < 0.2))
      continue;
    if (Math.hypot(Math.cos(a) * 12 - CLIMBER.x, Math.sin(a) * 12 - CLIMBER.z) < 5.4) continue;
    beds.polar(i % 3 ? 'fern' : 'hydrangea', a, SKY.hub - 1.9, 0.62, 0.62);
    if (i % 2) beds.polar('trailing', a, SKY.hub - 0.98, 0.62, 0.6, a, 0.8);
  }
  return beds.list;
}

export const ISLAND_PLANTS: readonly PlantPlacement[] = planIsland();
export const SKY_PLANTS: readonly PlantPlacement[] = planSky();

const rounds = (plants: readonly PlantPlacement[]): Round[] =>
  trunksOf(plants).map(({ x, z, radius }) => ({ x, z, r: Math.max(0.16, radius) }));
export const ISLAND_TRUNKS: readonly Round[] = rounds(ISLAND_PLANTS);
export const SKY_TRUNKS: readonly Round[] = rounds(SKY_PLANTS);

/** Moves plants from their own frame to the world. */
export const moved = (
  plants: readonly PlantPlacement[],
  x: number,
  y: number,
  z: number,
): PlantPlacement[] =>
  plants.map((plant) => ({ ...plant, x: plant.x + x, y: plant.y + y, z: plant.z + z }));

/** A small number between 0 and 1 for a thing that needs one. */
export const chance = (a: number, b = 0): number => (hash(a, b, 911) % 1000) / 1000;
