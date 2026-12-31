import { orb, rod, slab } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { cloth, matt, shade, turned } from './home-things.ts';
import { AMBER, canvas, CANVAS, FLAME, NAVY, SEA, spun } from './sails-things.ts';
import { flap } from './study-animals.ts';
import { cut, posed, UP } from './workshop-things.ts';

/** Models of windmills, each of them as serious as a large one. */

const WHITE: Vec3 = [0.94, 0.94, 0.9];

/** Flat blade of wood that points away from its hub. */
function vane(
  d: Draft,
  x: number,
  y: number,
  z: number,
  a: number,
  shape: readonly Vec2[],
  tint: Vec3,
): void {
  matt(d, tint);
  cut(d, spun(x, y, z, a), shape, 0.006, { back: true });
}

const three = (d: Draft, x: number, y: number, long: number, tip: Vec3, turn = 0.3): void => {
  for (let k = 0; k < 3; k++) {
    const a = turn + (k / 3) * TAU;
    vane(
      d,
      x,
      y,
      0,
      a,
      [
        [-0.01, 0.02],
        [0.014, 0.02],
        [0.03, long * 0.24],
        [0.012, long * 0.8],
        [-0.006, long * 0.8],
        [-0.014, long * 0.24],
      ],
      WHITE,
    );
    vane(
      d,
      x,
      y,
      0,
      a,
      [
        [-0.006, long * 0.8],
        [0.012, long * 0.8],
        [0.004, long],
        [-0.004, long],
      ],
      tip,
    );
  }
  matt(d, tip);
  orb(d, x + 0.008, y, 0, 0.024, { sides: 8, rows: 5 });
};

