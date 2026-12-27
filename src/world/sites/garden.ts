import type { Vec3 } from '../surface.ts';
import type { Draft } from '../towers/draft.ts';
import { pavilion } from '../street/centre.ts';
import { grow } from '../street/green.ts';
import { boards, brass, coolLine, glow, warmLine, wood } from '../street/kinds.ts';
import { ball, curve, hoop, pole, TAU } from '../street/shapes.ts';
import {
  bed,
  bedShape,
  drawPetal,
  drawSpiral,
  lay,
  LIFT,
  PALE,
  ribbon,
  SAND,
  SEA,
  spiralShape,
  terrace,
  type Site,
  type Spiral,
} from './common.ts';
import type { Route } from './routes.ts';

/** How the great vine reaches the first roof, in metres from the middle of the site. */
export interface Growth {
  /** Place at the edge of the roof where the bridge arrives, and the height of the roof. */
  x: number;
  z: number;
  top: number;
  /** Where the vine grows out of the plaza. */
  stemX: number;
  stemZ: number;
  /** Direction in which the stairs wind up: 1 or -1. */
  sign: number;
}

/** Radius of the glass house. */
const HOUSE = 4.9;
const RISE = 0.31;
/** Turn from step to step. */
const STEP = 0.148;
/** Half width of the bridge. */
const HALF = 1.2;
/** Angle between the bridge and the last step, which leaves room for heads. */
const LAST = 0.5;
/** The street arrives here. */
const ENTRY = 1.25;
/** The bridge lies above the beds at the edge of the roof. */
export const ABOVE = 0.44;
export const INSIDE = 2.6;

export interface Climb {
  stairs: Spiral;
  sign: number;
  /** Direction and length of the bridge. */
  angle: number;
  length: number;
  deck: number;
}

export function climbTo({ x, z, top, stemX, stemZ, sign }: Growth): Climb {
  const angle = Math.atan2(z - stemZ, x - stemX);
  const deck = top + ABOVE;
  const count = Math.ceil((deck - LIFT) / RISE);
  return {
    stairs: {
      x: stemX,
      z: stemZ,
      from: angle - sign * (LAST + count * STEP),
      step: STEP * sign,
      count,
      inner: 1.5,
      outer: 3.9,
      y: LIFT,
      rise: (deck - LIFT) / count,
    },
    sign,
    angle,
    length: Math.hypot(x - stemX, z - stemZ) + INSIDE,
    deck,
  };
}

/** Turn around the vine on the way from the street to the first step. */
function detour({ stairs, sign }: Climb): { start: number; turn: number } {
  const start = Math.atan2(Math.sin(ENTRY) * 17 - stairs.z, Math.cos(ENTRY) * 17 - stairs.x);
  const goal = stairs.from - sign * 0.5;
  return { start, turn: ((((goal - start) * sign) % TAU) + TAU) % TAU };
}

/** Stairs may wind to both sides. The better one is closer to the street. */
export function bestSign(growth: Omit<Growth, 'sign'>): number {
  const turn = (sign: number): number => detour(climbTo({ ...growth, sign })).turn;
  return turn(1) <= turn(-1) ? 1 : -1;
}

/** Way over the plaza to the first step. It winds up like the vine itself. */
function approach(climb: Climb): Vec3[] {
  const { stairs, sign } = climb;
  const { start, turn } = detour(climb);
  const at = (r: number, a: number): Vec3 => [
    stairs.x + Math.cos(a) * r,
    LIFT,
    stairs.z + Math.sin(a) * r,
  ];
  const far = Math.hypot(Math.cos(ENTRY) * 17 - stairs.x, Math.sin(ENTRY) * 17 - stairs.z);
  const parts = Math.max(2, Math.ceil(turn / 0.6));
  return curve(
    [
      [Math.cos(ENTRY) * 18.4, LIFT, Math.sin(ENTRY) * 18.4],
      ...Array.from({ length: parts }, (_, i): Vec3 => {
        const t = (i + 0.6) / parts;
        return at(Math.min(far * 0.86, far + (4.9 - far) * t ** 0.7), start + sign * turn * t);
      }),
      at(2.7, stairs.from - sign * 0.06),
    ],
    36,
  );
}

const around = (climb: Climb, r: number, lift: number, rows: number): Vec3[] =>
  Array.from({ length: rows + 1 }, (_, i) => {
    const { stairs } = climb;
    const k = (i / rows) * stairs.count;
    const a = stairs.from + stairs.step * k;
    return [
      stairs.x + Math.cos(a) * r,
      stairs.y + k * stairs.rise + lift,
      stairs.z + Math.sin(a) * r,
    ];
  });

