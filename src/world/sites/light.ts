import type { Draft } from '../towers/draft.ts';
import type { Vec3 } from '../surface.ts';
import { boltRing, fine } from '../street/craft.ts';
import { ball, disc, face, lathe, pole, TAU } from '../street/shapes.ts';
import { boards, brass, coolLine, glow, shell, warmLine } from '../street/kinds.ts';
import {
  band,
  bed,
  bedShape,
  drawPetal,
  DUSK,
  lay,
  LIFT,
  onPetal,
  PALE,
  ribbon,
  SAND,
  SEA,
  terrace,
  type Petal,
  type Site,
  type Stage,
} from './common.ts';
import { roundBench } from './details.ts';

/** Metres between two cells of a light garden. */
export const SPACING = 3;
/** Cells along one side. */
export const CELLS = 7;
/** Half the side of the square with all cells. */
export const FIELD = (CELLS * SPACING) / 2;

/** Beds in the four segments between the square and the round edge. Each leaves a way in. */
const BEDS = [0, 1, 2, 3].flatMap((k) => {
  const a = (k / 4) * TAU;
  return [
    [12.6, 14.6, a - 0.52, a - 0.15],
    [12.6, 14.6, a + 0.15, a + 0.52],
  ] as const;
});

const petalAt = (a: number, sign: number): Petal => ({
  x: Math.cos(a) * 14.3 - Math.sin(a) * sign * 1.7,
  z: Math.sin(a) * 14.3 + Math.cos(a) * sign * 1.7,
  angle: a + (sign * Math.PI) / 2,
  spine: (t) => [0.4 * Math.sin(Math.PI * t) - 1.55 * t ** 3, LIFT + 5 * t],
  width: 1.2,
  cup: 0.15,
});

const line = (d: Draft, a: Vec3, b: Vec3, half: number): void => {
  const steps = d.by(6, 2, 1, 1);
  ribbon(
    d,
    Array.from({ length: steps + 1 }, (_, i): Vec3 => [
      a[0] + ((b[0] - a[0]) * i) / steps,
      a[1],
      a[2] + ((b[2] - a[2]) * i) / steps,
    ]),
    half,
  );
};

/** The floor of a riddle: a square field of cells, like a board, in a round garden. */
function field(d: Draft): void {
  const y = LIFT + 0.006;
  lay(d, DUSK, 0.3, 0.8);
  line(d, [-FIELD, y, 0], [FIELD, y, 0], FIELD);
  lay(d, PALE, 0.6);
  for (let ix = 0; ix < CELLS; ix++) {
    for (let iz = 0; iz < CELLS; iz++) {
      const x = (ix - (CELLS - 1) / 2) * SPACING;
      const z = (iz - (CELLS - 1) / 2) * SPACING;
      lay(d, (ix + iz) % 2 === 0 ? PALE : SAND, 0.1 + ((ix * 3 + iz * 5) % 7) * 0.12);
      ribbon(
        d,
        [
          [x - SPACING / 2 + 0.07, y + 0.006, z],
          [x + SPACING / 2 - 0.07, y + 0.006, z],
        ],
        SPACING / 2 - 0.07,
      );
      if (d.lod > 0) continue;
      lay(d, SEA, 0.35);
      disc(d, x, y + 0.012, z, 0.62, 28);
      // Ring of brass with marks for the four directions
      fine(d, () => {
        brass(d);
        band(
          d,
          [
            [0.655, y + 0.014],
            [0.615, y + 0.014],
          ],
          28,
          0,
          TAU,
          x,
          z,
        );
        for (let k = 0; k < 4; k++) {
          const [c, s] = [Math.round(Math.cos((k / 4) * TAU)), Math.round(Math.sin((k / 4) * TAU))];
          const at = (r: number): Vec3 => [x + c * r, y + 0.014, z + s * r];
          ribbon(d, [at(0.66), at(0.9)], (t) => 0.035 * (1 - t) + 0.004);
        }
      });
    }
  }
  brass(d);
  for (const s of [-1, 1]) {
    line(d, [-FIELD, y + 0.01, s * FIELD], [FIELD, y + 0.01, s * FIELD], 0.09);
    line(d, [s * FIELD, y + 0.01, -FIELD], [s * FIELD, y + 0.01, FIELD], 0.09);
  }
}