/** Every model stands at y = 0 and looks along x. They are up to 0.8 high. */
const MILLS: readonly ((d: Draft) => void)[] = [
  // A tall one with three blades
  (d) => {
    matt(d, WHITE);
    turned(
      d,
      0,
      0,
      0,
      [
        [0.045, 0],
        [0.034, 0.03],
        [0.014, 0.52],
      ],
      9,
    );
    rod(d, [-0.05, 0.53, 0], [0.05, 0.53, 0], 0.02, 8);
    three(d, 0.052, 0.53, 0.29, FLAME);
  },
  // An old one that grinds flour
  (d) => {
    d.use('brick', [1.1, 0.9, 0.8], 0.1, 0.2);
    turned(
      d,
      0,
      0,
      0,
      [
        [0.12, 0],
        [0.1, 0.14],
      ],
      8,
    );
    wood(d, 0.3);
    turned(
      d,
      0,
      0,
      0,
      [
        [0.14, 0.14],
        [0.14, 0.155],
        [0.092, 0.156],
        [0.066, 0.4],
      ],
      8,
    );
    matt(d, SEA);
    turned(
      d,
      0,
      0,
      0,
      [
        [0.075, 0.395],
        [0.07, 0.44],
        [0.04, 0.485],
        [0, 0.5],
      ],
      10,
    );
    for (let k = 0; k < 4; k++) {
      const a = 0.42 + (k / 4) * TAU;
      vane(
        d,
        0.095,
        0.42,
        0,
        a,
        [
          [-0.006, 0.02],
          [0.006, 0.02],
          [0.006, 0.33],
          [-0.006, 0.33],
        ],
        [0.5, 0.33, 0.2],
      );
      vane(
        d,
        0.092,
        0.42,
        0,
        a,
        [
          [0.006, 0.075],
          [0.062, 0.075],
          [0.062, 0.325],
          [0.006, 0.325],
        ],
        k % 2 ? FLAME : CANVAS,
      );
      matt(d, [0.5, 0.33, 0.2]);
      for (let j = 0; j < 5; j++) {
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const h = 0.08 + j * 0.06;
        d.tube(
          [
            [0.1, 0.42 + c * h, s * h],
            [0.1, 0.42 + c * h + s * 0.064, s * h - c * 0.064],
          ],
          0.0035,
          3,
        );
      }
    }
    brass(d);
    orb(d, 0.105, 0.42, 0, 0.018, { sides: 7, rows: 4 });
  },
  // The turbine of the wind park with its three rings of sails, each with a gate
  (d) => {
    matt(d, WHITE);
    turned(
      d,
      0,
      0,
      0,
      [
        [0.05, 0],
        [0.028, 0.05],
        [0.014, 0.62],
      ],
      9,
    );
    for (const [r, y, count, tint, gate] of [
      [0.27, 0.13, 13, FLAME, 1],
      [0.215, 0.25, 11, AMBER, 4],
      [0.16, 0.37, 9, SEA, 7],
    ] as const) {
      brass(d);
      const ring = Array.from({ length: 25 }, (_, k): Vec3 => [
        Math.cos((k / 24) * TAU) * r,
        y - 0.01,
        Math.sin((k / 24) * TAU) * r,
      ]);
      d.tube(ring, 0.004, 4);
      for (let k = 0; k < 3; k++) {
        const a = 0.5 + (k / 3) * TAU;
        d.tube(
          [
            [0, y - 0.01, 0],
            [Math.cos(a) * r, y - 0.01, Math.sin(a) * r],
          ],
          0.004,
          3,
        );
      }
      for (let k = 0; k < count; k++) {
        if (k === gate) continue;
        const a = (k / count) * TAU;
        const next = a + (TAU / count) * 0.9;
        const at = (t: number, q: number): Vec3 => [Math.cos(t) * r * q, 0, Math.sin(t) * r * q];
        const [p, q, s] = [at(a, 1), at(next, 1.02), at(a + 0.1, 0.97)];
        cloth(d, tint);
        flap(d, [p[0], y, p[2]], [q[0], y, q[2]], [s[0], y + 0.1, s[2]]);
      }
    }
    rod(d, [-0.045, 0.63, 0], [0.045, 0.63, 0], 0.018, 8);
    three(d, 0.047, 0.63, 0.22, FLAME, 0.9);
  },
  // Cups that count the wind
  (d) => {
    brass(d);
    turned(
      d,
      0,
      0,
      0,
      [
        [0.06, 0],
        [0.055, 0.015],
        [0.009, 0.03],
        [0.007, 0.36],
      ],
      9,
    );
    for (let k = 0; k < 4; k++) {
      const a = 0.4 + (k / 4) * TAU;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      brass(d);
      d.tube(
        [
          [0, 0.355, 0],
          [c * 0.14, 0.355, s * 0.14],
        ],
        0.005,
        4,
      );
      posed(d, [c * 0.15, 0.355, s * 0.15], [c, 0, s], [-s, 0, c], (own) => {
        for (const way of [1, -1]) {
          matt(own, way > 0 ? [FLAME, AMBER, SEA, NAVY][k]! : shade(CANVAS, 0.7));
          const n = 10;
          own.grid(n, 3, true, (i, j, p) => {
            const t = (((way > 0 ? -i : i) % n) / n) * TAU;
            const b = (j / 3) * (Math.PI / 2);
            p.set([
              Math.cos(t) * 0.05 * Math.cos(b),
              Math.sin(b) * 0.05,
              Math.sin(t) * 0.05 * Math.cos(b),
              0.5,
              1.5,
            ]);
          });
        }
      });
    }
  },
  // Eight jibs on a round tower, as on islands in the south
  (d) => {
    matt(d, WHITE);
    turned(
      d,
      0,
      0,
      0,
      [
        [0.115, 0],
        [0.105, 0.3],
      ],
      12,
    );
    d.use('plaster', [0.62, 0.46, 0.24], 0.3, 0.4);
    turned(
      d,
      0,
      0,
      0,
      [
        [0.128, 0.29],
        [0.06, 0.4],
        [0, 0.45],
      ],
      12,
    );
    matt(d, [0.12, 0.3, 0.5]);
    slab(d, 0.108, 0, 0, 0.006, 0.12, 0.028, 0, { bevel: 0 });
    slab(d, 0.104, 0.2, 0, 0.006, 0.235, 0.016, 0, { bevel: 0 });
    wood(d, 0.4);
    rod(d, [0.02, 0.33, 0], [0.18, 0.33, 0], 0.009, 6);
    const at = (a: number, r: number, x = 0.15): Vec3 => [
      x,
      0.33 + Math.cos(a) * r,
      Math.sin(a) * r,
    ];
    for (let k = 0; k < 8; k++) {
      const a = 0.2 + (k / 8) * TAU;
      wood(d, 0.4);
      d.tube([at(a, 0.01), at(a, 0.29)], 0.004, 4);
      cloth(d, k % 4 === 1 ? AMBER : CANVAS);
      flap(d, at(a, 0.05), at(a, 0.28), at(a + 0.5, 0.2, 0.175));
    }
  },
  // A pump mill with a tail
  (d) => {
    matt(d, [0.5, 0.54, 0.55]);
    const foot = (k: number, y: number): Vec3 => {
      const a = (k + 0.5) * (TAU / 4);
      const r = 0.12 - 0.105 * (y / 0.52);
      return [Math.cos(a) * r, y, Math.sin(a) * r];
    };
    for (let k = 0; k < 4; k++) {
      d.tube([foot(k, 0), foot(k, 0.52)], 0.005, 4);
      for (const y of [0.02, 0.2, 0.36]) {
        d.tube([foot(k, y), foot(k + 1, y)], 0.0035, 3);
        d.tube([foot(k, y), foot(k + 1, y + 0.15)], 0.0035, 3);
      }
    }
    rod(d, [-0.19, 0.53, 0], [0.06, 0.53, 0], 0.007, 6);
    matt(d, FLAME);
    cut(
      d,
      { o: [-0.17, 0.53, -0.003], right: [1, 0, 0], up: UP },
      [
        [-0.13, -0.075],
        [0.02, -0.02],
        [0.02, 0.02],
        [-0.13, 0.075],
        [-0.09, 0],
      ],
      0.006,
      { back: true },
    );
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * TAU;
      const at = (t: number, r: number, x: number): Vec3 => [
        x,
        0.53 + Math.cos(t) * r,
        Math.sin(t) * r,
      ];
      matt(d, k % 7 === 0 ? FLAME : [0.8, 0.82, 0.82]);
      flap(d, at(a, 0.045, 0.06), at(a - 0.14, 0.18, 0.05), at(a + 0.2, 0.18, 0.075));
    }
  },
  // One that turns around its mast
  (d) => {
    wood(d, 0.4);
    turned(
      d,
      0,
      0,
      0,
      [
        [0.1, 0],
        [0.1, 0.025],
        [0.03, 0.035],
        [0.012, 0.06],
        [0.008, 0.62],
      ],
      10,
    );
    for (let k = 0; k < 3; k++) {
      const from = (k / 3) * TAU;
      canvas(
        d,
        2,
        10,
        (u, v) => {
          const a = from + v * 2 + (u - 0.5) * 0.9;
          const r = 0.15 * Math.sin((0.12 + 0.76 * v) * Math.PI) ** 0.5;
          return [Math.cos(a) * r, 0.1 + v * 0.48, Math.sin(a) * r];
        },
        (_, v) => (v > 0.85 ? AMBER : [0.2, 0.56, 0.62]),
      );
    }
  },
  // Paper on a stick
  (d) => {
    matt(d, FLAME);
    turned(
      d,
      0,
      0,
      0,
      [
        [0.055, 0],
        [0.07, 0.11],
        [0.06, 0.11],
        [0.05, 0.09],
        [0, 0.09],
      ],
      10,
    );
    wood(d, 0.3);
    rod(d, [0, 0.05, 0], [0.01, 0.46, 0], 0.007, 5);
    const at = (a: number, r: number, x: number): Vec3 => [
      x,
      0.46 + Math.cos(a) * r,
      Math.sin(a) * r,
    ];
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU;
      matt(d, [FLAME, AMBER, SEA, CANVAS, [0.2, 0.44, 0.66] as Vec3, AMBER][k]!);
      flap(d, at(a, 0.01, 0.03), at(a, 0.17, 0.025), at(a + 0.62, 0.15, 0.03));
      flap(d, at(a, 0.01, 0.034), at(a + 0.62, 0.15, 0.03), at(a + 0.5, 0.05, 0.06));
    }
    brass(d);
    orb(d, 0.055, 0.46, 0, 0.014, { sides: 7, rows: 4 });
  },
];