const onBridge = (climb: Climb, along: number, side: number, y: number): Vec3 => {
  const { stairs } = climb;
  const c = Math.cos(climb.angle);
  const s = Math.sin(climb.angle);
  return [stairs.x + c * along - s * side, y, stairs.z + s * along + c * side];
};

/** The line of light from the street to the first blossom. */
export function gardenRoutes(growth: Growth): Route[] {
  const climb = climbTo(growth);
  return [
    { id: 'way', points: approach(climb) },
    { id: 'climb', points: around(climb, 4.06, 0.12, 70) },
    {
      id: 'bridge',
      points: Array.from({ length: 17 }, (_, i) =>
        onBridge(climb, 3 + ((climb.length - 3) * i) / 16, 0, climb.deck + 0.012),
      ),
    },
  ];
}

function gate(d: Draft, x: number, z: number, angle: number, size: number): void {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const n = d.by(18, 8, 4, 3);
  // Two leaves lean together above the way.
  const rib = (sign: number, push: number): Vec3[] =>
    Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n;
      const side =
        sign * (size * 0.62 * (1 - t ** 2.6) * (1 + 0.42 * Math.sin(Math.PI * t)) + push);
      const out = Math.sin(Math.PI * t) * size * 0.1;
      return [x + c * out - s * side, LIFT - 0.05 + size * 1.32 * t, z + s * out + c * side];
    });
  for (const sign of [-1, 1]) {
    wood(d, 0.3);
    pole(d, rib(sign, 0), (t) => 0.17 - 0.09 * t, d.by(8, 4, 3, 3), [c, 0, s]);
    if (d.lod > 0) continue;
    warmLine(d);
    d.tube(rib(sign, -0.14).slice(1, -3), 0.02, 3);
  }
}

