import type { Random } from '../../random.ts';
import { cross, fine, iron, orb, piece, rod, rubber, slab, steel } from '../../street/craft.ts';
import type { Board } from '../../street/craft.ts';
import { brass, glow, wood } from '../../street/kinds.ts';
import { TAU, disc, face, hoop, lathe, pole } from '../../street/shapes.ts';
import type { Profile } from '../../street/shapes.ts';
import { ACCENTS } from '../../street/small.ts';
import { SurfaceBuilder } from '../../surface.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import { Draft } from '../../towers/draft.ts';
import type { Piece, Room } from '../room.ts';
import { add } from './workshop-cycle.ts';

/** What people who make and mend things have around them. The music room uses some of it too. */

export const CREAM: Vec3 = [0.93, 0.88, 0.76];
export const UP: Vec3 = [0, 1, 0];

/**
 * Draws something in its own upright frame and puts it down in any direction, so that it can lean,
 * lie or hang. `x` and `y` are the directions of its axes. Small things are drawn large and shrink
 * here, because a draft leaves out tiny triangles.
 */
export function posed(
  d: Draft,
  o: Vec3,
  x: Vec3,
  y: Vec3,
  draw: (own: Draft) => void,
  size = 1,
): void {
  const { out } = d;
  const own = new SurfaceBuilder();
  own.fine = out.fine;
  draw(new Draft(own, 0, 0, 0, 0, 0));
  const { position, normal, uv, color, surface, index, fine: marks } = own.build();
  const z = cross(x, y);
  const turn = (list: Float32Array, i: number, by: number): Vec3 => {
    const [a, b, c] = [list[i * 3]! * by, list[i * 3 + 1]! * by, list[i * 3 + 2]! * by];
    return [
      x[0] * a + y[0] * b + z[0] * c,
      x[1] * a + y[1] * b + z[1] * c,
      x[2] * a + y[2] * b + z[2] * c,
    ];
  };
  const first = out.vertices;
  const { brush } = out;
  for (let i = 0; i < position.length / 3; i++) {
    const p = turn(position, i, size);
    brush.surface = surface[i * 4]!;
    brush.color = [color[i * 3]!, color[i * 3 + 1]!, color[i * 3 + 2]!];
    brush.wear = surface[i * 4 + 2]!;
    brush.seed = surface[i * 4 + 3]!;
    d.vertex(
      o[0] + p[0],
      o[1] + p[1],
      o[2] + p[2],
      ...turn(normal, i, 1),
      uv[i * 2]!,
      uv[i * 2 + 1]!,
      surface[i * 4 + 1]!,
    );
  }
  const before = out.fine;
  for (let t = 0; t < index.length; t += 3) {
    out.fine = marks ? marks[t / 3] === 1 : before;
    out.triangle(first + index[t]!, first + index[t + 1]!, first + index[t + 2]!);
  }
  out.fine = before;
}

/** Axes of something that leans back by an angle, for `posed`. */
export const leaning = (angle: number): [x: Vec3, y: Vec3] => [
  [Math.cos(angle), Math.sin(angle), 0],
  [-Math.sin(angle), Math.cos(angle), 0],
];

/** Axes of something that lies on its back. Its upper end points into the given direction. */
export const lying = (angle: number): [x: Vec3, y: Vec3] => [
  UP,
  [Math.cos(angle), 0, Math.sin(angle)],
];

/** A place on a wall behind x = 0, to draw on or to put flat things on. */
export const onWall = (x: number, y: number, z: number): Board => ({
  o: [x, y, z],
  right: [0, 0, -1],
  up: UP,
});

/** A place that lies on a table, as it is seen from above by somebody who looks along x. */
export const onTable = (x: number, y: number, z: number, turn = 0): Board => ({
  o: [x, y, z],
  right: [-Math.sin(turn), 0, Math.cos(turn)],
  up: [Math.cos(turn), 0, Math.sin(turn)],
});

export const shift = ({ o, right, up }: Board, a: number, b: number, out = 0): Board => {
  const n = cross(right, up);
  return {
    o: [
      o[0] + right[0] * a + up[0] * b + n[0] * out,
      o[1] + right[1] * a + up[1] * b + n[1] * out,
      o[2] + right[2] * a + up[2] * b + n[2] * out,
    ],
    right,
    up,
  };
};

