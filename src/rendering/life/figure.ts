import { bone, GRIP, JOINT } from '../../world/life/poses.ts';
import { WEAR, type Outfit } from '../../world/life/people.ts';
import { clamp, lerp, smoothstep } from '../../world/random.ts';
import { spline, Weave, type P3, type WeaveMesh } from './weave.ts';

/** Which material a part of a person has. Colours come from the instance. */
export const REGION = {
  skin: 0,
  face: 1,
  hair: 2,
  main: 3,
  second: 4,
  legs: 5,
  trim: 6,
  leather: 7,
  straw: 8,
  pale: 9,
} as const;

/** Bones and weights of a vertex: three bones, weights of the second and third, looseness. */
type Skin = readonly [number, number, number, number, number, number];

const B = {
  hips: bone('hips'),
  chest: bone('chest'),
  head: bone('head'),
  prop: bone('prop'),
};
const TAU = Math.PI * 2;

const LAYOUT = [
  ['bones', 4], // three bones, looseness of cloth
  ['part', 4], // weights of the second and third bone, region, wear
  ['detail', 2], // position around, distance to the hem in metres
] as const;

const rigid = (index: number, loose = 0): Skin => [index, index, index, 0, 0, loose];

/** Upper body: hips below, chest above. */
const trunk = ([, y]: P3): Skin => [B.hips, B.chest, B.chest, smoothstep(0.98, 1.2, y), 0, 0];

/** Cloth below the hips follows both thighs, so that legs never cut through it. */
function skirt([x, y]: P3, loose: number): Skin {
  if (y > 1) return [B.hips, B.chest, B.chest, smoothstep(0.98, 1.2, y), 0, loose * 0.1];
  const left = smoothstep(-0.12, 0.12, x);
  const sway = loose * smoothstep(0.95, 0.4, y);
  if (y < 0.55) {
    // The lower part of long dresses also follows the shins, which matters for sitting.
    const low = smoothstep(0.55, 0.15, y) * smoothstep(0.01, 0.11, Math.abs(x)) * 0.62;
    const rest = 1 - low;
    return [
      x > 0 ? bone('shinL') : bone('shinR'),
      bone('thighL'),
      bone('thighR'),
      rest * left,
      rest * (1 - left),
      sway,
    ];
  }
  const follow = smoothstep(0.99, 0.72, y);
  return [B.hips, bone('thighL'), bone('thighR'), follow * left, follow * (1 - left), sway];
}

const mirrored = (p: readonly [number, number, number], side: number): P3 => [
  p[0] * side,
  p[1],
  p[2],
];
const between = (a: P3, b: P3, t: number): P3 => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
];
const unit = (a: P3): P3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const crossed = (a: P3, b: P3): P3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

/** Head outline: height, half width, reach to the front and back, centre. */
const HEAD: readonly (readonly number[])[] = [
  [1.752, 0.001, 0.001, 0.001, -0.008],
  [1.744, 0.034, 0.034, 0.044, -0.008],
  [1.722, 0.057, 0.062, 0.076, -0.007],
  [1.69, 0.071, 0.081, 0.094, -0.005],
  [1.65, 0.0755, 0.088, 0.0985, -0.004],
  [1.61, 0.0745, 0.09, 0.093, -0.002],
  [1.57, 0.068, 0.0885, 0.078, 0],
  [1.535, 0.056, 0.081, 0.06, 0.004],
  [1.51, 0.04, 0.066, 0.045, 0.009],
  [1.497, 0.022, 0.044, 0.03, 0.014],
  [1.49, 0.001, 0.001, 0.001, 0.028],
];

const bump = (x: number, y: number, cx: number, cy: number, w: number, h: number): number =>
  Math.exp(-(((x - cx) / w) ** 2) - ((y - cy) / h) ** 2);

