import { boards, brass, warmLine } from '../street/kinds.ts';
import { disc, lathe, TAU } from '../street/shapes.ts';
import { drawing } from '../cistern/masonry.ts';
import { lerp, noise2, Random, smoothstep } from '../random.ts';
import type { SurfaceMesh, Vec3 } from '../surface.ts';
import { LIFT_PLATE } from '../towers/hall.ts';
import { ISLAND, STONE } from './layout.ts';
import { VeinBuilder, type VeinMesh } from './tubes.ts';

/** Shapes that are drawn many times, or that move. */

/** Length for which the pattern of a living root is made. Shorter and longer ones stretch it. */
export const STRAND = 9;

/**
 * A living root along +z from 0 to 1, which the shader bends over the lake. x points to its side in
 * metres, and feet walk on y = 0. `vein.y` is how much light the wood shows, `vein.x` runs from 0 to
 * 1, and `vein.z` is 1 on the two roots along the edges.
 */
export function buildStrand(): VeinMesh {
  const out = new VeinBuilder();
  const rows = 72;
  const line = (at: (t: number, m: number) => readonly [number, number]): Vec3[] =>
    Array.from({ length: rows + 1 }, (_, i) => {
      const t = i / rows;
      const [x, y] = at(t, t * STRAND);
      return [x, y, t * STRAND];
    });
  const own = (k: number): number => (k * 0.618) % 1;
  // A flat heart that closes every gap
  out.tube({
    points: line(() => [0, -0.2]),
    sides: 10,
    radius: () => 0.42,
    shape: (angle) => 0.36 + 0.64 * Math.abs(Math.sin(angle)) ** 1.5,
    vein: (t) => [t, 0.75, 0, 0.5],
  });
  // Four roots that are plaited like hair
  for (let k = 0; k < 4; k++) {
    const phase = (k / 4) * TAU;
    out.tube({
      points: line((_t, m) => [
        0.33 * Math.sin(phase + m * 1.05),
        -0.165 + 0.055 * Math.cos((phase + m * 1.05) * 2 + 0.6) + 0.02 * noise2(m * 1.3, k, 2),
      ]),
      sides: 9,
      radius: () => 0.185,
      shape: (angle, _t, m) =>
        1 + 0.07 * Math.sin(angle * 5 + m * 2.2) + 0.05 * noise2(m * 2.1, angle * 1.4, k),
      vein: (t, m, angle) => [
        t,
        0.1 + 0.5 * Math.max(0, Math.sin(angle * 5 + m * 2.2 + Math.PI)) ** 4,
        0,
        own(k),
      ],
    });
  }
  // A rail of slender roots on both sides shows where the way ends.
  for (const side of [-1, 1])
    for (let k = 0; k < 2; k++)
      out.tube({
        points: line((_t, m) => {
          const a = m * 2.1 + k * Math.PI + side;
          return [
            side * (0.61 + 0.055 * Math.cos(a)),
            -0.02 + 0.06 * Math.sin(a) + 0.035 * Math.sin(m * 1.9 + k),
          ];
        }),
        sides: 6,
        radius: (t) => 0.062 * (0.8 + 0.3 * Math.sin(t * 40 + k)),
        vein: (t) => [t, 0.55, 1, own(k + 5 + side)],
      });
  // Rootlets below, which become a curtain once the root has risen
  const rng = new Random(515);
  for (let k = 0; k < 44; k++) {
    const z = rng.range(0.16, 0.84) * STRAND;
    const x = rng.range(-0.5, 0.5);
    const long = rng.range(0.2, 0.75);
    out.tube({
      points: Array.from({ length: 6 }, (_, i): Vec3 => {
        const t = i / 5;
        return [x * (1 + t * 0.2), -0.26 - long * t, z + Math.sin(t * 3 + k) * 0.06];
      }),
      sides: 4,
      radius: (t) => 0.026 * (1 - 0.8 * t),
      vein: (t) => [z / STRAND, 0.2 + 0.8 * t, 0, rng.next()],
    });
  }
  return out.build();
}