/** Shelf with the models. If a small one sings, the large one will hum. */
export function millShelf(x: number, z: number, y: number, half: number): Piece {
  return {
    x,
    z,
    large: true,
    solid: { hx: 0.02, hz: half, top: y + 0.75, bottom: y - 0.2 },
    more: [{ x: 0.19, z: 0, hx: 0.17, hz: half, top: y + 0.75, bottom: y - 0.05 }],
    draw(d, rng) {
      wood(d, 0.3);
      slab(d, 0.19, y - 0.035, 0, 0.18, y, half, 0, { bevel: 0.006 });
      const holds = Math.round(half * 1.1);
      for (let k = 0; k <= holds; k++) {
        const b = -half + 0.15 + (k / holds) * (half * 2 - 0.3);
        wood(d, 0.6);
        cut(
          d,
          { o: [0.01, y - 0.035, b - 0.012], right: [1, 0, 0], up: UP },
          [
            [0, -0.24],
            [0.05, -0.2],
            [0.27, -0.03],
            [0.27, 0],
            [0, 0],
          ],
          0.024,
          { back: true },
        );
      }
      MILLS.forEach((draw, k) => {
        const b = half - ((k + 0.5) / MILLS.length) * half * 2;
        const own = d.at(0.2, y, b, rng.range(-0.25, 0.25));
        wood(own, k * 0.23);
        slab(own, 0, 0, 0, 0.13, 0.02, 0.13, 0, { bevel: 0.004 });
        posed(own, [0, 0.02, 0], [1, 0, 0], UP, draw, 1.18);
        matt(d, CANVAS);
        d.quad(
          [0.3705, y - 0.03, b + 0.05],
          [0.3705, y - 0.03, b - 0.05],
          [0.3705, y - 0.006, b - 0.05],
          [0.3705, y - 0.006, b + 0.05],
        );
      });
    },
  };
}