/** Moves every side of an outline out by a distance, or in if it is negative. */
export function grown(line: readonly Vec2[], by: number): Vec2[] {
  const n = line.length;
  const out = (i: number): Vec2 => {
    const [a, b] = [line[i % n]!, line[(i + 1) % n]!];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[1] - a[1]) / l, (a[0] - b[0]) / l];
  };
  return line.map(([a, b], i) => {
    const [p, q] = [out(i + n - 1), out(i)];
    const k = by / Math.max(0.5, 1 + p[0] * q[0] + p[1] * q[1]);
    return [a + (p[0] + q[0]) * k, b + (p[1] + q[1]) * k];
  });
}

/**
 * Shape cut from a board, which lies on the given place. Its outline runs counter-clockwise as seen
 * from the front.
 */
export function cut(
  d: Draft,
  board: Board,
  outline: readonly Vec2[],
  thick: number,
  { bevel = 0, back = false }: { bevel?: number; back?: boolean } = {},
): void {
  const n = cross(board.right, board.up);
  const at = ([a, b]: Vec2, out: number): Vec3 => shift(board, a, b, out).o;
  const top = bevel > 0 ? grown(outline, -bevel) : outline;
  const faces = (line: readonly Vec2[], out: number, side: number): void =>
    face(
      d,
      line.map((p) => at(p, out)),
      n[0] * side,
      n[1] * side,
      n[2] * side,
    );
  faces(top, thick, 1);
  if (back) faces(outline, 0, -1);
  outline.forEach((p, i) => {
    const k = (i + 1) % outline.length;
    const q = outline[k]!;
    const rim = thick - bevel;
    d.quad(at(p, 0), at(q, 0), at(q, rim), at(p, rim));
    if (bevel > 0) d.quad(at(p, rim), at(q, rim), at(top[k]!, thick), at(top[i]!, thick));
  });
}

/** Outline of an upright bar whose lower and upper end may differ in width. */
export const strip = (a: number, low: number, high: number, w0: number, w1 = w0): Vec2[] => [
  [a - w0, low],
  [a + w0, low],
  [a + w1, high],
  [a - w1, high],
];

export const round = (a: number, b: number, r: number, n: number, tall = 1): Vec2[] =>
  Array.from({ length: n }, (_, i) => {
    const t = ((i + 0.5) / n) * TAU;
    return [a + Math.cos(t) * r, b + Math.sin(t) * r * tall];
  });

/** An outline from its right half, which runs from bottom to top. */
export const mirrored = (half: readonly Vec2[]): Vec2[] => [
  ...half,
  ...half
    .filter(([a]) => a > 0)
    .toReversed()
    .map(([a, b]): Vec2 => [-a, b]),
];

/**
 * Beams along the depth of a room. They have no upper side, since the baked light would divide it
 * into many triangles that nobody sees.
 */
export function beams(room: Room, count: number, half: number, tall: number, tint: Vec3): Piece {
  const { x0, x1, z0, z1, height } = room;
  return {
    x: 0,
    z: 0,
    large: true,
    draw(d) {
      const [low, high, c] = [height - tall, height + 0.01, 0.012];
      for (let i = 0; i < count; i++) {
        const z = z0 + ((z1 - z0) * (i + 0.5)) / count;
        d.use('beam', tint, 0.12, (i * 0.37) % 1, 0.9);
        const side = ([ay, az]: Vec2, [by, bz]: Vec2): void =>
          d.quad(
            [x0, ay, z + az],
            [x1, ay, z + az],
            [x1, by, z + bz],
            [x0, by, z + bz],
            i * 0.7,
            i * 0.3,
          );
        side([low, -half + c], [low, half - c]);
        side([low, half - c], [low + c, half]);
        side([low + c, half], [high, half]);
        side([low + c, -half], [low, -half + c]);
        side([high, -half], [low + c, -half]);
      }
    },
  };
}

/** Lamp with a shade of enamel, white on the inside. */
export function lamp(
  room: Pick<Room, 'height'>,
  x: number,
  z: number,
  low: number,
  tint: Vec3,
  power = 2.2,
  r = 0.19,
): Piece {
  return {
    x,
    z,
    glow: { y: low - 0.1, power },
    draw(d) {
      iron(d);
      d.tube(
        [
          [0, low + 0.2, 0],
          [0, room.height, 0],
        ],
        0.005,
        4,
      );
      const shade: Profile = [
        [r, low],
        [r * 0.93, low + 0.045],
        [r * 0.42, low + 0.12],
        [0.036, low + 0.15],
        [0.03, low + 0.21],
      ];
      d.use('ceramic', tint, 0.05, 0.3);
      lathe(d, 0, 0, shade, 16, { plain: true });
      d.use('emissive', [1, 0.86, 0.66], 0, 0.12);
      lathe(d, 0, 0, inside(shade.slice(0, 4)), 16, { plain: true });
      glow(d);
      orb(d, 0, low + 0.05, 0, 0.04, { tall: 1.25, sides: 8, rows: 5 });
    },
  };
}