/** An island of roots and moss. `vein.z` is 1 on the moss. Its middle carries a flower. */
export function buildIsland(): VeinMesh {
  const out = new VeinBuilder();
  const rng = new Random(626);
  const edge = ISLAND.r + 0.34;
  out.grid(64, 16, true, (i, j) => {
    const a = ((i % 64) / 64) * TAU;
    const t = j / 16;
    // Over the top and down into the lake
    const r =
      t < 0.62
        ? (t / 0.62) * edge * 0.93
        : lerp(edge * 0.93, edge * 1.24, ((t - 0.62) / 0.38) ** 0.7);
    const drop = t < 0.62 ? 0 : ((t - 0.62) / 0.38) ** 1.7 * 1.9;
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    const bump = noise2(x * 1.3, z * 1.3, 61) * 0.05 + noise2(x * 3.7, z * 3.7, 62) * 0.028;
    const y =
      ISLAND.y -
      0.03 +
      0.12 * Math.max(0, 1 - (r / ISLAND.r) ** 2) +
      bump * smoothstep(0.35, 0.8, r);
    return {
      place: [x * (1 + bump * 0.5), y - drop, z * (1 + bump * 0.5)],
      uv: [x, z],
      vein: [r, 0.25, 1 - smoothstep(0.62, 0.8, t), 0.4],
    };
  });
  // Roots come out of the lake, climb over the edge and meet around the flower.
  for (let k = 0; k < 26; k++) {
    const a = (k / 26) * TAU + rng.range(-0.1, 0.1);
    const turn = rng.range(-0.7, 0.7);
    const thick = rng.range(0.045, 0.125);
    const inner = rng.range(0.36, 1.45);
    const own = rng.next();
    out.tube({
      points: Array.from({ length: 22 }, (_, i): Vec3 => {
        const t = i / 21;
        const r = lerp(edge * 1.42, inner, t ** 0.85);
        const angle = a + turn * t + Math.sin(t * 7 + k) * 0.05;
        const over = smoothstep(edge * 1.28, edge * 0.92, r);
        const top = ISLAND.y + 0.12 * Math.max(0, 1 - (r / ISLAND.r) ** 2);
        const y = lerp(-1.7, top - 0.012, over ** 0.62) - thick * 0.45 * over;
        return [Math.cos(angle) * r, y, Math.sin(angle) * r];
      }),
      sides: 8,
      radius: (t) => thick * (1.25 - 0.8 * t),
      vein: (t, _m, angle) => [
        lerp(edge * 1.42, inner, t),
        0.35 + 0.4 * Math.sin(angle * 3) ** 6,
        0,
        own,
      ],
    });
  }
  return out.build();
}

/** Rows of petals of the flower on an island: how many, their length and width, and how they open. */
export const FLOWER = [
  { count: 7, long: 0.92, wide: 0.44, open: 1.32, shift: 0 },
  { count: 7, long: 0.8, wide: 0.36, open: 0.86, shift: 0.5 },
  { count: 5, long: 0.6, wide: 0.28, open: 0.42, shift: 0.2 },
] as const;

/**
 * One petal for each blossom that needs it. It stands at the origin and leans over +x when it opens.
 * `turn` and `open` tell the shader where it belongs.
 */
export interface PetalMesh {
  position: Float32Array;
  normal: Float32Array;
  /** x: from the foot to the tip, y: from -1 to 1 across */
  uv: Float32Array;
  /** Angle around the blossom, and how far the petal leans when it is open. */
  hinge: Float32Array;
  index: Uint32Array;
}

export function buildPetals(
  rows: readonly { count: number; long: number; wide: number; open: number; shift: number }[],
  { along = 7, across = 4, point = 1, belly = 1 } = {},
): PetalMesh {
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const hinge: number[] = [];
  const index: number[] = [];
  for (const { count, long, wide, open, shift } of rows)
    for (let k = 0; k < count; k++) {
      const first = position.length / 3;
      const turn = ((k + shift) / count) * TAU;
      for (let j = 0; j <= along; j++)
        for (let i = 0; i <= across; i++) {
          const t = j / along;
          const side = (i / across) * 2 - 1;
          const half =
            (wide / 2) *
            Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.08)) ** 0.75 *
            (1 - t ** 6) ** point;
          // A bud is round: each petal bends around the others.
          const out = belly * (wide * 0.62 * Math.sin(Math.PI * t ** 0.8) + 0.02);
          const cup = -0.45 * half * side * side;
          position.push(out + cup, t * long, side * half);
          normal.push(1, 0.1 - Math.cos(Math.PI * t) * 0.25, side * 0.65);
          uv.push(t, side);
          hinge.push(turn, open);
        }
      const stride = across + 1;
      for (let j = 0; j < along; j++)
        for (let i = 0; i < across; i++) {
          const a = first + j * stride + i;
          index.push(a, a + stride, a + 1, a + 1, a + stride, a + stride + 1);
        }
    }
  return {
    position: new Float32Array(position),
    normal: new Float32Array(normal),
    uv: new Float32Array(uv),
    hinge: new Float32Array(hinge),
    index: new Uint32Array(index),
  };
}

export const buildFlower = (): PetalMesh => buildPetals(FLOWER, { along: 9, across: 6 });
/** Gold roots carry round buds that open like a small water lily. */
export const buildRound = (): PetalMesh =>
  buildPetals(
    [
      { count: 6, long: 0.2, wide: 0.16, open: 1.25, shift: 0 },
      { count: 5, long: 0.17, wide: 0.13, open: 0.7, shift: 0.5 },
    ],
    { along: 5, across: 4 },
  );
/** Blue roots carry pointed leaves that open like a star. */
export const buildPointed = (): PetalMesh =>
  buildPetals(
    [
      { count: 6, long: 0.5, wide: 0.085, open: 1.15, shift: 0 },
      { count: 3, long: 0.36, wide: 0.07, open: 0.4, shift: 0.5 },
    ],
    { along: 5, across: 2, point: 1.6, belly: 0.5 },
  );

