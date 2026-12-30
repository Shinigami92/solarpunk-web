import { fine, iron, leather, plank, rod, rope, slab, steel } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { lathe } from '../../street/shapes.ts';
import { ACCENTS } from '../../street/small.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece, Room } from '../room.ts';
import { blank, blueprint, bow, ribsInMould, viol, violEdge, violNeck } from './music-strings.ts';
import {
  UP,
  benchAt,
  cut,
  jarAt,
  lying,
  mirrored,
  mug,
  onWall,
  posed,
  round,
  shift,
  strip,
  vice,
  workLamp,
} from './workshop-things.ts';
import { clamp, hang } from './workshop-tools.ts';
import { curls, planeTool } from './workshop-wood.ts';

/** Where instruments are made: the benches, the tools and all stages from the tree to the violin. */

const X: Vec3 = [1, 0, 0];
const flat = { bevel: 0 };
/** Spruce and maple before the varnish. */
export const WHITE: Vec3 = [0.8, 0.55, 0.3];
/** Varnish from the first thin coat to the last one. */
export const VARNISH: readonly Vec3[] = [
  [0.78, 0.47, 0.17],
  [0.72, 0.36, 0.09],
  [0.62, 0.25, 0.055],
  [0.52, 0.17, 0.04],
  [0.42, 0.105, 0.035],
  [0.3, 0.065, 0.03],
];
const [TEAL, CORAL] = ACCENTS as [Vec3, Vec3];

/** Chisel or gouge with a turned handle. It points down from `y`. */
function gouge(d: Draft, x: number, y: number, z: number, wide: number, tone: number): void {
  wood(d, tone);
  d.tube(
    [
      [x, y, z],
      [x, y - 0.05, z],
      [x, y - 0.11, z],
      [x, y - 0.125, z],
    ],
    (t) => 0.0085 + 0.006 * Math.sin(Math.min(1, t * 1.15) * Math.PI) ** 0.6,
    7,
  );
  brass(d);
  rod(d, [x, y - 0.122, z], [x, y - 0.135, z], 0.009, 6);
  steel(d);
  cut(d, onWall(x - 0.002, y - 0.13, z), strip(0, -0.13, 0, wide * 0.5, 0.0045), 0.004);
}

/** Roll of cloth with a set of gouges in its pockets. */
function toolRoll(d: Draft, x: number, y: number, z: number, turn: number, tint: Vec3): void {
  posed(d, [x, y, z], ...lying(turn), (own) => {
    own.use('fabric', tint, 0.1, 0.05);
    cut(own, onWall(0, 0, 0), strip(0, 0, 0.3, 0.21), 0.005);
    cut(own, onWall(0.012, 0, 0), strip(0, 0, 0.13, 0.21), 0.004);
    for (let k = 0; k < 7; k++)
      gouge(own, 0.016, 0.26, -0.17 + k * 0.057, 0.012 + k * 0.003, k / 7);
  });
}

/** Pot of copper in a water bath, with the brush in its glue. */
function gluePot(d: Draft, x: number, y: number, z: number): void {
  iron(d);
  lathe(
    d,
    x,
    z,
    [
      [0.07, y],
      [0.075, y + 0.012],
      [0.06, y + 0.03],
      [0, y + 0.03],
    ],
    14,
  );
  d.use('copper', [1, 0.82, 0.66], 0.1, 0.3);
  lathe(
    d,
    x,
    z,
    [
      [0.056, y + 0.03],
      [0.066, y + 0.05],
      [0.066, y + 0.13],
      [0.07, y + 0.135],
      [0.05, y + 0.135],
      [0.046, y + 0.115],
    ],
    16,
  );
  d.use('ceramic', [0.42, 0.2, 0.05], 0, 0.3);
  lathe(
    d,
    x,
    z,
    [
      [0.047, y + 0.118],
      [0, y + 0.119],
    ],
    12,
    { plain: true },
  );
  wood(d, 0.7);
  rod(d, [x + 0.01, y + 0.1, z], [x - 0.05, y + 0.27, z + 0.03], 0.006, 5);
  d.use('copper', [1, 0.82, 0.66], 0.1, 0.3);
  d.tube(
    [
      [x, y + 0.12, z - 0.068],
      [x, y + 0.115, z - 0.115],
      [x, y + 0.07, z - 0.12],
    ],
    0.007,
    5,
  );
}