/** The inner side of a thin turned shell. */
const inside = (line: Profile): Profile =>
  line.map(([r, y]) => [r - 0.003, y - 0.002] as const).toReversed();

/** Round seat of wood on three legs. */
export function stoolAt(d: Draft, x: number, z: number, tall = 0.46, tint?: Vec3): void {
  if (tint) d.use('plaster', tint, 0.1, 0.4);
  else wood(d, 0.6);
  const r = 0.165;
  lathe(
    d,
    x,
    z,
    [
      [r - 0.02, tall - 0.035],
      [r, tall - 0.028],
      [r, tall - 0.008],
      [r - 0.015, tall],
    ],
    14,
    { plain: true },
  );
  disc(d, x, tall, z, r - 0.015, 14);
  wood(d, 0.4);
  const feet = [0.6, 0.6 + TAU / 3, 0.6 + (TAU * 2) / 3];
  const at = (a: number, t: number): Vec3 => [
    x + Math.cos(a) * (0.09 + 0.09 * t),
    (tall - 0.03) * (1 - t),
    z + Math.sin(a) * (0.09 + 0.09 * t),
  ];
  for (const [k, a] of feet.entries()) {
    d.tube([at(a, 0), at(a, 1)], 0.014, 5);
    fine(d, () => d.tube([at(a, 0.62), at(feet[(k + 1) % 3]!, 0.62)], 0.008, 4));
  }
}

export const stool = (x: number, z: number, tall = 0.46, tint?: Vec3): Piece => ({
  x,
  z,
  solid: { hx: 0.15, hz: 0.15, top: tall, walkable: true },
  draw: (d) => stoolAt(d, 0, 0, tall, tint),
});

/** Bench of heavy wood, with a lower shelf and drawers. Its front looks along x. */
export function benchAt(d: Draft, hx: number, hz: number, tall = 0.9, drawers = 0): void {
  wood(d, 0.2);
  slab(d, 0, tall - 0.06, 0, hx, tall, hz, 0, { bevel: 0.008, shift: 0.3 });
  const flat = { bevel: 0 };
  d.use('beam', [0.8, 0.62, 0.46], 0.15, 0.5, 0.9);
  for (const a of [-hx + 0.06, hx - 0.06])
    for (const b of [-hz + 0.08, hz - 0.08]) slab(d, a, 0, b, 0.04, tall - 0.06, 0.04, 0, flat);
  slab(d, 0, 0.2, 0, hx - 0.05, 0.225, hz - 0.08, 0, flat);
  slab(d, hx - 0.05, tall - 0.2, 0, 0.012, tall - 0.06, hz - 0.12, 0, flat);
  // Drawers below one end
  const wide = 0.26;
  for (let k = 0; k < drawers; k++) {
    const b = -hz + 0.12 + wide + k * (wide * 2 + 0.02);
    for (const [low, high] of [
      [0.24, 0.47],
      [0.48, 0.69],
    ] as const) {
      d.use('beam', [0.95, 0.76, 0.56], 0.12, k * 0.3 + low);
      slab(d, -0.02, low, b, hx - 0.04, high, wide, 0, flat);
      brass(d);
      const m = (low + high) / 2;
      slab(d, hx - 0.05, m, b, 0.018, m + 0.014, 0.05, 0, flat);
    }
  }
}

/** Vice of cast iron on the edge of a bench. Its jaws open along x. */
export function vice(d: Draft, x: number, y: number, z: number, tint: Vec3, open = 0.05): void {
  d.use('iron', tint, 0.15, 0.4);
  lathe(
    d,
    x,
    z,
    [
      [0.085, y],
      [0.08, y + 0.02],
      [0.045, y + 0.035],
      [0.045, y + 0.06],
    ],
    10,
    { plain: true },
  );
  slab(d, x - 0.02, y + 0.055, z, 0.09, y + 0.11, 0.035, 0, { bevel: 0.01 });
  slab(d, x - 0.01, y + 0.1, z, 0.026, y + 0.17, 0.065, 0, { bevel: 0.006 });
  slab(d, x + 0.04 + open, y + 0.06, z, 0.024, y + 0.17, 0.065, 0, { bevel: 0.006 });
  steel(d);
  const end = x + 0.155 + open;
  rod(d, [x + 0.05, y + 0.085, z], [end + 0.015, y + 0.085, z], 0.013, 6);
  rod(d, [end, y + 0.03, z + 0.05], [end, y + 0.14, z - 0.05], 0.006, 5);
}