function headPoint(t: number, s: number, grow = 0, stretch = 0): P3 {
  const [y, rx, rf, rb, cz] = spline(HEAD, t) as [number, number, number, number, number];
  const a = s * TAU;
  const c = Math.cos(a);
  const d = Math.sin(a);
  const x = c * (rx + grow);
  let z = cz + d * ((d > 0 ? rf : rb) + grow);
  if (d > 0 && grow === 0) {
    // A soft face: nose, eye sockets, cheeks, lips and chin.
    const ridge = smoothstep(1.645, 1.592, y) * smoothstep(1.578, 1.59, y);
    z += 0.017 * ridge * Math.exp(-((x / 0.0135) ** 2));
    z += 0.005 * bump(x, y, 0, 1.645, 0.02, 0.02);
    z -= 0.0065 * bump(Math.abs(x), y, 0.031, 1.627, 0.016, 0.013);
    z += 0.004 * bump(Math.abs(x), y, 0.035, 1.585, 0.02, 0.018);
    z += 0.0035 * bump(x, y, 0, 1.553, 0.02, 0.008);
    z += 0.004 * bump(x, y, 0, 1.52, 0.02, 0.012);
  }
  return [x, y + stretch, z];
}

interface HairStyle {
  wear: number;
  region: number;
  /** Lowest hair in front, at the sides and at the back. */
  front: number;
  side: number;
  back: number;
  thick: number;
  /** Height of small waves or curls. */
  rough: number;
}

/** A shell around the head that dives into the skin where the hair ends. */
function hair(w: Weave, detail: number, style: HairStyle): void {
  const { wear, region, front, side, back, thick, rough } = style;
  const rows = [22, 8, 4][detail]!;
  const sides = [28, 10, 6][detail]!;
  w.grid(
    rows,
    sides,
    (t, s) => {
      const a = s * TAU;
      const c = Math.cos(a);
      const d = Math.sin(a);
      const parting = 0.012 * Math.cos(a + 0.6);
      const line =
        d > 0
          ? lerp(side, front + parting, smoothstep(0.35, 0.8, d))
          : lerp(side, back, smoothstep(0, 0.7, -d));
      // The upper half of the head is a dome, below that the outline of the head counts. The last
      // row always runs along the hairline.
      const dome = 0.5;
      const most = line > 1.62 ? Math.acos((line - 1.62) / 0.132) : Math.PI / 2;
      const polar = Math.min(1, t / dome) * most;
      const y =
        t < dome || line > 1.62
          ? 1.62 + 0.132 * Math.cos(polar)
          : lerp(1.62, line, (t - dome) / (1 - dome));
      const last = line > 1.62 ? smoothstep(dome, dome * 0.8, t) : smoothstep(1, 0.86, t);
      let k = 0;
      while (k < HEAD.length - 2 && HEAD[k + 1]![0]! > Math.min(y, 1.62)) k++;
      const from = HEAD[k]!;
      const to = HEAD[k + 1]!;
      const f = clamp((from[0]! - Math.min(y, 1.62)) / (from[0]! - to[0]! || 1), 0, 1);
      const [, rx, rf, rb, cz] = from.map((v, i) => lerp(v, to[i]!, f)) as [
        number,
        number,
        number,
        number,
        number,
      ];
      const strand = Math.sin(a * 13 + y * 60) * 0.5 + Math.sin(a * 29 - y * 95) * 0.5;
      const lump = Math.sin(a * 5 + y * 50) * Math.cos(y * 70 + a * 3);
      const grow = lerp(
        -0.009,
        thick * (0.9 + 0.25 * smoothstep(1.62, 1.74, y)) + rough * (strand * 0.35 + lump * 0.65),
        Math.sqrt(last),
      );
      const up = Math.cos(polar);
      const out = Math.sin(polar);
      // Below the head long hair falls down along the neck.
      const low = smoothstep(1.62, 1.56, y);
      const width = Math.max(rx, 0.069 * low);
      const depth = d > 0 ? Math.max(rf, 0.05 * low) : Math.max(rb, 0.082 * low);
      return [c * (width + grow) * out, y + grow * up, cz + d * (depth + grow) * out];
    },
    (p, t, s) => {
      const low = smoothstep(1.5, 1.4, p[1]);
      return [B.head, B.chest, B.chest, low * 0.35, low * 0.5, 0, region, wear, s, t];
    },
    { closed: true },
  );
}

type Extra = (point: P3, row: number, column: number) => readonly number[];

const dress =
  (region: number, skin: (p: P3, row: number) => Skin, hem = 0, wear = 0): Extra =>
  (p, row, column) => {
    const [b0, b1, b2, w1, w2, loose] = skin(p, row);
    return [b0, b1, b2, loose, w1, w2, region, wear, column, hem > 0 ? (1 - row) * hem : 1];
  };