/** Workbench along a wall, with everything for a violin that is being made. */
export function luthierBench(x: number, z: number, turn: number, half: number, tint: Vec3): Piece {
  const y = 0.88;
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.36, hz: half, top: y },
    draw(d, rng) {
      benchAt(d, 0.36, half, y, 3);
      vice(d, 0.27, y, -half + 0.28, tint);
      // A neck lies on a cloth, and its body waits beside it.
      d.use('fabric', [0.36, 0.42, 0.4], 0.1, 0.05);
      slab(d, 0.05, y, -half + 0.95, 0.22, y + 0.005, 0.32, 0.06, flat);
      posed(
        d,
        [-0.02, y + 0.034, -half + 0.28],
        ...lying(Math.PI / 2 + 0.1),
        (own) => violNeck(own, 0.1, 0.09, WHITE, true),
        0.356,
      );
      posed(
        d,
        [0.12, y + 0.006, -half + 0.72],
        ...lying(Math.PI / 2 - 0.12),
        (own) => viol(own, { tint: WHITE, strung: false, neck: false, fine: true }),
        0.356,
      );
      planeTool(d, 0.17, y, -half + 1.36, 0.5);
      // The smallest planes are no longer than a thumb.
      for (const [k, s] of [0.55, 0.42, 0.32].entries())
        posed(
          d,
          [0.02 + k * 0.02, y, -half + 1.42 + k * 0.1],
          X,
          UP,
          (own) => planeTool(own, 0, 0, 0, 0.2 - k * 0.3),
          s,
        );
      gluePot(d, -0.12, y, half - 0.75);
      toolRoll(d, -0.02, y, half - 0.28, 0, tint);
      workLamp(d, -0.24, y, -half + 1.2, 0.5, tint);
      curls(d, rng, 9, y, [-0.1, 0.3], [-half + 0.9, half - 0.6]);
      curls(d, rng, 16, 0, [0.35, 0.95], [-half + 0.2, half - 0.3]);
      // Wood for the next ones on the lower shelf
      for (let k = 0; k < 7; k++) {
        d.use('beam', k % 2 ? [1.45, 1.22, 0.92] : [1.15, 0.86, 0.6], 0.12, k * 0.31);
        const long = 0.2 + ((k * 37) % 5) * 0.012;
        slab(
          d,
          0,
          0.226 + (k % 3) * 0.036,
          -half + 0.5 + Math.floor(k / 3) * 0.5,
          0.13,
          0.26 + (k % 3) * 0.036,
          long,
          (k % 2) * 0.05,
          flat,
        );
      }
    },
  };
}

/** Board with tools above a bench, and a shelf with moulds and varnish on it. */
export function luthierWall(x: number, z: number, turn: number, half: number, tint: Vec3): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    draw(d, rng) {
      const [low, high] = [1.08, 1.86];
      wood(d, 0.45);
      slab(d, 0.012, low - 0.03, 0, 0.012, high + 0.03, half + 0.03, 0, flat);
      d.use('plaster', tint, 0.1, 0.4);
      const board = onWall(0.0245, 0, 0);
      cut(d, board, strip(0, low, high, half), 0.002);
      blueprint(d, 0.0265, 1.16, -half + 0.83);
      // Gouges stand in a rail with holes.
      wood(d, 0.2);
      slab(d, 0.055, 1.6, half - 0.52, 0.03, 1.62, 0.44, 0, { bevel: 0.004 });
      for (let k = 0; k < 11; k++)
        gouge(d, 0.058, 1.735, half - 0.92 + k * 0.08, 0.008 + k * 0.0022, k * 0.17);
      const at = (a: number, y: number): ReturnType<typeof onWall> => shift(board, a, y, 0.004);
      // Clamps, from large to small
      for (let k = 0; k < 4; k++)
        hang(
          d,
          at(half - 0.12 - k * 0.135, 1.8),
          clamp(0.5 - k * 0.05, 0.3 - k * 0.035, k % 2 ? CORAL : TEAL),
        );
      // Templates of the plates and of a scroll
      for (const [k, size] of [0.356, 0.3, 0.24].entries())
        posed(
          d,
          [0.028, 1.13, half - 0.24 - k * 0.27],
          X,
          UP,
          (own) =>
            blank(
              own,
              [
                [1.3, 1.02, 0.7],
                [0.75, 0.5, 0.34],
                [1.05, 0.72, 0.46],
              ][k] as unknown as Vec3,
              0.012,
            ),
          size,
        );
      // Callipers, that look like the horns of a cow
      steel(d);
      for (const s of [-1, 1])
        d.tube(
          [
            [0.035, 1.8, -0.02],
            [0.035, 1.74, -0.02 + s * 0.085],
            [0.035, 1.64, -0.02 + s * 0.06],
            [0.035, 1.6, -0.02 + s * 0.006],
          ],
          0.005,
          5,
        );
      brass(d);
      rod(d, [0.026, 1.795, -0.02], [0.044, 1.795, -0.02], 0.013, 8);
      // Bows of horsehair wait for their sticks to dry.
      for (const [k, a] of [0.1, 0.17].entries())
        posed(d, [0.03, 1.1, -a], X, UP, (own) => bow(own, 0.6 - k * 0.04));
      // Shelf with moulds, varnish and brushes
      wood(d, 0.6);
      slab(d, 0.12, 2.06, 0, 0.12, 2.09, half, 0, { bevel: 0.005 });
      brass(d);
      for (const s of [-1, 0, 1])
        d.tube(
          [
            [0.01, 1.95, s * (half - 0.15)],
            [0.12, 1.98, s * (half - 0.15)],
            [0.22, 2.06, s * (half - 0.15)],
          ],
          0.008,
          5,
        );
      VARNISH.forEach((tone, k) =>
        jarAt(d, 0.12, 2.09, half - 0.18 - k * 0.125, tone, 0.044, k % 2 ? 0.13 : 0.16),
      );
      for (const [k, s] of [0.36, 0.42, 0.3].entries())
        posed(
          d,
          [0.1 + k * 0.025, 2.09, -0.12 - k * 0.24],
          [0.985, 0.174, 0],
          [-0.174, 0.985, 0],
          ribsInMould,
          s,
        );
      mug(d, 0.13, 2.09, 0.12, rng.pick(ACCENTS));
      wood(d, 0.3);
      fine(d, () => {
        for (const [a, b] of [
          [0.02, 0.01],
          [-0.02, 0.02],
          [0.005, -0.025],
        ] as const)
          rod(d, [0.13, 2.1, 0.12], [0.13 + a, 2.28, 0.12 + b], 0.005, 5);
      });
    },
  };
}