/** Open box for spare parts. Only its front, its sides and its inside can be seen. */
export function bin(
  d: Draft,
  rng: Random,
  [x, y, z]: Vec3,
  [hx, tall, hz]: Vec3,
  tint?: Vec3,
): void {
  const seed = rng.next();
  const skin = (light: number): void => {
    if (tint) d.use('ceramic', tint, 0.15, 0.3, light);
    else d.use('beam', [1.1, 0.86, 0.62], 0.2, seed, light);
  };
  const t = 0.012;
  const [a, b, low, high] = [x + hx, x - hx, y + tall * 0.72, y + tall];
  const floor = y + tall * 0.4;
  /** Side wall that looks to one side, z or -z. */
  const wall = (w: number, look: number, bottom: number): void => {
    const p: [Vec3, Vec3, Vec3, Vec3] = [
      [a - t / 2, bottom, w],
      [b, bottom, w],
      [b, high, w],
      [a - t / 2, low, w],
    ];
    if (look < 0) d.quad(...p);
    else d.quad(p[1], p[0], p[3], p[2]);
  };
  skin(1);
  d.quad([a, y, z + hz], [a, y, z - hz], [a, low, z - hz], [a, low, z + hz]);
  d.quad([a, low, z + hz], [a, low, z - hz], [a - t, low, z - hz], [a - t, low, z + hz]);
  for (const s of [-1, 1]) wall(z + s * hz, s, y);
  skin(0.5);
  const i = hz - t;
  d.quad([b + t, floor, z + i], [b + t, floor, z - i], [b + t, high, z - i], [b + t, high, z + i]);
  for (const s of [-1, 1]) wall(z + s * i, -s, floor);
  // Label with a line of writing
  const m = y + tall * 0.36;
  const mark = (o: number, w0: number, w1: number, h: number): void =>
    d.quad(
      [a + o, m - h, z + w0],
      [a + o, m - h, z - w1],
      [a + o, m + h, z - w1],
      [a + o, m + h, z + w0],
    );
  d.use('plaster', CREAM, 0.05, 0.4);
  mark(0.001, 0.05, 0.05, 0.022);
  d.use('plaster', [0.2, 0.2, 0.2], 0, 0.4);
  mark(0.002, 0.034, rng.range(0, 0.034), 0.004);
  spares(d, rng, [x, floor, z], [hx - 0.03, tall * 0.6, hz - 0.03]);
}

/** What the boxes hold: bars, rolls, blocks or balls. */
function spares(d: Draft, rng: Random, [x, y, z]: Vec3, [hx, tall, hz]: Vec3): void {
  d.use('plaster', [0.1, 0.085, 0.07], 0, 0.4, 0.5);
  const h = y + 0.01;
  d.quad([x - hx, h, z - hz], [x - hx, h, z + hz], [x + hx, h, z + hz], [x + hx, h, z - hz]);
  const kind = rng.int(0, 3);
  const spot = (): [number, number] => [
    x + rng.range(-0.5, 0.5) * hx,
    z + rng.range(-0.8, 0.8) * hz,
  ];
  const tint = rng.pick([...ACCENTS, CREAM]);
  if (kind === 0) {
    for (let k = 0; k < 7; k++) {
      const [a, b] = spot();
      if (k % 3) steel(d);
      else wood(d, k * 0.2);
      const top: Vec3 = [a - 0.02, y + tall * rng.range(0.9, 1.7), b + rng.range(-0.1, 0.1)];
      d.tube([[a, y, b], top], rng.range(0.006, 0.013), 4);
    }
  } else if (kind === 1) {
    const r = Math.min(hx * 0.8, tall * 0.62);
    for (let k = 0; k < 3; k++) {
      if (rng.chance(0.5)) rubber(d);
      else d.use('plaster', tint, 0.1, 0.3);
      const lean = rng.range(-0.4, 0.4);
      const u: Vec3 = [Math.cos(lean), 0, Math.sin(lean)];
      const at: Vec3 = [x + rng.range(-0.2, 0.2) * hx, y + r * 0.95, z + (k - 1) * hz * 0.6];
      pole(d, hoop(...at, r, 10, u, UP), 0.022, 4, cross(u, UP));
    }
  } else if (kind === 2) {
    for (let k = 0; k < 5; k++) {
      const [a, b] = spot();
      if (k % 2) d.use('ceramic', tint, 0.15, 0.3);
      else iron(d);
      const s = rng.range(0.03, 0.055);
      const top = y + tall * rng.range(0.35, 0.75);
      slab(d, a, y, b, s, top, s * 1.3, rng.range(0, 3), { bevel: 0 });
    }
  } else {
    if (rng.chance(0.4)) brass(d);
    else d.use('ceramic', tint, 0.05, 0.3);
    for (let k = 0; k < 5; k++) {
      const [a, b] = spot();
      orb(d, a, y + tall * 0.3, b, rng.range(0.035, 0.055), { sides: 6, rows: 4 });
    }
  }
}