/** Vertical shape from rows of: height, half width, front, back, centre. */
function lathe(
  w: Weave,
  keys: readonly (readonly number[])[],
  rows: number,
  sides: number,
  extra: Extra,
  folds: (y: number, angle: number) => number = () => 0,
  square = 1,
): void {
  w.grid(
    rows,
    sides,
    (t, s) => {
      const [y, rx, rf, rb, cz] = spline(keys, t) as [number, number, number, number, number];
      const a = s * TAU;
      const c = Math.cos(a);
      const d = Math.sin(a);
      const fold = 1 + folds(y, a);
      const pow = (v: number): number => Math.sign(v) * Math.abs(v) ** square;
      return [pow(c) * rx * fold, y, cz + pow(d) * (d > 0 ? rf : rb) * fold];
    },
    extra,
    { closed: true },
  );
}

const SHOULDERS = [
  [1.478, 0.053, 0.051, 0.059, -0.012],
  [1.457, 0.068, 0.06, 0.068, -0.012],
  [1.44, 0.103, 0.071, 0.079, -0.012],
  [1.42, 0.144, 0.082, 0.088, -0.011],
  [1.38, 0.17, 0.095, 0.098, -0.008],
  [1.31, 0.17, 0.109, 0.1, -0.004],
  [1.22, 0.159, 0.112, 0.094, -0.002],
  [1.12, 0.143, 0.101, 0.086, 0],
  [1.05, 0.14, 0.098, 0.088, 0],
] as const;

const TOPS: Record<Outfit, { keys: readonly (readonly number[])[]; hem: number; fold: number }> = {
  tunic: {
    keys: [
      ...SHOULDERS,
      [0.96, 0.165, 0.112, 0.112, 0],
      [0.84, 0.196, 0.135, 0.142, 0],
      [0.7, 0.222, 0.162, 0.172, 0],
      [0.57, 0.246, 0.19, 0.2, 0],
    ],
    hem: 0.92,
    fold: 0.085,
  },
  robe: {
    keys: [
      ...SHOULDERS,
      [0.95, 0.166, 0.114, 0.114, 0],
      [0.8, 0.196, 0.14, 0.146, 0],
      [0.6, 0.222, 0.176, 0.182, 0],
      [0.38, 0.248, 0.208, 0.216, 0],
      [0.13, 0.272, 0.236, 0.25, 0],
    ],
    hem: 1.36,
    fold: 0.11,
  },
  jacket: {
    keys: [
      ...SHOULDERS.map(([y, a, b, c, d]) => [y, a * 1.03, b * 1.05, c * 1.06, d]),
      [0.97, 0.166, 0.114, 0.114, 0],
      [0.88, 0.18, 0.13, 0.134, 0],
      [0.8, 0.186, 0.138, 0.146, 0],
    ],
    hem: 0.69,
    fold: 0.03,
  },
};

function limbSkin(names: readonly [number, number, number], ends: readonly [number, number]) {
  return (t: number, soft: number): Skin => {
    const first = smoothstep(ends[0] - soft, ends[0] + soft, t);
    const second = smoothstep(ends[1] - soft * 0.6, ends[1] + soft * 0.6, t);
    return [names[0], names[1], names[2], first * (1 - second), second, 0];
  };
}