export const garden = (growth: Growth): Site => {
  const climb = climbTo(growth);
  const root = { x: growth.stemX, z: growth.stemZ };
  // The glass house of the gardeners stands on the other side of the plaza.
  const away = Math.atan2(growth.stemZ, growth.stemX) + Math.PI;
  const apart = Math.max(8.4, 10 - Math.hypot(growth.stemX, growth.stemZ));
  const house = { x: Math.cos(away) * apart, z: Math.sin(away) * apart, angle: away + Math.PI };
  const { stairs, deck, length, angle } = climb;
  const gates = [0.07, 0.36].map((t, k) => {
    const way = approach(climb);
    const i = Math.round(t * (way.length - 1));
    const a = way[i]!;
    const b = way[i + 1]!;
    return { x: a[0], z: a[2], angle: Math.atan2(b[2] - a[2], b[0] - a[0]), size: 3.7 - k * 0.5 };
  });
  return {
    draw(stage) {
      const { d, rng } = stage;
      terrace(d, stage.reach, [PALE, SAND, PALE, PALE], [14.6, 14.2]);
      if (d.lod < 2) {
        // The floor turns like the shell of a snail around the foot of the vine.
        for (let k = 0; k < 9; k++) {
          const turn = (k / 9) * TAU;
          lay(d, k % 3 === 0 ? SEA : SAND, 0.2 + k * 0.08);
          ribbon(
            d,
            Array.from({ length: d.by(22, 9, 1, 1) + 1 }, (_, i): Vec3 => {
              const t = i / d.by(22, 9, 1, 1);
              const r = 4.6 + 5.6 * t ** 1.2;
              const a = turn + 1.7 * t;
              return [
                stairs.x * (1 - t) + Math.cos(a) * r,
                LIFT + 0.005,
                stairs.z * (1 - t) + Math.sin(a) * r,
              ];
            }),
            (t) => 0.03 + 0.5 * Math.sin(Math.PI * t) ** 0.8,
          );
        }
        const way = approach(climb);
        brass(d);
        ribbon(d, way, 0.95, 0.01);
        lay(d, PALE, 0.7, 1.04);
        ribbon(d, way, 0.88, 0.016);
        d.use('slate', [0.2, 0.26, 0.3], 0.05, 0.4);
        ribbon(d, way, 0.2, 0.022);
      }
      for (const { x, z, angle: turn, size } of gates) gate(d, x, z, turn, size);

      // Five shoots wind around each other up to the crown.
      const rows = d.by(34, 14, 5, 3);
      const tall = Math.max(deck + 3.4, 20);
      const shoots = d.by(5, 4, 2, 1);
      for (let k = 0; k < shoots; k++) {
        d.use('ceramic', k % 2 ? [0.5, 0.86, 0.62] : [0.72, 0.96, 0.74], 0.1, 0.2 * k);
        d.tube(
          Array.from({ length: rows + 1 }, (_, i): Vec3 => {
            const t = i / rows;
            const a = (k / shoots) * TAU + t * 9.4;
            const r =
              shoots === 1 ? 0 : 0.62 + 0.5 * (1 - t) ** 3 + 0.5 * Math.max(0, t - 0.86) * 3;
            return [stairs.x + Math.cos(a) * r, LIFT - 0.2 + tall * t, stairs.z + Math.sin(a) * r];
          }),
          (t) => (shoots === 1 ? 1 : 0.42 - 0.22 * t),
          d.by(7, 4, 3, 3),
        );
      }
      drawSpiral(
        d,
        stairs,
        () => boards(d, 0.3),
        () => d.use('ceramic', [0.6, 0.92, 0.68], 0.08, 0.3),
      );
      // Small leaves carry the stairs.
      if (d.lod < 2) {
        const count = d.by(20, 10, 1, 1);
        for (let k = 0; k < count; k++) {
          const q = ((k + 0.5) / count) * stairs.count;
          const a = stairs.from + stairs.step * q;
          const y = stairs.y + q * stairs.rise;
          drawPetal(
            d,
            {
              ...root,
              angle: a,
              spine: (t) => [0.8 + 4.5 * t, y - 1.4 + 1.55 * t ** 0.7 + 0.7 * t * t],
              width: 1.7,
              cup: 0.05,
            },
            2,
            d.by(5, 3, 1, 1),
            () => d.use('ceramic', [0.5, 0.9, 0.56], 0.1, 0.4),
            () => d.use('ceramic', [0.36, 0.7, 0.44], 0.1, 0.6),
          );
        }
      }
      // Platform and bridge to the first roof
      const n = d.by(16, 8, 4, 3);
      const deckTop = (from: number, to: number, half: (t: number) => number, y: number): void =>
        ribbon(
          d,
          Array.from({ length: n + 1 }, (_, i) =>
            onBridge(climb, from + ((to - from) * i) / n, 0, y),
          ),
          half,
        );
      const half = (t: number): number => HALF + 0.3 * Math.max(0, 1 - (t * length) / 4) ** 2;
      boards(d, 0.2);
      deckTop(1.7, length, half, deck);
      wood(d);
      for (const side of [-1, 1]) {
        d.tube(
          Array.from({ length: n + 1 }, (_, i) =>
            onBridge(climb, 1.7 + ((length - 1.7) * i) / n, side * half(i / n), deck - 0.1),
          ),
          0.12,
          d.by(6, 4, 3, 3),
        );
        if (d.lod > 1) continue;
        d.use('ceramic', [0.6, 0.92, 0.68], 0.08, 0.3);
        d.tube(
          Array.from({ length: n + 1 }, (_, i) =>
            onBridge(
              climb,
              3.6 + ((length - INSIDE - 3.7) * i) / n,
              side * (half(i / n) + 0.02),
              deck + 1,
            ),
          ),
          0.045,
          d.by(5, 3, 3, 3),
        );
      }
      // The belly of the bridge is one long leaf.
      d.use('ceramic', [0.44, 0.78, 0.52], 0.1, 0.5);
      d.grid(d.by(6, 2, 1, 1), n, false, (i, j, p) => {
        const s = 1 - (i / d.by(6, 2, 1, 1)) * 2;
        const t = j / n;
        const point = onBridge(
          climb,
          1.7 + (length - INSIDE - 1.6) * t,
          s * half(t),
          deck - 0.1 - (1 - s * s) * (0.5 + 1.5 * (1 - t) ** 2),
        );
        p.set(point);
        p[3] = s;
        p[4] = t * length;
      });
      if (d.lod < 2) {
        for (let i = 1; i < d.by(12, 5, 1, 1); i++) {
          const along = 3.6 + (length - INSIDE - 3.8) * (i / d.by(12, 5, 1, 1));
          for (const side of [-1.22, 1.22]) {
            wood(d);
            d.tube(
              [
                onBridge(climb, along, side, deck - 0.1),
                onBridge(climb, along, side * 1.06, deck + 1),
              ],
              0.028,
              4,
            );
            if (i % 2)
              grow(
                d,
                rng,
                'trailing',
                ...onBridge(climb, along, side * 1.05, deck - 0.05),
                0.75,
                1.1,
              );
          }
        }
      }
      // Tendrils hold the bridge.
      if (d.lod < 2) {
        d.use('ceramic', [0.6, 0.92, 0.68], 0.08, 0.3);
        const free = length - INSIDE;
        for (const t of [0.42, 0.66, 0.9])
          for (const side of [-1.18, 1.18])
            d.tube(
              curve(
                [
                  onBridge(climb, 0, side * 0.4, Math.min(tall - 0.8, deck + 3 + free * 0.22 * t)),
                  onBridge(climb, free * t * 0.5, side * 1.04, deck + 1.6 + free * 0.07),
                  onBridge(climb, free * t, side, deck + 0.95),
                ],
                d.by(8, 3, 1, 1),
              ),
              0.045,
              d.by(4, 3, 3, 3),
            );
      }
      // Blossom above the platform
      for (const [ring, [count, far, high, tint]] of (
        [
          [9, 5.6, 2.6, [1, 0.62, 0.66]],
          [7, 3.6, 4.1, [1, 0.78, 0.7]],
          [5, 1.8, 4.6, [1, 0.9, 0.78]],
        ] as const
      ).entries()) {
        for (let k = 0; k < d.by(count, count, 4, 3); k++) {
          drawPetal(
            d,
            {
              ...root,
              angle: ((k + ring * 0.4) / d.by(count, count, 4, 3)) * TAU,
              spine: (t) => [
                0.6 + far * t,
                tall - 0.4 + high * (0.75 * t + 0.25 * t * t) - 1.5 * t ** 6,
              ],
              width: far * 0.62 + 0.8,
              cup: 0.14,
            },
            d.by(4, 2, 1, 1),
            d.by(7, 3, 1, 1),
            () => d.use('ceramic', tint, 0.05, 0.3),
            () => d.use('ceramic', [tint[0], tint[1] * 0.8, tint[2] * 0.82], 0.05, 0.3),
            ring === 0 ? () => warmLine(d) : undefined,
          );
        }
      }
      glow(d);
      ball(d, stairs.x, tall + 1.2, stairs.z, 0.7, d.by(14, 8, 4, 4));
      if (d.lod === 0) {
        coolLine(d);
        d.tube(hoop(stairs.x, LIFT + 0.03, stairs.z, 4.4, 40), 0.03, 4);
        // Shoots run up the great stem.
        const count = Math.floor((tall - 3) / 1.7);
        for (let k = 0; k < count; k++) {
          const a = k * 1.9;
          grow(
            d,
            rng,
            'bougainvillea',
            stairs.x + Math.cos(a) * 1.05,
            LIFT + k * 1.7,
            stairs.z + Math.sin(a) * 1.05,
            0.36,
            2,
            a,
          );
        }
      }
      pavilion(stage.spot(house.x, house.z, house.angle), rng, 0.35, HOUSE);
      for (const [r0, r1, from, to, tree] of BEDS) bed(stage, r0, r1, from, to, tree, 0.62);
    },
    shape(b) {
      spiralShape(b, stairs);
      b.add(stairs.x, stairs.z, 0.95, 0.95, 0, deck + 4);
      const at = (along: number, side: number): readonly [number, number] => {
        const [x, , z] = onBridge(climb, along, side, 0);
        return [x, z];
      };
      const middle = (1.7 + length) / 2;
      b.add(...at(middle, 0), (length - 1.7) / 2, HALF, deck - 0.25, deck, true, angle);
      for (const side of [-HALF, HALF])
        b.add(
          ...at((length - INSIDE + 3.6) / 2, side),
          (length - INSIDE - 3.8) / 2,
          0.05,
          deck,
          deck + 1,
          false,
          angle,
        );
      for (const { x, z, angle: turn, size } of gates)
        for (const sign of [-1, 1])
          b.add(
            x - Math.sin(turn) * sign * size * 0.66,
            z + Math.cos(turn) * sign * size * 0.66,
            0.16,
            0.16,
            0,
            2.4,
          );
      for (let k = 0; k < 3; k++)
        b.add(
          house.x,
          house.z,
          (HOUSE - 0.75) * 0.93,
          (HOUSE - 0.75) * 0.52,
          0,
          LIFT + 3,
          false,
          house.angle + (k * Math.PI) / 3,
        );
      for (const [r0, r1, from, to] of BEDS) bedShape(b, r0, r1, from, to);
    },
  };
};

const BEDS = [
  [14.8, 17.4, 1.55, 2.15, 'cherry'],
  [14.8, 17.4, 2.45, 3.0, 'jacaranda'],
  [14.8, 17.4, 3.3, 3.85, 'cherry'],
  [14.8, 17.4, 0.32, 0.92, 'cherry'],
  [14.8, 17.4, -0.32, 0.02, 'citrus'],
] as const;
