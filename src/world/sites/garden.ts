import type { Random } from '../random.ts';
import type { Vec3 } from '../surface.ts';
import type { Draft } from '../towers/draft.ts';
import { pavilion } from '../street/centre.ts';
import { bolt, fine, plank } from '../street/craft.ts';
import { grow } from '../street/green.ts';
import { skin } from '../street/membrane.ts';
import { boards, brass, coolLine, glow, soil, wood } from '../street/kinds.ts';
import { ball, curve, disc, hoop, lathe, pole, TAU } from '../street/shapes.ts';
import {
  bed,
  bedShape,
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
import { roundBench } from './details.ts';
import { leafGate, pottingBench, wheelbarrow } from './gardeners.ts';
import {
  blossomPetal,
  calyx,
  coilAround,
  postLamp,
  roots,
  shoots,
  stairLeaf,
} from './greatvine.ts';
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

/** Round bed at the foot of the vine: a curb with glazed stones, soil, roots and ferns. */
function plantingRing(d: Draft, rng: Random, x: number, z: number): void {
  if (d.lod > 1) return;
  const n = d.by(28, 14, 4, 4);
  lay(d, PALE, 0.4);
  const cut = [
    [1.36, LIFT - 0.02],
    [1.36, LIFT + 0.25],
    [1.4, LIFT + 0.265],
    [1.4, LIFT + 0.325],
    [1.385, LIFT + 0.34],
    [1.21, LIFT + 0.34],
    [1.2, LIFT + 0.2],
  ] as const;
  lathe(d, x, z, d.lod ? [cut[0], cut[4], cut[6]] : cut, n, { sharp: true });
  soil(d);
  disc(d, x, LIFT + 0.24, z, 1.21, d.by(24, 10, 4, 4));
  if (d.lod > 0) return;
  fine(d, () => {
    lay(d, SEA, 0.3);
    lathe(
      d,
      x,
      z,
      [
        [1.364, LIFT + 0.08],
        [1.364, LIFT + 0.2],
      ],
      n,
    );
    brass(d);
    for (const y of [0.068, 0.2])
      lathe(
        d,
        x,
        z,
        [
          [1.366, LIFT + y],
          [1.366, LIFT + y + 0.013],
        ],
        n,
      );
  });
  roots(d, x, z, LIFT + 0.22, 1.2);
  for (let k = 0; k < 6; k++) {
    const a = ((k + 0.4) / 6) * TAU;
    grow(d, rng, 'fern', x + Math.cos(a) * 1.08, LIFT + 0.22, z + Math.sin(a) * 1.08, 0.3);
  }
}

/** Edges of brass on the steps, feet and heads of the posts, vines between them, and lamps. */
function stairParts(d: Draft, stairs: Spiral): void {
  const at = (k: number, r: number, y: number): Vec3 => {
    const a = stairs.from + stairs.step * k;
    return [stairs.x + Math.cos(a) * r, stairs.y + k * stairs.rise + y, stairs.z + Math.sin(a) * r];
  };
  const rail = stairs.outer - 0.06;
  fine(d, () => {
    for (let k = 0; k < stairs.count; k++) {
      // The step starts at angle k, and its top lies one rise higher.
      const [a, b] = [at(k, stairs.inner + 0.08, 0), at(k, stairs.outer - 0.12, 0)];
      const y = stairs.y + (k + 1) * stairs.rise + 0.004;
      const c = at(k + 0.12, stairs.inner + 0.08, 0);
      const e = at(k + 0.09, stairs.outer - 0.12, 0);
      const s = Math.sign(stairs.step);
      // The strip lies on the tread and folds down over its front.
      const top: [Vec3, Vec3, Vec3, Vec3] = [
        [a[0], y, a[2]],
        [c[0], y, c[2]],
        [e[0], y, e[2]],
        [b[0], y, b[2]],
      ];
      const [p, q] = [top[0], top[3]];
      const front = at(k - 0.012, stairs.inner + 0.08, 0);
      const last = at(k - 0.008, stairs.outer - 0.12, 0);
      const fold: [Vec3, Vec3, Vec3, Vec3] = [
        [front[0], y - 0.035, front[2]],
        p,
        q,
        [last[0], y - 0.035, last[2]],
      ];
      brass(d);
      for (const [f, g, h, m] of [top, fold])
        if (s > 0) d.quad(f, g, h, m);
        else d.quad(f, m, h, g);
    }
    for (let k = 1; k <= stairs.count; k += 2) {
      const [x, y, z] = at(k, rail, 0);
      brass(d);
      lathe(
        d,
        x,
        z,
        [
          [0.05, y - 0.03],
          [0.048, y + 0.03],
          [0.018, y + 0.12],
        ],
        6,
        { plain: true },
      );
    }
    // Two thin shoots run between the posts and sway a little.
    skin(d, [0.5, 0.8, 0.3]);
    for (const [y, phase] of [
      [0.36, 0],
      [0.7, 1.4],
    ] as const)
      d.tube(
        Array.from({ length: Math.ceil(stairs.count * 1.2) }, (_, i) =>
          at(1 + i / 1.2, rail, y + 0.035 * Math.sin(i * 1.3 + phase)),
        ),
        0.013,
        3,
      );
  });
  for (let k = 1; k <= stairs.count; k += 6) postLamp(d, at(k, rail, 1.13), 0.06);
}

/** Curbs, bolts, feet and lamps of the bridge, and shoots that run along its hand rails. */
function bridgeParts(d: Draft, climb: Climb): void {
  const { deck, length } = climb;
  const free = length - INSIDE;
  const posts = 12;
  for (const side of [-1, 1]) {
    // Strong posts end the rails on both sides.
    for (const along of [3.6, free - 0.1]) {
      const [x, , z] = onBridge(climb, along, side * 1.235, 0);
      brass(d);
      lathe(
        d,
        x,
        z,
        [
          [0.1, deck - 0.12],
          [0.1, deck + 0.03],
          [0.066, deck + 0.07],
          [0.05, deck + 0.5],
          [0.06, deck + 0.92],
          [0.088, deck + 0.98],
          [0.088, deck + 1.05],
          [0.03, deck + 1.09],
          [0, deck + 1.09],
        ],
        9,
        { plain: true },
      );
      postLamp(d, [x, deck + 1.17, z], 0.085);
    }
    fine(d, () => {
      for (let k = 0; k < 6; k++) {
        const [a, b] = [
          4.2 + ((length - 4.3) * k) / 6,
          4.2 + ((length - 4.3) * (k + 1)) / 6 - 0.02,
        ];
        wood(d, (k * 0.37 + side * 0.2 + 1) % 1);
        plank(
          d,
          onBridge(climb, a, side * 1.12, deck + 0.03),
          onBridge(climb, b, side * 1.12, deck + 0.03),
          0.1,
          0.06,
          [0, 1, 0],
          { bevel: 0, shift: k },
        );
        brass(d);
        for (const u of [a + 0.15, b - 0.15])
          bolt(d, onBridge(climb, u, side * 1.12, deck + 0.06), [0, 1, 0], 0.018);
      }
      for (let i = 1; i < posts; i++) {
        const along = 3.6 + (free - 3.8) * (i / posts);
        const [x, , z] = onBridge(climb, along, side * 1.22, 0);
        brass(d);
        lathe(
          d,
          x,
          z,
          [
            [0.066, deck - 0.1],
            [0.064, deck + 0.03],
            [0.03, deck + 0.14],
          ],
          6,
          { plain: true },
        );
      }
      skin(d, [0.5, 0.8, 0.3]);
      for (const [y, phase] of [
        [0.34, 0],
        [0.66, 2],
      ] as const)
        d.tube(
          Array.from({ length: 25 }, (_, i) => {
            const t = i / 24;
            const sway = 0.03 * Math.sin(i * 0.8 + phase);
            return onBridge(
              climb,
              3.6 + (free - 3.7) * t,
              side * (1.23 + 0.01 * Math.sin(i * 1.3)),
              deck + y - 0.05 * Math.abs(Math.sin(t * posts * Math.PI)) + sway,
            );
          }),
          0.014,
          3,
        );
    });
    for (const i of [3, 6, 9])
      postLamp(
        d,
        onBridge(climb, 3.6 + (free - 3.8) * (i / posts), side * 1.245, deck + 1.12),
        0.062,
      );
  }
  fine(d, () => {
    // Strips where two lengths of planks meet
    for (let u = 4.2; u < length; u += 2.4) {
      brass(d);
      plank(
        d,
        onBridge(climb, u, -1.06, deck + 0.002),
        onBridge(climb, u, 1.06, deck + 0.002),
        0.055,
        0.008,
        [0, 1, 0],
        { bevel: 0 },
      );
      for (const side of [-0.98, -0.45, 0.45, 0.98])
        bolt(d, onBridge(climb, u, side, deck + 0.006), [0, 1, 0], 0.013);
    }
    // Ribs below the bridge, like those of a leaf
    skin(d, [0.86, 1.1, 0.5]);
    const belly = (t: number, s: number): Vec3 =>
      onBridge(
        climb,
        1.7 + (free - 1.6) * t,
        s * (HALF + 0.3 * Math.max(0, 1 - (t * length) / 4) ** 2),
        deck - 0.11 - (1 - s * s) * (0.5 + 1.5 * (1 - t) ** 2),
      );
    d.tube(
      Array.from({ length: 13 }, (_, i) => belly(i / 12, 0)),
      (t) => 0.09 - 0.05 * t,
      5,
    );
    for (let k = 0; k < 14; k++)
      for (const s of [-1, 1])
        d.tube(
          [0, 0.35, 0.7, 0.98].map((u) => belly(Math.min(1, 0.02 + k * 0.066 + u * 0.05), s * u)),
          (u) => 0.036 - 0.018 * u,
          3,
        );
  });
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
      for (const { x, z, angle: turn, size } of gates) leafGate(d, rng, x, z, turn, size);

      const tall = Math.max(deck + 3.4, 20);
      shoots(d, stairs.x, stairs.z, LIFT, tall);
      plantingRing(d, rng, stairs.x, stairs.z);
      drawSpiral(
        d,
        stairs,
        () => boards(d, 0.3),
        () => skin(d, [0.42, 0.7, 0.28]),
      );
      if (d.lod < 2) {
        // Leaves carry the stairs. The first steps stand on the floor.
        const count = d.by(16, 9, 1, 1);
        for (let k = 0; k < count; k++)
          stairLeaf(d, stairs, 3.7 + ((k + 0.3) / count) * (stairs.count - 3.7), (k * 0.618) % 1);
      }
      if (d.lod === 0) stairParts(d, stairs);
      // Platform and bridge to the first roof
      const n = d.by(12, 8, 4, 3);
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
        skin(d, [0.42, 0.7, 0.28]);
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
      skin(d, [0.4, 0.72, 0.26]);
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
        p[3] = 0.55 + s * 0.03;
        p[4] = 1.5 + t * 0.05;
      });
      if (d.lod < 2) {
        // Its thick end below the platform is closed.
        const across = d.by(6, 2, 1, 1);
        d.grid(across, 1, false, (i, j, p) => {
          const s = (i / across) * 2 - 1;
          p.set(onBridge(climb, 1.7, s * half(0), deck - (j ? 0 : 0.1 + (1 - s * s) * 2)));
          p[3] = 0.55;
          p[4] = 1.5;
        });
        // Where the bridge lies on the roof, only planks remain.
        d.grid(1, 1, false, (i, j, p) => {
          p.set(onBridge(climb, length - (j ? 0 : INSIDE + 0.1), (1 - i * 2) * HALF, deck - 0.05));
          p[3] = 0.55;
          p[4] = 1.5;
        });
      }
      const free = length - INSIDE;
      if (d.lod < 2) {
        const posts = d.by(12, 5, 1, 1);
        for (let i = 1; i < posts; i++) {
          const along = 3.6 + (free - 3.8) * (i / posts);
          for (const side of [-1.22, 1.22]) {
            wood(d, (i * 0.29) % 1);
            pole(
              d,
              [
                onBridge(climb, along, side, deck - 0.1),
                onBridge(climb, along, side * 1.02, deck + 1),
              ],
              (t) => 0.036 - 0.01 * t,
              d.by(6, 4, 3, 3),
              [Math.cos(angle), 0, Math.sin(angle)],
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
      if (d.lod === 0) bridgeParts(d, climb);
      // Tendrils hold the bridge.
      if (d.lod < 2) {
        for (const t of [0.42, 0.66, 0.9])
          for (const side of [-1.18, 1.18]) {
            const end = onBridge(climb, free * t, side * 1.04, deck + 1);
            skin(d, [0.42, 0.7, 0.28]);
            d.tube(
              curve(
                [
                  onBridge(climb, 0, side * 0.4, Math.min(tall - 1.4, deck + 3 + free * 0.22 * t)),
                  onBridge(climb, free * t * 0.5, side * 1.04, deck + 1.6 + free * 0.07),
                  end,
                ],
                d.by(8, 3, 1, 1),
              ),
              (u) => 0.066 - 0.034 * u,
              d.by(5, 3, 3, 3),
            );
            if (d.lod === 0)
              coilAround(d, end, [Math.cos(angle), 0, Math.sin(angle)], 0.068, 2.5, 0.06, 0.024);
          }
      }
      // Blossom above the platform
      calyx(d, stairs.x, tall, stairs.z);
      for (const [ring, [count, far, high]] of (
        [
          [9, 5.6, 2.6],
          [7, 3.6, 4.1],
          [5, 1.8, 4.6],
        ] as const
      ).entries()) {
        const petals = d.by(count, count, 4, 3);
        for (let k = 0; k < petals; k++) {
          blossomPetal(
            d,
            {
              ...root,
              angle: ((k + ring * 0.4) / petals) * TAU,
              spine: (t) => [
                0.6 + far * t,
                tall - 0.4 + high * (0.75 * t + 0.25 * t * t) - 1.5 * t ** 6,
              ],
              width: far * 0.62 + 0.8,
              cup: 0.14,
            },
            ring,
          );
        }
      }
      glow(d);
      ball(d, stairs.x, tall + 1.2, stairs.z, 0.7, d.by(8, 8, 4, 4));
      if (d.lod === 0) {
        coolLine(d);
        d.tube(hoop(stairs.x, LIFT + 0.02, stairs.z, 4.4, 36), 0.03, 3);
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
      pavilion(stage.spot(house.x, house.z, house.angle), rng, 0.35, HOUSE, { furnished: false });
      for (const [r0, r1, from, to, tree] of BEDS) bed(stage, r0, r1, from, to, tree, 0.62);
      for (const [k, a] of BENCHES.entries()) roundBench(d, SEAT, a, 1.7, LIFT, 1, 0.1 + k * 0.27);
      pottingBench(stage.spot(...WORK), rng);
      wheelbarrow(stage.spot(...BARROW), rng);
    },
    shape(b) {
      spiralShape(b, stairs);
      b.add(stairs.x, stairs.z, 0.95, 0.95, 0, deck + 4);
      b.ring(stairs.x, stairs.z, 1.28, 0.1, 0, TAU, 10, 0, LIFT + 0.34, true);
      for (const a of BENCHES)
        b.ring(0, 0, SEAT, 0.3, a - 1.7 / SEAT, a + 1.7 / SEAT, 3, 0, LIFT + 0.44, true);
      b.add(WORK[0], WORK[1], 0.34, 1.02, 0, LIFT + 0.88, false, WORK[2]);
      b.add(BARROW[0], BARROW[1], 0.62, 0.3, 0, LIFT + 0.6, false, BARROW[2]);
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
            x - Math.sin(turn) * sign * (size * 0.66 + 0.1),
            z + Math.cos(turn) * sign * (size * 0.66 + 0.1),
            0.16,
            0.28,
            0,
            2.4,
            false,
            turn,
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

/** Bench in front of a bed, by the angle of its middle, and its distance. */
const BENCHES = [1.85] as const;
const SEAT = 14.35;
/** Work bench and wheelbarrow of the gardeners: place on the plaza and direction. */
const WORK = [-3.4, -14.3, 1.34] as const;
const BARROW = [-0.6, -13.2, 0.5] as const;

const BEDS = [
  [14.8, 17.4, 1.55, 2.15, 'cherry'],
  [14.8, 17.4, 2.45, 3.0, 'jacaranda'],
  [14.8, 17.4, 3.3, 3.85, 'cherry'],
  [14.8, 17.4, 0.32, 0.92, 'cherry'],
  [14.8, 17.4, -0.32, 0.02, 'citrus'],
] as const;