function arms(w: Weave, detail: number, outfit: Outfit): void {
  const rows = [16, 6, 3][detail]!;
  const sides = [14, 6, 4][detail]!;
  for (const side of [1, -1]) {
    const names = (side === 1 ? ['armL', 'foreL', 'handL'] : ['armR', 'foreR', 'handR']) as [
      'armL',
      'foreL',
      'handL',
    ];
    const bones = names.map(bone) as [number, number, number];
    const elbow = mirrored(JOINT.elbow, side);
    const wrist = mirrored(JOINT.wrist, side);
    const start: P3 = [0.105 * side, 1.372, -0.01];
    const top: P3 = [0.166 * side, 1.366, -0.01];
    const path = (t: number): P3 =>
      t < 0.12
        ? between(start, top, t / 0.12)
        : t < 0.54
          ? between(top, elbow, (t - 0.12) / 0.42)
          : between(elbow, wrist, (t - 0.54) / 0.46);
    const frame = (t: number, rx: number, rz: number): { c: P3; u: P3; w: P3 } => {
      const a = path(Math.max(0, t - 0.09));
      const b = path(Math.min(1, t + 0.09));
      const d = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
      const front: P3 = [0, 0, 1];
      const u = unit(crossed(front, d));
      const f = unit(crossed(d, u));
      return {
        c: path(t),
        u: [u[0] * rx, u[1] * rx, u[2] * rx],
        w: [f[0] * rz, f[1] * rz, f[2] * rz],
      };
    };
    const skin = limbSkin(bones, [0.54, 1]);
    // Bare forearm.
    if (detail < 2) {
      w.tube(
        rows,
        sides,
        (t) => {
          const at = lerp(0.4, 1, t);
          const r = spline([[0.04], [0.041], [0.038], [0.03], [0.0245]], t)[0]!;
          return frame(at, r * 0.92, r);
        },
        (p, t, s) => dress(REGION.skin, () => skin(lerp(0.4, 1, t), 0.07))(p, t, s),
      );
    }
    // Sleeve, wide for robes.
    const end = outfit === 'robe' ? 0.92 : outfit === 'tunic' ? 0.7 : 0.94;
    const cuff = outfit === 'robe' ? 0.088 : outfit === 'tunic' ? 0.062 : 0.037;
    w.tube(
      rows,
      sides,
      (t) => {
        const at = lerp(0, detail === 2 ? 1 : end, t);
        const r = spline(
          [[0.034], [0.05], [0.0505], [0.048], [lerp(0.046, cuff, 0.4)], [cuff]],
          t,
        )[0]!;
        const drop = outfit === 'robe' ? smoothstep(0.55, 1, t) * 0.03 : 0;
        const f = frame(at, r, r * 1.05);
        return { ...f, c: [f.c[0], f.c[1] - drop, f.c[2] - drop * 0.8] };
      },
      (p, t, s) =>
        dress(
          REGION.main,
          () => {
            const k = skin(lerp(0, end, t), 0.07);
            const chest = smoothstep(0.1, 0, t);
            return chest > 0
              ? [B.chest, k[0], k[1], 1 - chest, 0, 0]
              : [k[0], k[1], k[2], k[3], k[4], outfit === 'robe' ? smoothstep(0.6, 1, t) * 0.5 : 0];
          },
          0.55,
        )(p, t, s),
    );
    if (detail === 2) continue;
    // Hand with relaxed fingers and a thumb.
    const down = unit([wrist[0] - elbow[0], wrist[1] - elbow[1], wrist[2] - elbow[2]]);
    const hand = rigid(bones[2]);
    const reach = 0.15;
    w.tube(
      detail === 0 ? 10 : 3,
      detail === 0 ? 12 : 5,
      (t) => {
        const [flat, wide, curl] = spline(
          [
            [0.02, 0.024, 0],
            [0.0175, 0.033, 0],
            [0.0165, 0.041, 0.002],
            [0.0145, 0.041, 0.006],
            [0.0115, 0.036, 0.016],
            [0.008, 0.026, 0.03],
            [0.0005, 0.0005, 0.036],
          ],
          t,
        ) as [number, number, number];
        const c: P3 = [
          wrist[0] + down[0] * reach * t - side * curl,
          wrist[1] + down[1] * reach * t,
          wrist[2] + down[2] * reach * t + 0.004,
        ];
        return { c, u: [Math.abs(flat), 0, 0], w: [0, 0, wide] };
      },
      dress(REGION.skin, () => hand),
    );
    if (detail === 0) {
      w.tube(
        5,
        7,
        (t) => {
          const r = spline([[0.012], [0.0125], [0.0115], [0.009], [0.0005]], t)[0]!;
          return {
            c: [
              wrist[0] + down[0] * (0.03 + 0.075 * t) - side * (0.006 + 0.016 * t),
              wrist[1] + down[1] * (0.03 + 0.075 * t),
              wrist[2] + 0.024 + 0.034 * Math.sin(t * 1.7),
            ],
            u: [r, 0, 0],
            w: [0, 0, r],
          };
        },
        dress(REGION.skin, () => hand),
      );
    }
  }
}

