import { BENCHES, FOLK } from './folk.ts';
import { ISLAND_TRUNKS, POTS, QUAY_POTS, SKY_TRUNKS } from './gardens.ts';
import { CRATES, lampsOf, PETALS, SKY, STEM_X } from './layout.ts';
import { createGround, islandFloor, skyFloor, type Round } from './walk.ts';

/** Benches and people stop the player too, and a bench is longer than it is wide. */
const others = (place: 'island' | 'sky'): Round[] => [
  ...BENCHES.filter((one) => one.place === place).flatMap(({ x, z, turn }) =>
    [-0.76, 0, 0.76].map((side) => ({
      x: x + Math.cos(turn) * side,
      z: z - Math.sin(turn) * side,
      r: 0.24,
    })),
  ),
  ...FOLK.filter((one) => one.place === place && one.clip !== 'sit').map(({ x, z }) => ({
    x,
    z,
    r: 0.3,
  })),
  ...lampsOf(place).map(({ x, z }) => ({ x, z, r: 0.16 })),
];

export const islandGround = createGround(
  (x, z) => islandFloor(x, z),
  [
    ...ISLAND_TRUNKS,
    ...POTS,
    ...QUAY_POTS,
    ...others('island'),
    ...PETALS.map((z) => ({ x: STEM_X, z, r: 0.36 })),
    ...CRATES.map(({ x, z }) => ({ x, z, r: 0.78 })),
  ],
);

export const skyGround = createGround(skyFloor, [
  ...SKY_TRUNKS,
  ...others('sky'),
  { x: SKY.bed.x, z: SKY.bed.z, r: SKY.bed.r + 0.25 },
]);