/** The plate of the lift: a disc of dark wood with inlaid petals of brass. Its top is y = 0. */
export const buildPlate = (): SurfaceMesh =>
  drawing((d) => {
    const { radius: r } = LIFT_PLATE;
    boards(d, 0.3);
    d.use('beam', [0.62, 0.42, 0.28], 0.1, 0.35, 0.9);
    disc(d, 0, 0, 0, r - 0.045, 64);
    d.use('brass', [1, 0.86, 0.62], 0.1, 0.4, 0.9);
    lathe(
      d,
      0,
      0,
      [
        [0.12, -0.5],
        [0.16, -0.34],
        [0.42, -0.16],
        [r - 0.03, -0.09],
        [r, -0.06],
        [r, 0.006],
        [r - 0.045, 0.006],
        [r - 0.05, -0.004],
      ],
      64,
      { plain: true },
    );
    // Petals in two rows, as thin lines
    for (const [count, long, wide, turn] of [
      [6, r - 0.12, 0.17, 0],
      [6, r - 0.3, 0.1, 0.5],
    ] as const)
      for (let k = 0; k < count; k++) {
        const a = ((k + turn) / count) * TAU;
        for (const side of [-1, 1])
          d.tube(
            Array.from({ length: 13 }, (_, i): Vec3 => {
              const t = i / 12;
              const x = 0.07 + t * (long - 0.07);
              const z = side * wide * Math.sin(Math.PI * t ** 0.85);
              return [Math.cos(a) * x - Math.sin(a) * z, 0.002, Math.sin(a) * x + Math.cos(a) * z];
            }),
            0.0075,
            4,
          );
      }
    brass(d, 0.4);
    disc(d, 0, 0.007, 0, 0.055, 20);
    warmLine(d);
    d.tube(
      Array.from({ length: 65 }, (_, i): Vec3 => {
        const a = (i / 64) * TAU;
        return [Math.cos(a) * (r - 0.075), 0.001, Math.sin(a) * (r - 0.075)];
      }),
      0.011,
      5,
    );
  });

/** Half the side of the picture on the stone, and its height above the shore. */
export const PLAN = { half: 0.98, y: 1.62, lean: 0.34 } as const;
/** Stands that hold the plan: a flat stone that leans back, in a cradle of roots. */
export function buildFrame(): VeinMesh {
  const out = new VeinBuilder();
  const rng = new Random(88);
  const { half, y, lean } = PLAN;
  /** A place in the plane of the picture. */
  const on = (x: number, up: number, off: number): Vec3 => [
    x,
    y + up * Math.cos(lean) + off * Math.sin(lean),
    -up * Math.sin(lean) + off * Math.cos(lean),
  ];
  // The stone itself, round and thick
  out.grid(72, 7, true, (i, j) => {
    const a = (-(i % 72) / 72) * TAU;
    const [r, off] = [
      [0.02, 0.002],
      [half * 1.02, 0.002],
      [half * 1.1, 0.03],
      [half * 1.17, 0],
      [half * 1.19, -0.09],
      [half * 1.12, -0.2],
      [half * 0.8, -0.26],
      [0.02, -0.28],
    ][j]! as [number, number];
    const wobble = 1 + (j > 1 ? 0.03 * noise2(Math.cos(a) * 2, Math.sin(a) * 2, 5) : 0);
    return {
      place: on(Math.cos(a) * r * wobble, Math.sin(a) * r * wobble, off),
      uv: [Math.cos(a) * r, Math.sin(a) * r],
      vein: [0, 0, 1, 0.3],
    };
  });
  for (let k = 0; k < 11; k++) {
    const side = k % 2 ? 1 : -1;
    const from = side * rng.range(0.25, 1.05);
    const thick = rng.range(0.045, 0.11);
    const top = rng.range(-0.2, 1.05);
    const own = rng.next();
    out.tube({
      points: Array.from({ length: 24 }, (_, i): Vec3 => {
        const t = i / 23;
        if (t < 0.4) {
          const s = t / 0.4;
          const [x, , z] = on(side * half * 1.1, -half * 0.55, -0.1);
          return [
            lerp(from * 1.5, x, s),
            lerp(-0.25, y - half * 0.55 * Math.cos(lean) - 0.05, s),
            lerp(-0.25 + rng.range(-0.02, 0.02), z, s),
          ];
        }
        const s = (t - 0.4) / 0.6;
        const a = lerp(-0.6, top, s);
        const r = half * (1.16 + 0.04 * Math.sin(s * 9 + k));
        return on(side * Math.cos(a) * r, Math.sin(a) * r, 0.02 + 0.05 * Math.sin(s * 5 + k * 2));
      }),
      sides: 7,
      radius: (t) => thick * (1.2 - 0.95 * t),
      vein: (t, m) => [m, 0.5 + 0.3 * t, 0, own],
    });
  }
  return out.build();
}

/** Height of the shore below the stone is added by whoever draws it. */
export const STONE_TURN = -STONE.angle - Math.PI / 2;