function legs(w: Weave, detail: number, outfit: Outfit): void {
  const rows = [16, 6, 3][detail]!;
  const sides = [14, 6, 4][detail]!;
  const wide = outfit === 'jacket' ? 0.024 : outfit === 'tunic' ? 0.008 : 0;
  for (const side of [1, -1]) {
    const names = (side === 1 ? ['thighL', 'shinL', 'footL'] : ['thighR', 'shinR', 'footR']) as [
      'thighL',
      'shinL',
      'footL',
    ];
    const bones = names.map(bone) as [number, number, number];
    const from: P3 = [0.078 * side, 0.94, 0];
    const knee = mirrored(JOINT.knee, side);
    const ankle = mirrored(JOINT.ankle, side);
    const start = outfit === 'robe' && detail > 0 ? 0.45 : 0;
    w.tube(
      rows,
      sides,
      (k) => {
        const t = lerp(start, 1, k);
        const c =
          t < 0.52 ? between(from, knee, t / 0.52) : between(knee, ankle, (t - 0.52) / 0.48);
        const [r, f] = spline(
          [
            [0.079, 0.084],
            [0.076, 0.083],
            [0.068, 0.076],
            [0.058 + wide * 0.6, 0.063 + wide * 0.6],
            [0.056 + wide, 0.062 + wide],
            [0.05 + wide, 0.054 + wide],
            [0.046 + wide * 1.3, 0.05 + wide * 1.3],
          ],
          t,
        ) as [number, number];
        return { c, u: [r, 0, 0], w: [0, 0, f] };
      },
      (p, k, s) =>
        dress(
          REGION.legs,
          () => {
            const t = lerp(start, 1, k);
            const bend = smoothstep(0.43, 0.61, t);
            const hip = smoothstep(0.16, 0, t) * 0.6;
            return hip > 0
              ? [bones[0], B.hips, bones[1], hip, 0, 0]
              : [bones[0], bones[1], bones[2], bend, 0, wide * smoothstep(0.7, 1, t) * 6];
          },
          0.84,
        )(p, k, s),
    );
    // Soft shoes with a slightly raised toe.
    const foot = rigid(bones[2]);
    w.tube(
      [12, 4, 2][detail]!,
      [12, 6, 4][detail]!,
      (t) => {
        const [z, half, height] = spline(
          [
            [-0.072, 0.0005, 0.0005],
            [-0.066, 0.026, 0.034],
            [-0.035, 0.036, 0.046],
            [0.01, 0.0385, 0.049],
            [0.06, 0.041, 0.037],
            [0.11, 0.0435, 0.028],
            [0.155, 0.036, 0.022],
            [0.182, 0.018, 0.014],
            [0.187, 0.0005, 0.0005],
          ],
          t,
        ) as [number, number, number];
        return {
          c: [
            ankle[0] + side * 0.004,
            Math.max(height, 0.012) + 0.002 + smoothstep(0.12, 0.19, z) * 0.012,
            ankle[2] + z,
          ],
          u: [-half, 0, 0],
          w: [0, height, 0],
        };
      },
      dress(REGION.leather, () => foot),
      0.86,
    );
  }
}

function head(w: Weave, detail: number): void {
  const inHead = rigid(B.head);
  w.grid(
    [34, 9, 5][detail]!,
    [36, 12, 6][detail]!,
    (t, s) => {
      // More rows and columns where the face is.
      const turn =
        detail === 0
          ? s - (Math.sin((s - 0.25) * 2 * TAU) * 0.036 + Math.sin((s - 0.25) * TAU) * 0.058)
          : s;
      const [x, y, z] = headPoint(t, turn);
      // The skull is a little smaller where hair covers it, so that it never looks through.
      const covered = Math.min(
        1,
        smoothstep(1.58, 1.65, y) * smoothstep(0.045, -0.01, z) + smoothstep(1.695, 1.725, y),
      );
      const k = 1 - 0.09 * covered;
      return [x * k, 1.62 + (y - 1.62) * (y > 1.62 ? k : 1), -0.005 + (z + 0.005) * k];
    },
    (p, t, s) => dress(REGION.face, () => inHead)(p, t, s),
    { closed: true },
  );
  lathe(
    w,
    [
      [1.535, 0.05, 0.05, 0.052, -0.006],
      [1.5, 0.05, 0.05, 0.053, -0.008],
      [1.46, 0.054, 0.053, 0.058, -0.012],
      [1.42, 0.07, 0.06, 0.066, -0.012],
    ],
    [5, 2, 1][detail]!,
    [16, 8, 4][detail]!,
    dress(REGION.skin, ([, y]) => [B.chest, B.head, B.head, smoothstep(1.43, 1.51, y), 0, 0]),
  );
  if (detail > 0) return;
  for (const side of [1, -1]) {
    w.block(
      [0.0755 * side, 1.606, -0.008],
      [0.009, 0.029, 0.017],
      dress(REGION.skin, () => inHead),
      3,
      0.9,
    );
  }
}