/** Low table on which a cello gets its front. A ring of clamps holds it until the glue is dry. */
export function celloBench(x: number, z: number, turn: number, tint: Vec3): Piece {
  const [hx, hz, y] = [0.37, 0.92, 0.84];
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx, hz, top: y },
    draw(d, rng) {
      benchAt(d, hx, hz, y);
      d.use('fabric', [0.5, 0.2, 0.16], 0.1, 0.05);
      for (const b of [-0.3, 0.12]) slab(d, 0, y, b, 0.24, y + 0.035, 0.045, 0, { bevel: 0.01 });
      posed(
        d,
        [0, y + 0.036, -0.48],
        ...lying(Math.PI / 2),
        (own) => {
          viol(own, { tint: WHITE, cello: true, strung: false, neck: false, fine: true });
          spools(own);
        },
        0.755,
      );
      gluePot(d, 0.17, y, 0.62);
      planeTool(d, -0.2, y, 0.55, 0.4);
      d.use('ceramic', tint, 0.1, 0.3);
      for (let k = 0; k < 4; k++) {
        // Spare clamps wait in a row.
        lathe(
          d,
          -0.05 + (k % 2) * 0.07,
          0.76 + Math.floor(k / 2) * 0.07,
          [
            [0.02, y],
            [0.02, y + 0.016],
            [0.008, y + 0.017],
            [0.008, y + 0.1],
            [0.02, y + 0.101],
            [0.02, y + 0.117],
            [0, y + 0.118],
          ],
          7,
        );
      }
      curls(d, rng, 5, y, [-0.3, 0.3], [0.4, 0.85]);
      curls(d, rng, 12, 0, [0.4, 0.9], [-0.8, 0.8]);
    },
  };
}

/** Clamps around the edge of a body, as pairs of discs on a screw. */
function spools(d: Draft): void {
  const line = violEdge(8);
  // Points at even distances, since the corners have many
  let walked = 0;
  let next = 0.05;
  for (let k = 1; k < line.length; k++) {
    const [a, b] = [line[k - 1]!, line[k]!];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    walked += l;
    if (walked < next) continue;
    next = walked + 0.088;
    const [y, w] = b;
    if (y > 0.99) continue;
    for (const s of [-1, 1]) {
      const z = s * (w + 0.012);
      brass(d);
      d.tube(
        [
          [-0.04, y, z],
          [0.26, y, z],
        ],
        0.0055,
        4,
      );
      d.use('ceramic', k % 2 ? TEAL : CORAL, 0.1, 0.3);
      for (const x of [-0.022, 0.182]) rod(d, [x, y, z], [x + 0.024, y, z], 0.029, 8);
    }
  }
}