/** Cast foot of a gate leaf and the veins on its wooden back. */
function gateParts(d: Draft, petal: Petal): void {
  d.use('brass', [1, 0.86, 0.66], 0.25);
  lathe(
    d,
    petal.x,
    petal.z,
    [
      [0.36, LIFT - 0.02],
      [0.36, LIFT + 0.03],
      [0.345, LIFT + 0.045],
      [0.2, LIFT + 0.07],
      [0.15, LIFT + 0.12],
      [0.125, LIFT + 0.34],
      [0.138, LIFT + 0.36],
      [0.138, LIFT + 0.395],
      [0.09, LIFT + 0.415],
      [0, LIFT + 0.42],
    ],
    20,
  );
  boltRing(d, petal.x, LIFT + 0.043, petal.z, 0.275, 6, 0.024, 0.3);
  const side: Vec3 = [-Math.sin(petal.angle), 0, Math.cos(petal.angle)];
  const back = (s: number, t: number): Vec3 => onPetal(petal, s, t, 0.062);
  fine(d, () => {
    brass(d);
    pole(
      d,
      Array.from({ length: 13 }, (_, i) => back(0, 0.05 + (i / 12) * 0.92)),
      (t) => 0.03 - 0.018 * t,
      6,
      side,
    );
    for (let k = 0; k < 7; k++) {
      const t = 0.14 + k * 0.105;
      for (const s of [-1, 1])
        pole(
          d,
          [0, 0.35, 0.68, 0.95].map((u) => back(s * u, t + 0.1 * u ** 1.4)),
          (u) => 0.014 - 0.007 * u,
          4,
          [Math.cos(petal.angle), 0, Math.sin(petal.angle)],
        );
    }
  });
}

/** Sun of stone and brass in the floor of each gate. */
function thresholds({ d, spot }: Stage): void {
  if (d.lod > 1) return;
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU;
    const sun = spot(Math.cos(a) * 12.45, Math.sin(a) * 12.45, a, 0);
    const y = LIFT + 0.008;
    lay(sun, DUSK, 0.4);
    disc(sun, 0, y, 0, 1.55, d.by(48, 16, 4, 4));
    const rays = 16;
    for (let i = 0; i < rays; i++) {
      const at = (r: number, turn: number): Vec3 => {
        const b = ((i + turn) / rays) * TAU;
        return [Math.cos(b) * r, y + 0.005, Math.sin(b) * r];
      };
      const far = i % 2 ? 1.12 : 1.42;
      for (const s of [-0.5, 0.5]) {
        if (i % 2) lay(sun, s > 0 ? SEA : PALE, 0.3 + i * 0.03);
        else sun.use('brass', s > 0 ? [1, 0.82, 0.5] : [0.75, 0.52, 0.3], 0.1, 0.3);
        face(sun, [at(0.42, 0), at(0.62, s * 0.8), at(far, 0)], 0, 1, 0);
      }
    }
    brass(sun);
    for (const [outer, inner] of [
      [1.55, 1.49],
      [0.4, 0.36],
    ] as const)
      band(
        sun,
        [
          [outer, y + 0.007],
          [inner, y + 0.007],
        ],
        d.by(48, 16, 4, 4),
      );
    lay(sun, SEA, 0.6);
    disc(sun, 0, y + 0.005, 0, 0.37, d.by(24, 10, 4, 4));
  }
}

function gates({ d }: Stage): void {
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU;
    for (const sign of [-1, 1]) {
      const petal = petalAt(a, sign);
      drawPetal(
        d,
        petal,
        d.by(5, 2, 1, 1),
        d.by(12, 5, 2, 1),
        () => shell(d),
        () => boards(d, 0.3),
        () => (k % 2 ? coolLine(d) : warmLine(d)),
      );
      if (d.lod > 0) continue;
      gateParts(d, petal);
      glow(d);
      const [x, y, z] = onPetal(petal, 0, 0.98);
      ball(d, x, y, z, 0.1, 8);
    }
  }
}

/** Curved benches at the four corners of the field. */
function benches(d: Draft): void {
  for (let k = 0; k < 4; k++)
    roundBench(d, 15.26, ((k + 0.5) / 4) * TAU, 2.1, LIFT, 1, 0.1 + k * 0.23);
}

export const light: Site = {
  draw(stage) {
    const { d } = stage;
    terrace(d, stage.reach, [PALE, SAND], [12.4]);
    if (d.lod < 3) field(d);
    gates(stage);
    thresholds(stage);
    for (const [r0, r1, from, to] of BEDS) bed(stage, r0, r1, from, to);
    benches(d);
  },
  shape(b) {
    for (const [r0, r1, from, to] of BEDS) bedShape(b, r0, r1, from, to);
    for (let k = 0; k < 4; k++) {
      const a = ((k + 0.5) / 4) * TAU;
      b.ring(0, 0, 15.26, 0.3, a - 0.15, a + 0.15, 3, 0, LIFT + 0.44, true);
      for (const sign of [-1, 1]) {
        const { x, z } = petalAt((k / 4) * TAU, sign);
        b.add(x, z, 0.45, 0.45, 0, 4, false, (k / 4) * TAU);
      }
    }
  },
};