/** Glass jar with screws, tea or varnish in it. */
export function jarAt(
  d: Draft,
  x: number,
  y: number,
  z: number,
  content: Vec3,
  r = 0.04,
  tall = 0.12,
): void {
  d.use('ceramic', content, 0.05, 0.3);
  lathe(
    d,
    x,
    z,
    [
      [r * 0.9, y],
      [r, y + 0.01],
      [r, y + tall * 0.85],
      [r * 0.85, y + tall],
    ],
    8,
    { plain: true },
  );
  steel(d);
  lathe(
    d,
    x,
    z,
    [
      [r * 0.92, y + tall],
      [r * 0.92, y + tall + 0.016],
      [0, y + tall + 0.018],
    ],
    8,
    { plain: true },
  );
}

/** Cup of glazed clay. */
export function mug(d: Draft, x: number, y: number, z: number, glaze: Vec3): void {
  d.use('ceramic', glaze, 0.05, 0.3);
  lathe(
    d,
    x,
    z,
    [
      [0.03, y],
      [0.038, y + 0.01],
      [0.04, y + 0.085],
      [0.036, y + 0.085],
      [0.033, y + 0.06],
      [0, y + 0.06],
    ],
    9,
    { plain: true },
  );
  pole(
    d,
    [
      [x, y + 0.07, z + 0.036],
      [x, y + 0.066, z + 0.066],
      [x, y + 0.03, z + 0.062],
      [x, y + 0.02, z + 0.036],
    ],
    0.006,
    4,
  );
}

/** Roll of cable or wire in any plane. */
export function roll(d: Draft, o: Vec3, u: Vec3, v: Vec3, r: number, tint: Vec3): void {
  d.use('plaster', tint, 0.1, 0.3);
  const n = cross(u, v);
  pole(d, hoop(...o, r, 12, u, v), 0.018, 5, n);
  pole(d, hoop(...add(o, u, 0.01, v, -0.012, n, 0.016), r * 0.93, 12, u, v), 0.013, 4, n);
}

/** Lamp for close work, with two arms and a shade that looks down to the front. */
export function workLamp(
  d: Draft,
  x: number,
  y: number,
  z: number,
  turn: number,
  tint: Vec3,
): void {
  const own = d.at(x, y, z, turn);
  own.use('ceramic', tint, 0.1, 0.3);
  lathe(
    own,
    0,
    0,
    [
      [0.075, 0],
      [0.072, 0.015],
      [0.02, 0.028],
      [0.012, 0.05],
    ],
    12,
    { plain: true },
  );
  const elbow: Vec3 = [-0.1, 0.3, 0];
  own.tube([[0, 0.04, 0], elbow], 0.007, 5);
  own.tube([elbow, [0.12, 0.47, 0]], 0.007, 5);
  brass(own);
  orb(own, ...elbow, 0.014, { sides: 6, rows: 4 });
  posed(own, [0.13, 0.465, 0], [0.9, 0.436, 0], [-0.436, 0.9, 0], (shade) => {
    const line: Profile = [
      [0.075, -0.09],
      [0.06, -0.035],
      [0.024, 0],
      [0.018, 0.03],
      [0, 0.034],
    ];
    shade.use('ceramic', tint, 0.1, 0.3);
    lathe(shade, 0, 0, line, 12, { plain: true });
    shade.use('emissive', [1, 0.86, 0.66], 0, 0.3);
    lathe(shade, 0, 0, inside(line.slice(0, 3)), 12, { plain: true });
    glow(shade);
    orb(shade, 0, -0.05, 0, 0.024, { sides: 6, rows: 4 });
  });
}

/** Box in any direction with flat sides, for what is too small for soft edges. */
export const chip = (d: Draft, centre: Vec3, u: Vec3, v: Vec3, half: Vec3): void =>
  piece(d, centre, u, v, half, { bevel: 0 });