/** Fresh violins hang from a rail below the ceiling, from white to dark. */
export function dryingRail(room: Room, x: number, z: number, half: number, count: number): Piece {
  const y = 2.62;
  return {
    x,
    z,
    large: true,
    draw(d) {
      wood(d, 0.4);
      rod(d, [0, y, -half], [0, y, half], 0.019, 8);
      rope(d);
      for (const s of [-1, 1])
        d.tube(
          [
            [0, y, s * (half - 0.12)],
            [0, room.height, s * (half - 0.12)],
          ],
          0.006,
          4,
        );
      for (let k = 0; k < count; k++) {
        const u = k / (count - 1);
        const b = (half - 0.22) * (1 - 2 * u);
        const tone = Math.round(u * VARNISH.length);
        const tint = tone === 0 ? WHITE : VARNISH[tone - 1]!;
        const size = 0.356;
        const turn = ((k * 7) % 5) * 0.09 - 0.18;
        steel(d);
        d.tube(
          [
            [0, y + 0.02, b],
            [0.012, y - 0.01, b],
            [0, y - 0.075, b],
          ],
          0.003,
          4,
        );
        const [c, s] = [Math.cos(turn), Math.sin(turn)];
        posed(
          d,
          [-0.03 * c, y - 0.075 - 1.6 * size, b - 0.03 * s],
          [c, 0, s],
          UP,
          (own) => viol(own, { tint, strung: false, back: true }),
          size,
        );
      }
    },
  };
}

/** What becomes of a piece of wood, from the tree to the violin. */
export function stages(x: number, z: number, turn: number, half: number, tint: Vec3): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    draw(d) {
      const [low, high] = [1.18, 2.12];
      wood(d, 0.5);
      slab(d, 0.012, low - 0.035, 0, 0.012, high + 0.035, half + 0.035, 0, { bevel: 0.004 });
      const board = onWall(0.0245, 0, 0);
      d.use('plaster', tint, 0.05, 0.4);
      cut(d, board, strip(0, low, high, half), 0.002);
      const steps = 6;
      const size = Math.min(0.44, ((half * 2) / steps) * 1.3);
      const wide = (half * 2) / steps;
      const y = low + 0.17;
      const place = (k: number): Vec3 => [0.03, y, half - wide * (k + 0.5)];
      // Slice of the tree, with its bark and its rings
      const [, , first] = place(0);
      const disc = shift(board, -first, y + size * 0.5, 0.002);
      d.use('beam', [0.5, 0.36, 0.27], 0.2, 0.6);
      cut(d, disc, round(0, 0, size * 0.36, 18, 1.1), 0.04);
      for (let k = 0; k < 6; k++) {
        const tone = k % 2 ? 1.05 : 1.45;
        d.use('beam', [tone, tone * 0.78, tone * 0.54], 0.05, 0.3);
        cut(d, disc, round(0.006 * k, 0, size * (0.335 - k * 0.055), 18, 1.1), 0.041 + k * 0.0012);
      }
      const put = (k: number, draw: (own: Draft) => void): void =>
        posed(d, place(k), X, UP, draw, size);
      put(1, (own) => blank(own, [1.35, 1.08, 0.74], 0.03));
      put(2, ribsInMould);
      put(3, (own) => blank(own, [1.4, 1.1, 0.74], 0.03, true));
      put(4, (own) => viol(own, { tint: VARNISH[0]!, strung: false, fine: true }));
      put(5, (own) => viol(own, { tint: VARNISH[3]!, fine: true }));
      // A brass number below each, and a line that leads on
      brass(d);
      for (let k = 0; k < steps; k++) {
        const own = shift(board, -place(k)[2], low + 0.075, 0.002);
        cut(d, own, round(0, 0, 0.021, 12), 0.003);
        if (k === steps - 1) continue;
        cut(
          d,
          shift(own, wide / 2, 0),
          [
            [-0.05, -0.0025],
            [0.045, -0.0025],
            [0.045, 0.0025],
            [-0.05, 0.0025],
          ],
          0.002,
        );
      }
      d.use('ceramic', [0.05, 0.04, 0.04], 0, 0.3);
      fine(d, () => {
        for (let k = 0; k < steps; k++)
          for (let i = 0; i <= k; i++)
            cut(
              d,
              shift(board, -place(k)[2] + (i - k / 2) * 0.0055, low + 0.075, 0.0052),
              strip(0, -0.008, 0.008, 0.0014),
              0.0006,
            );
      });
    },
  };
}