/** Everything that only some people wear. */
function extras(w: Weave, detail: number, outfit: Outfit): void {
  const flat = detail > 0 ? 0 : 1;
  hair(w, detail, {
    wear: WEAR.short,
    region: REGION.hair,
    front: 1.695,
    side: 1.625,
    back: 1.52,
    thick: 0.013,
    rough: 0.004,
  });
  hair(w, detail, {
    wear: WEAR.bob,
    region: REGION.hair,
    front: 1.69,
    side: 1.45,
    back: 1.36,
    thick: 0.018,
    rough: 0.004,
  });
  hair(w, detail, {
    wear: WEAR.bun,
    region: REGION.hair,
    front: 1.698,
    side: 1.62,
    back: 1.535,
    thick: 0.01,
    rough: 0.0025,
  });
  hair(w, detail, {
    wear: WEAR.curls,
    region: REGION.hair,
    front: 1.695,
    side: 1.57,
    back: 1.5,
    thick: 0.045,
    rough: 0.012,
  });
  hair(w, detail, {
    wear: WEAR.hood,
    region: REGION.second,
    front: 1.71,
    side: 1.41,
    back: 1.38,
    thick: 0.034,
    rough: 0,
  });
  const onHead = rigid(B.head);
  w.block(
    [0, 1.728, -0.085],
    [0.047, 0.044, 0.045],
    dress(REGION.hair, () => onHead, 0, WEAR.bun),
    [5, 2, 1][detail],
    0.95,
  );

  // Straw hat with a wide, slightly waved brim.
  w.grid(
    [9, 4, 3][detail]!,
    [32, 12, 6][detail]!,
    (t, s) => {
      const [r, y] = spline(
        [
          [0.0005, 1.795],
          [0.05, 1.792],
          [0.082, 1.775],
          [0.093, 1.735],
          [0.098, 1.698],
          [0.13, 1.69],
          [0.185, 1.682],
          [0.235, 1.668],
        ],
        t,
      ) as [number, number];
      const a = s * TAU;
      return [
        Math.cos(a) * r,
        y +
          0.008 * Math.sin(a * 2 + 1) * smoothstep(0.1, 0.23, r) +
          Math.sin(a) * -0.018 * (r / 0.23),
        Math.sin(a) * r * 1.03 - 0.005,
      ];
    },
    dress(REGION.straw, () => onHead, 0.2, WEAR.straw),
    { closed: true },
  );
  if (detail < 2) {
    w.grid(
      2,
      detail === 0 ? 28 : 10,
      (t, s) => [
        Math.cos(s * TAU) * (0.1 + 0.001 * t),
        1.727 - t * 0.024 - Math.sin(s * TAU) * 0.007,
        Math.sin(s * TAU) * 0.103 - 0.005,
      ],
      dress(REGION.trim, () => onHead, 0, WEAR.straw),
      { closed: true },
    );
  }

  // Cape, open in front.
  w.grid(
    [16, 6, 3][detail]!,
    [30, 10, 5][detail]!,
    (t, s) => {
      const open = lerp(0.36, 0.515, smoothstep(0.12, 0.42, t));
      const a = lerp(open, 1.5 - open, s) * TAU;
      const [y, rx, rz] = spline(
        [
          [1.47, 0.066, 0.07],
          [1.44, 0.105, 0.088],
          [1.405, 0.176, 0.108],
          [1.34, 0.226, 0.128],
          [1.2, 0.262, 0.15],
          [1.0, 0.284, 0.178],
          [0.82, 0.3, 0.21],
          [0.66, 0.315, 0.238],
        ],
        t,
      ) as [number, number, number];
      const back = Math.max(0, -Math.sin(a));
      const fold = 1 + 0.055 * t * Math.sin(a * 9 + 1) + 0.03 * t * Math.sin(a * 17);
      return [
        Math.cos(a) * rx * fold,
        y + (1 - back) * t * 0.1,
        Math.sin(a) * rz * fold - 0.012 - back * t * 0.03,
      ];
    },
    dress(
      REGION.second,
      ([x, y]) => [
        B.chest,
        x > 0 ? bone('armL') : bone('armR'),
        B.hips,
        smoothstep(0.12, 0.28, Math.abs(x)) * 0.3,
        smoothstep(1.1, 0.7, y) * 0.3,
        smoothstep(1.35, 0.7, y),
      ],
      0.85,
      WEAR.cape,
    ),
  );

  // Scarf with one loose end.
  w.tube(
    [24, 8, 5][detail]!,
    [9, 5, 3][detail]!,
    (t) => {
      const a = t * TAU + 1.2;
      const r = 0.024 + 0.005 * Math.sin(a * 5);
      const c: P3 = [
        Math.cos(a) * 0.072,
        1.468 + 0.012 * Math.sin(a + 2.4) - Math.max(0, Math.sin(a)) * 0.018,
        Math.sin(a) * 0.078 - 0.006,
      ];
      return { c, u: [Math.cos(a) * -r, 0, Math.sin(a) * -r], w: [0, r * 1.25, 0] };
    },
    dress(REGION.second, () => [B.chest, B.head, B.head, 0.2, 0, 0], 0, WEAR.scarf),
  );
  if (flat) {
    w.grid(
      9,
      5,
      (t, s) => [
        0.045 + (s - 0.5) * 0.075 * (1 + t * 0.25),
        1.45 - t * 0.38,
        0.098 + 0.035 * Math.sin(Math.min(1, t * 2.4) * 1.4) + 0.006 * Math.sin(s * 9 + t * 5),
      ],
      dress(REGION.second, (_, t) => [B.chest, B.chest, B.chest, 0, 0, t * 0.7], 0.38, WEAR.scarf),
    );
  }

  // Rucksack with a solar panel and a rolled blanket.
  const onBack = rigid(B.chest);
  if (detail < 2) {
    w.block(
      [0, 1.245, -0.175],
      [0.125, 0.165, 0.075],
      dress(REGION.leather, () => onBack, 0, WEAR.pack),
      [5, 2, 1][detail],
      0.5,
    );
    w.block(
      [0, 1.25, -0.252],
      [0.085, 0.1, 0.012],
      dress(REGION.trim, () => onBack, 0, WEAR.pack),
      [3, 1, 1][detail],
      0.35,
    );
    w.tube(
      detail === 0 ? 6 : 2,
      detail === 0 ? 12 : 6,
      (t) => ({
        c: [(t - 0.5) * 0.3, 1.44, -0.175],
        u: [0, 0, 0.048 * Math.sin(Math.min(1, Math.min(t, 1 - t) * 8 + 0.02) * 1.57)],
        w: [0, 0.048 * Math.sin(Math.min(1, Math.min(t, 1 - t) * 8 + 0.02) * 1.57), 0],
      }),
      dress(REGION.second, () => onBack, 0, WEAR.pack),
    );
  }

  // Basket below the left arm, full of fruit.
  if (detail < 2) {
    const atSide = rigid(B.chest);
    const c: P3 = [0.17, 0.985, 0.27];
    w.grid(
      detail === 0 ? 6 : 2,
      detail === 0 ? 22 : 8,
      (t, s) => {
        const r = lerp(0.125, 0.09, t ** 1.6);
        return [c[0] + Math.cos(s * TAU) * r * 1.25, c[1] - t * 0.13, c[2] + Math.sin(s * TAU) * r];
      },
      dress(REGION.straw, () => atSide, 0, WEAR.basket),
      { closed: true },
    );
    w.tube(
      detail === 0 ? 12 : 4,
      detail === 0 ? 6 : 3,
      (t) => {
        const a = t * Math.PI;
        const d: P3 = [Math.cos(a), Math.sin(a), 0];
        return {
          c: [c[0] + Math.cos(a) * 0.15, c[1] + Math.sin(a) * 0.155, c[2]],
          u: [d[0] * 0.009, d[1] * 0.009, 0],
          w: [0, 0, -0.012],
        };
      },
      dress(REGION.straw, () => atSide, 0, WEAR.basket),
    );
    for (let i = 0; i < (detail === 0 ? 7 : 3); i++) {
      const a = i * 2.4;
      const r = 0.075 * Math.sqrt(i / 7);
      w.block(
        [c[0] + Math.cos(a) * r * 1.3, c[1] + 0.012, c[2] + Math.sin(a) * r],
        [0.036, 0.034, 0.036],
        dress(
          i % 3 === 0 ? REGION.trim : i % 3 === 1 ? REGION.main : REGION.second,
          () => atSide,
          0,
          WEAR.basket,
        ),
        detail === 0 ? 3 : 1,
        1,
      );
    }
  }

  // Parasol, a flower of cloth.
  if (outfit !== 'jacket') {
    const held = rigid(B.prop);
    const [gx, gy, gz] = GRIP;
    if (detail < 2) {
      w.tube(
        detail === 0 ? 4 : 1,
        detail === 0 ? 7 : 3,
        (t) => ({ c: [gx, gy + 1.0 - t * 1.12, gz], u: [0.0085, 0, 0], w: [0, 0, 0.0085] }),
        dress(REGION.pale, () => held, 0, WEAR.parasol),
      );
    }
    w.grid(
      [8, 4, 2][detail]!,
      [40, 16, 8][detail]!,
      (t, s) => {
        const a = s * TAU;
        const rib = Math.abs(Math.cos(a * 4));
        const r = Math.sin(t * 1.35) * 0.6 * (1 - 0.1 * (1 - rib) * t);
        return [
          gx + Math.cos(a) * r,
          gy + 1.04 - (1 - Math.cos(t * 1.35)) * 0.36 - (1 - rib) * 0.03 * t,
          gz + Math.sin(a) * r,
        ];
      },
      dress(REGION.second, () => held, 0.62, WEAR.parasol),
      { closed: true },
    );
  }
}