/** Wood that has to dry for years: blocks with stickers between them, and long boards on top. */
export function tonewood(x: number, z: number, turn: number, half: number): Piece {
  const levels = [0.12, 0.72, 1.32, 1.92];
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.44, hz: half, top: 2.2 },
    draw(d, rng) {
      const deep = 0.42;
      iron(d);
      for (const b of [-half + 0.025, half - 0.025])
        for (const a of [0.03, deep]) slab(d, a, 0, b, 0.018, 2.3, 0.018, 0, flat);
      for (const y of levels) {
        wood(d, y);
        slab(d, deep / 2 + 0.01, y - 0.028, 0, deep / 2 + 0.01, y, half - 0.02, 0, flat);
      }
      const tones: readonly Vec3[] = [
        [1.45, 1.24, 0.94],
        [1.2, 0.9, 0.62],
        [0.85, 0.56, 0.38],
        [1.35, 1.05, 0.72],
      ];
      for (const [row, y] of levels.entries()) {
        const count = Math.floor((half * 2 - 0.1) / 0.3);
        for (let k = 0; k < count; k++) {
          const b = -half + 0.05 + ((k + 0.5) * (half * 2 - 0.1)) / count;
          const tone = tones[(k + row * 2) % 4]!;
          const layers = rng.int(4, 8);
          let h = y;
          for (let i = 0; i < layers; i++) {
            const thick = 0.034;
            d.use(
              'beam',
              tone.map((v) => v * rng.range(0.9, 1.08)) as unknown as Vec3,
              0.1,
              rng.next(),
            );
            slab(
              d,
              0.215 + rng.range(-0.02, 0.02),
              h,
              b,
              0.2,
              h + thick,
              0.11 + rng.range(-0.01, 0.01),
              rng.range(-0.03, 0.03),
              flat,
            );
            h += thick + 0.012;
            if (i === layers - 1) break;
            d.use('beam', [0.8, 0.6, 0.45], 0.1, 0.3);
            for (const a of [0.09, 0.34]) slab(d, a, h - 0.012, b, 0.01, h, 0.1, 0, flat);
          }
        }
      }
      // Wide boards lean at the side of the frame.
      for (let k = 0; k < 3; k++) {
        d.use('beam', tones[(k + 1) % 4]!, 0.12, k * 0.37);
        plank(
          d,
          [0.24 + k * 0.05, 0.01, half + 0.05 + k * 0.035],
          [0.16 + k * 0.05, 1.75 - k * 0.2, half + 0.03 + k * 0.035],
          0.24,
          0.022,
          [0, 0, 1],
          flat,
        );
      }
    },
  };
}

/** Table at the window, where the last coat of varnish is laid on. */
export function varnishTable(x: number, z: number, turn: number, tint: Vec3): Piece {
  const [hx, hz, y] = [0.29, 0.72, 0.76];
  return {
    x,
    z,
    turn,
    solid: { hx, hz, top: y },
    draw(d) {
      wood(d, 0.75);
      slab(d, 0, y - 0.035, 0, hx, y, hz, 0, { bevel: 0.01 });
      for (const a of [-1, 1])
        for (const b of [-1, 1])
          d.tube(
            [
              [a * (hx - 0.05), y - 0.03, b * (hz - 0.08)],
              [a * (hx - 0.02), 0, b * (hz - 0.03)],
            ],
            (t) => 0.021 - 0.007 * t,
            7,
          );
      d.use('fabric', [0.72, 0.62, 0.42], 0.1, 0.05);
      slab(d, 0.01, y, 0.08, 0.2, y + 0.004, 0.4, 0.04, flat);
      posed(
        d,
        [0.02, y + 0.006, -0.24],
        ...lying(Math.PI / 2 + 0.06),
        (own) => viol(own, { tint: VARNISH[2]!, strung: false, fine: true }),
        0.356,
      );
      for (const [k, tone] of [VARNISH[1]!, VARNISH[3]!, VARNISH[5]!].entries())
        jarAt(d, -0.14 + (k % 2) * 0.1, y, -0.42 - k * 0.09, tone, 0.036, 0.09);
      mug(d, 0.17, y, 0.52, tint);
      wood(d, 0.3);
      rod(d, [0.12, y + 0.008, -0.55], [0.2, y + 0.008, -0.38], 0.005, 5);
      leather(d);
      slab(d, -0.12, y, 0.56, 0.07, y + 0.03, 0.05, 0.4, { bevel: 0.008 });
    },
  };
}

/** Outline of an arch with a flat foot. */
export const archway = (half: number, low: number, spring: number, top: number): Vec2[] =>
  mirrored([
    [half, low],
    ...Array.from({ length: 13 }, (_, k): Vec2 => {
      const a = (k / 12) * (Math.PI / 2);
      return [Math.cos(a) * half, spring + Math.sin(a) * (top - spring)];
    }).map(([a, b], k): Vec2 => (k === 12 ? [0, b] : [a, b])),
  ]);