/** A whole person. Detail 0 is for close views, 2 for the far end of a street. */
export function buildFigure(outfit: Outfit, detail: 0 | 1 | 2): WeaveMesh {
  const w = new Weave(LAYOUT);
  const { keys, hem, fold } = TOPS[outfit];
  head(w, detail);
  lathe(
    w,
    keys,
    [30, 11, 6][detail]!,
    [30, 12, 6][detail]!,
    dress(
      REGION.main,
      (p) => (outfit === 'jacket' ? (p[1] > 1 ? trunk(p) : skirt(p, 0.2)) : skirt(p, 1)),
      hem,
    ),
    (y, a) =>
      fold *
      smoothstep(1.02, 0.55, y) *
      (Math.sin(a * 8 + 0.7) * 0.6 + Math.sin(a * 13 + y * 4) * 0.4),
  );
  // Belt or sash.
  if (detail < 2) {
    lathe(
      w,
      [
        [1.082, 0.147, 0.103, 0.0915, 0],
        [1.075, 0.1505, 0.107, 0.095, 0],
        [1.045, 0.15, 0.106, 0.096, 0],
        [1.035, 0.147, 0.103, 0.093, 0],
      ],
      3,
      [30, 12, 6][detail]!,
      dress(outfit === 'jacket' ? REGION.leather : REGION.second, trunk),
    );
  }
  if (outfit === 'jacket') {
    // Apron of a gardener or craftsperson.
    w.grid(
      [12, 5, 3][detail]!,
      [12, 5, 3][detail]!,
      (t, s) => {
        const y = lerp(1.3, 0.62, t);
        const a = lerp(0.62, 2.52, s);
        const r = spline(
          [
            [0.172, 0.121],
            [0.158, 0.118],
            [0.162, 0.121],
            [0.19, 0.143],
            [0.207, 0.165],
            [0.214, 0.18],
          ],
          t,
        ) as [number, number];
        return [Math.cos(a) * r[0], y, Math.sin(a) * r[1]];
      },
      dress(REGION.second, (p) => (p[1] > 1 ? trunk(p) : skirt(p, 0.6)), 0.68, WEAR.apron),
    );
  }
  arms(w, detail, outfit);
  if (!(outfit === 'robe' && detail === 2)) legs(w, detail, outfit);
  extras(w, detail, outfit);
  return w.build();
}
