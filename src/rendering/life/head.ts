import { clamp, lerp, smoothstep } from '../../world/random.ts';
import { B, rigid, TAU, torso, type Body } from './body.ts';
import type { Paint, Pieces, Skin } from './pieces.ts';
import { REGION } from './region.ts';
import { spline, type P3 } from './weave.ts';

/** What makes a face. Most values are about 0 for a plain face and between -1 and 1. */
export interface Face {
  jaw: number;
  chin: number;
  cheek: number;
  /** Fat of the cheeks. Negative values are hollow. */
  full: number;
  noseWide: number;
  noseLong: number;
  noseHigh: number;
  lips: number;
  mouth: number;
  brow: number;
  /** Height of the opening of the eye in metres. */
  open: number;
  tilt: number;
  eye: number;
  /** Thickness, height and arch of the brows. */
  brows: readonly [thick: number, high: number, arch: number];
  lashes: number;
  blush: number;
  old: number;
}

const plain: Face = {
  jaw: 0,
  chin: 0,
  cheek: 0,
  full: 0,
  noseWide: 0,
  noseLong: 0,
  noseHigh: 0,
  lips: 0,
  mouth: 0,
  brow: 0,
  open: 0.0104,
  tilt: 0,
  eye: 1,
  brows: [1, 0, 0.5],
  lashes: 0,
  blush: 0.5,
  old: 0,
};
const woman: Partial<Face> = {
  jaw: -0.6,
  brow: -0.6,
  lips: 0.7,
  noseWide: -0.3,
  noseHigh: -0.2,
  open: 0.0114,
  eye: 1.05,
  brows: [0.75, 0.2, 0.9],
  lashes: 1,
  blush: 0.8,
  chin: -0.3,
};
const man: Partial<Face> = {
  jaw: 0.55,
  brow: 0.7,
  lips: -0.1,
  noseWide: 0.25,
  noseHigh: 0.25,
  open: 0.0096,
  eye: 0.98,
  brows: [1.35, -0.25, 0.25],
  chin: 0.5,
  blush: 0.3,
};
const child: Partial<Face> = {
  jaw: -0.7,
  chin: -0.9,
  full: 1.1,
  cheek: -0.4,
  noseWide: -0.2,
  noseLong: -1.2,
  noseHigh: -0.7,
  lips: 0.3,
  mouth: -0.5,
  brow: -1,
  open: 0.0128,
  eye: 1.17,
  brows: [0.6, 0.4, 0.5],
  blush: 1.3,
};

/** In the order of `FACE` in `world/life/people.ts`. */
export const FACES: readonly Face[] = [
  { ...plain, ...woman },
  { ...plain, ...woman, jaw: -0.2, full: 0.7, noseWide: 0.5, lips: 1.1, cheek: 0.2 },
  { ...plain, ...woman, cheek: 0.9, full: -0.5, noseHigh: 0.3, tilt: 0.7, mouth: 0.4, lips: 0.5 },
  { ...plain, ...woman, jaw: 0.1, chin: 0.3, noseLong: 0.6, noseHigh: 0.5, brows: [1.1, 0, 0.6] },
  {
    ...plain,
    ...woman,
    full: 0.3,
    noseLong: -0.5,
    noseWide: 0.9,
    lips: 1.3,
    tilt: 0.4,
    open: 0.0106,
  },
  { ...plain, ...man },
  { ...plain, ...man, jaw: 1.1, chin: 0.9, noseWide: 0.6, brows: [1.6, -0.3, 0.1], full: 0.2 },
  { ...plain, ...man, jaw: 0.1, cheek: 0.7, full: -0.8, noseLong: 0.8, noseHigh: 0.7, mouth: 0.2 },
  { ...plain, ...man, jaw: 0.6, full: 0.8, noseWide: 1.1, lips: 0.9, noseLong: -0.2, open: 0.0102 },
  {
    ...plain,
    ...man,
    jaw: 0.3,
    tilt: 0.6,
    cheek: 0.5,
    noseHigh: -0.3,
    noseWide: 0.4,
    open: 0.0088,
  },
  { ...plain, lips: 0.4, cheek: 0.4, brows: [1.1, 0, 0.5], lashes: 0.5 },
  { ...plain, lips: 0.6, noseWide: 0.6, full: 0.4, jaw: -0.1, tilt: 0.3, lashes: 0.4 },
  {
    ...plain,
    ...woman,
    old: 1,
    full: 0.4,
    lips: 0,
    lashes: 0.3,
    noseLong: 0.4,
    open: 0.0092,
    eye: 0.98,
  },
  {
    ...plain,
    ...woman,
    old: 0.85,
    full: -0.4,
    cheek: 0.6,
    lips: 0.1,
    lashes: 0.2,
    open: 0.0096,
    eye: 0.98,
  },
  {
    ...plain,
    ...man,
    old: 1,
    full: -0.3,
    noseLong: 0.7,
    noseWide: 0.6,
    brows: [1.7, -0.1, 0.2],
    open: 0.0084,
  },
  {
    ...plain,
    ...man,
    old: 0.9,
    full: 0.8,
    jaw: 0.3,
    noseWide: 0.8,
    brows: [1.5, 0, 0.4],
    open: 0.0088,
  },
  { ...plain, ...child },
  { ...plain, ...child, noseWide: 0.4, lips: 0.8, brows: [0.8, 0.3, 0.4] },
  { ...plain, ...child, full: 0.7, noseLong: -0.7, tilt: 0.4, open: 0.0118, chin: -0.5 },
];

/** Height, half width, reach to the front and back, centre. Dense around the face. */
const HEAD: readonly (readonly number[])[] = [
  [1.757, 0.0005, 0.0005, 0.0005, -0.012],
  [1.754, 0.021, 0.021, 0.026, -0.012],
  [1.743, 0.0445, 0.047, 0.056, -0.011],
  [1.724, 0.0625, 0.0695, 0.079, -0.009],
  [1.702, 0.0725, 0.083, 0.0925, -0.008],
  [1.682, 0.0762, 0.089, 0.098, -0.007],
  [1.664, 0.0768, 0.0915, 0.0995, -0.006],
  [1.647, 0.0762, 0.0922, 0.0985, -0.005],
  [1.632, 0.0752, 0.0912, 0.0962, -0.004],
  [1.617, 0.0743, 0.09, 0.0925, -0.003],
  [1.603, 0.0732, 0.0892, 0.0875, -0.002],
  [1.59, 0.0715, 0.0886, 0.0815, -0.001],
  [1.578, 0.069, 0.0882, 0.0755, 0],
  [1.567, 0.0662, 0.0878, 0.0705, 0.001],
  [1.556, 0.063, 0.087, 0.0665, 0.002],
  [1.545, 0.0592, 0.0858, 0.063, 0.003],
  [1.534, 0.0545, 0.0838, 0.0605, 0.004],
  [1.524, 0.0485, 0.08, 0.0585, 0.005],
  [1.515, 0.0425, 0.071, 0.057, 0.005],
  [1.508, 0.039, 0.056, 0.0555, 0.003],
  [1.5, 0.036, 0.04, 0.0535, 0],
  [1.488, 0.033, 0.034, 0.049, -0.004],
];

export const EYE = { x: 0.0318, y: 1.6235, z: 0.0655 };
/** Half axes of an eyeball. It is a little wider than a ball, because lids cover only a part. */
const BALL: P3 = [0.0166, 0.0138, 0.0128];

const bell = (value: number, width: number): number => Math.exp(-((value / width) ** 2));

/** Outline of the head at a height, without the face. */
export function skull(y: number): { rx: number; rf: number; rb: number; cz: number } {
  let k = 0;
  while (k < HEAD.length - 2 && HEAD[k + 1]![0]! > y) k++;
  const a = HEAD[k]!;
  const b = HEAD[k + 1]!;
  const t = clamp((a[0]! - y) / (a[0]! - b[0]!), 0, 1);
  // The crown is round, so its outline grows with the square root of the depth.
  const f = k < 3 ? Math.sqrt(t) * (1 - t) + t * t : t;
  return {
    rx: lerp(a[1]!, b[1]!, f),
    rf: lerp(a[2]!, b[2]!, f),
    rb: lerp(a[3]!, b[3]!, f),
    cz: lerp(a[4]!, b[4]!, t),
  };
}

interface FacePoint {
  p: P3;
  lips: number;
  /** Height above the line of the mouth, 0 on it and at least 1 outside of the lips. */
  mouth: number;
  /** Where a beard would grow. */
  beard: number;
  shade: number;
}

/** Moves a point of the plain head to where the face is, and tells what the skin is like there. */
export function sculpt(face: Face, x0: number, y0: number, z0: number): FacePoint {
  const front = smoothstep(-0.02, 0.035, z0);
  let x = x0;
  let y = y0;
  let z = z0;
  const side = Math.abs(x0);
  // Jaw and cheeks.
  const low = smoothstep(1.62, 1.55, y0);
  const wide =
    1 + low * (0.075 * face.jaw + 0.05 * face.full) + 0.035 * face.cheek * bell(y0 - 1.605, 0.022);
  x *= wide;
  y -= smoothstep(1.58, 1.525, y0) * front * 0.0045 * (face.chin + 0.5 * face.jaw);
  let shade = 1;
  let lips = 0;
  if (front <= 0) return { p: [x, y, z], lips, mouth: 1, beard: 0, shade: 1 };
  const push = (amount: number): void => {
    z += amount * front;
  };
  // A forehead is flatter than an ellipse, and the temples lie deeper.
  push(0.004 * bell(side - 0.04, 0.02) * bell(y0 - 1.685, 0.03));
  push(0.0045 * (0.5 + 0.5 * face.brow) * bell(side - 0.031, 0.02) * bell(y0 - 1.6485, 0.0085));
  push(-0.0025 * bell(x, 0.009) * bell(y0 - 1.645, 0.008));
  // Eye sockets.
  const deep = 0.0125 + 0.002 * face.brow;
  push(-deep * bell(side - 0.0325, 0.0155) * bell(y0 - 1.6255, 0.0135));
  push(-0.006 * bell(side - 0.0155, 0.0065) * bell(y0 - 1.6275, 0.013));
  shade -= 0.42 * bell(side - 0.0185, 0.0075) * bell(y0 - 1.629, 0.011);
  shade -= 0.2 * bell(side - 0.032, 0.017) * bell(y0 - 1.6345, 0.0085);
  // Cheekbones and the soft part below them.
  push((0.0045 + 0.0022 * face.cheek) * bell(side - 0.044, 0.018) * bell(y0 - 1.6045, 0.0145));
  push((-0.0015 + 0.0052 * face.full) * bell(side - 0.041, 0.018) * bell(y0 - 1.572, 0.02));
  // Nose: the ridge, the tip and the wings.
  const tip = 1.5985 - 0.0032 * face.noseLong;
  const root = 1.643;
  const along = clamp((root - y0) / (root - tip), 0, 1);
  const under = smoothstep(tip - 0.0125, tip - 0.002, y0);
  const height =
    (0.0045 * smoothstep(0, 0.25, along) + 0.0152 * along ** 1.35) * (1 + 0.16 * face.noseHigh);
  const narrow = (0.0062 + 0.0026 * along ** 2) * (1 + 0.16 * face.noseWide);
  if (y0 < root) push(height * under * bell(x, narrow * 1.35));
  const wing = 0.0118 * (1 + 0.2 * face.noseWide);
  push(0.0085 * bell(side - wing, 0.0058) * bell(y0 - (tip - 0.0052), 0.0068));
  push(-0.0035 * bell(side - 0.0195, 0.005) * bell(y0 - (tip - 0.004), 0.009));
  shade -=
    0.95 *
    bell(side - 0.0062 * (1 + 0.2 * face.noseWide), 0.0036) *
    bell(y0 - (tip - 0.0118), 0.0026);
  shade -= 0.34 * bell(side - 0.0185, 0.0035) * bell(y0 - (tip - 0.006), 0.006);
  shade -= 0.26 * bell(x, 0.014) * bell(y0 - (tip - 0.0145), 0.0035);
  // Mouth.
  const half = 0.0232 * (1 + 0.1 * face.mouth);
  const across = side / half;
  const smile = 0.0034 * across ** 2.2;
  const line = 1.5628 + Math.min(smile, 0.0055);
  const inside = smoothstep(1.06, 0.82, across);
  const full = 1 + 0.26 * face.lips - 0.25 * face.old;
  const upper = (0.0072 * (1 - 0.72 * across ** 2) - 0.0011 * bell(x, 0.0038)) * full;
  const lower = 0.0088 * (1 - 0.8 * across ** 2) * full;
  const above = (y0 - line) / Math.max(upper, 0.0012);
  const below = (line - y0) / Math.max(lower, 0.0012);
  push(0.0032 * bell(x, 0.024) * bell(y0 - 1.5645, 0.0165));
  if (inside > 0) {
    if (above >= 0)
      push(inside * 0.0036 * full * Math.sin(Math.PI * clamp(above * 0.8 + 0.12, 0, 1)));
    else push(inside * 0.0046 * full * Math.sin(Math.PI * clamp(below * 0.75 + 0.1, 0, 1)));
    lips = inside * (above >= 0 ? smoothstep(1.12, 0.86, above) : smoothstep(1.12, 0.84, below));
    push(-0.0032 * bell(y0 - line, 0.002) * smoothstep(1.12, 0.9, across));
  }
  push(-0.0022 * bell(side - half * 1.1, 0.0045) * bell(y0 - (line + 0.001), 0.006));
  shade -= 0.3 * bell(side - half * 1.08, 0.0032) * bell(y0 - line, 0.0035);
  push(-0.0016 * bell(x, 0.0035) * bell(y0 - 1.5755, 0.0045));
  push(-0.0036 * bell(x, 0.018) * bell(y0 - 1.5462, 0.0048));
  shade -= 0.22 * bell(x, 0.015) * bell(y0 - 1.5475, 0.004);
  push((0.0042 + 0.0028 * face.chin) * bell(x, 0.0165) * bell(y0 - 1.5325, 0.0105));
  push(-0.0012 * Math.max(0, face.chin) * bell(x, 0.0025) * bell(y0 - 1.532, 0.008));
  // Lines of a long life.
  const { old } = face;
  if (old > 0) {
    const foldX = lerp(0.0205, 0.031, clamp((1.592 - y0) / 0.036, 0, 1));
    const fold =
      bell(side - foldX, 0.0028) * smoothstep(1.597, 1.586, y0) * smoothstep(1.546, 1.558, y0);
    push(
      old * (0.0026 * bell(side - foldX - 0.007, 0.006) * bell(y0 - 1.577, 0.014) - 0.0026 * fold),
    );
    shade -= 0.42 * old * fold;
    const bag =
      bell(side - 0.032, 0.0125) *
      bell(y0 - (1.6095 + 0.0035 * ((side - 0.032) / 0.013) ** 2), 0.0021);
    push(-0.0012 * old * bag);
    shade -= 0.24 * old * bag;
    const jowl = bell(side - 0.047, 0.012) * bell(y0 - 1.54, 0.01);
    push(0.0028 * old * jowl);
    x += Math.sign(x) * 0.0025 * old * jowl;
  }
  shade -= 0.3 * smoothstep(1.522, 1.506, y0);
  const mouth = Math.min(1, Math.max(Math.abs(y0 - line) / 0.01, smoothstep(0.92, 1.12, across)));
  const cheeks = lerp(1.592, 1.562, bell(side - 0.034, 0.02));
  const grows =
    smoothstep(cheeks + 0.006, cheeks - 0.01, y0) *
    (1 - lips) *
    smoothstep(1.0, 0.9, bell(x, 0.01) * bell(y0 - 1.5505, 0.0035) * 0.5);
  return { p: [x, y, z], lips, mouth, beard: grows * front, shade };
}

/** Point on the bare head: `t` runs from the crown to the neck, `a` is 0 on the left side. */
export function headPoint(face: Face, t: number, a: number): FacePoint {
  const [y, rx, rf, rb, cz] = spline(HEAD, t) as [number, number, number, number, number];
  const c = Math.cos(a);
  const s = Math.sin(a);
  // Seen from above, a face is flatter than an ellipse.
  const flat = s > 0 ? lerp(1, 0.9, smoothstep(1.52, 1.57, y) * smoothstep(1.74, 1.68, y)) : 1;
  const x = Math.sign(c) * Math.abs(c) ** flat * rx;
  const z = cz + Math.sign(s) * Math.abs(s) ** flat * (s > 0 ? rf : rb);
  return sculpt(face, x, y, z);
}

const inHead = rigid(B.head);

/** Turns most of the columns to the face. */
const towardsFace = (s: number): number => {
  const d = s - 0.25;
  return (s - (Math.sin(d * 2 * TAU) * 0.026 + Math.sin(d * TAU) * 0.082)) * TAU;
};

/** Most of the rows lie between brows and chin. */
const towardsMouth = (t: number): number => {
  const last = HEAD.length - 1;
  if (t < 0.17) return ((t / 0.17) * 6) / last;
  if (t < 0.92) return (6 + ((t - 0.17) / 0.75) * 12) / last;
  return (18 + ((t - 0.92) / 0.08) * (last - 18)) / last;
};

/** Head with eyes, lids, brows and ears. `lod` 0 is for portraits, 3 for the end of a street. */
export function buildHead(w: Pieces, face: Face, lod: number): void {
  const rows = [80, 40, 8, 8][lod]!;
  const columns = [72, 32, 12, 8][lod]!;
  const at = (t: number, s: number): FacePoint =>
    lod < 2 ? headPoint(face, towardsMouth(t), towardsFace(s)) : headPoint(face, t, s * TAU);
  w.grid(
    rows,
    columns,
    (t, s) => at(t, s).p,
    (_, t, s) => {
      const { lips, mouth, beard, shade } = at(t, s);
      return {
        skin: inHead,
        region: REGION.face,
        u: lips,
        v: mouth,
        edge: beard,
        shade,
        fold: face.old,
      };
    },
    { closed: true },
  );
  if (lod > 2) return;
  buildEyes(w, face, lod);
  if (lod > 1) return;
  w.both(() => ear(w, lod, face));
}

function buildEyes(w: Pieces, face: Face, lod: number): void {
  const ball = BALL.map((v) => v * face.eye) as P3;
  const rise = 0.0016 * face.tilt;
  if (lod === 2) {
    // From far away dark eyes and brows are enough to read a face.
    w.both(() => {
      w.grid(
        4,
        4,
        (t, s) => [
          EYE.x + (0.5 - s) * 0.026,
          EYE.y + (0.5 - t) * 0.013,
          EYE.z + 0.0145 - Math.abs(s - 0.5) * 0.004,
        ],
        (_, t, s) => ({
          skin: inHead,
          region: REGION.eye,
          u: (0.5 - s) * 1.4,
          v: (0.5 - t) * 0.9,
          shade: 0.7,
        }),
      );
    });
    return;
  }
  w.both(() => {
    const on = (h: number, v: number, r: number): P3 => {
      // `h` and `v` are angles from the middle of the eyeball.
      const x = Math.sin(h) * Math.cos(v);
      const y = Math.sin(v);
      const z = Math.cos(h) * Math.cos(v);
      return [
        EYE.x + x * ball[0] * r,
        EYE.y + y * ball[1] * r + rise * x * 1.4,
        EYE.z + z * ball[2] * r,
      ];
    };
    w.grid(
      8,
      lod === 0 ? 16 : 8,
      (t, s) => on(lerp(1.35, -1.35, s), lerp(1.05, -1.05, t), 1),
      (p) => {
        const v = (p[1] - EYE.y) / ball[1];
        return {
          skin: inHead,
          region: REGION.eye,
          u: (p[0] - EYE.x) / ball[0],
          v,
          // The upper lid shades the eye.
          shade:
            0.96 -
            0.5 * smoothstep(0.12, 0.42, v) -
            0.12 * smoothstep(0.55, 0.95, Math.abs((p[0] - EYE.x) / ball[0])),
        };
      },
    );
    const wide = 1.08;
    const opening = face.open / (2 * BALL[1]);
    // The upper lid is highest a little closer to the nose, the lower one further outside.
    const upper = (h: number): number => {
      const k = clamp(h / wide, -1, 1);
      return (
        0.02 + Math.asin(opening) * 1.16 * Math.max(0, 1 - Math.abs(k + 0.12 * (1 - k * k)) ** 2.3)
      );
    };
    const lower = (h: number): number => {
      const k = clamp(h / wide, -1, 1);
      return (
        0.02 - Math.asin(opening) * 0.92 * Math.max(0, 1 - Math.abs(k - 0.14 * (1 - k * k)) ** 2.1)
      );
    };
    const paintLid =
      (margin: (h: number) => number, isUpper: boolean): Paint =>
      (p, t, s) => {
        const h = lerp(1.4, -1.4, s);
        const closed = lerp(margin(h), lower(h) + 0.03, 1);
        const now = p;
        // How the lid moves when the eye closes.
        const v = lerp(margin(h), 1.25, t);
        const to = isUpper ? on(h, lerp(closed, 1.25, t), 1.09) : now;
        const from = isUpper ? on(h, v, 1.09) : now;
        return {
          skin: inHead,
          region: REGION.lid,
          u: isUpper ? to[1] - from[1] : 0,
          v: isUpper ? to[2] - from[2] : 0,
          edge: isUpper ? t * 0.012 + 0.0001 : 0.004 + t * 0.012,
          shade: isUpper ? 1 - 0.34 * bell(t - 0.52, 0.16) : 0.94,
          fold: face.lashes,
        };
      };
    // Lids are thick: the first row lies on the eyeball, the next ones above it.
    const shell = (t: number): number =>
      t < 0.01
        ? 1.0
        : t < 0.2
          ? 1.085
          : 1.09 + 0.035 * bell(t - 0.35, 0.16) - 0.02 * bell(t - 0.58, 0.1);
    w.grid(
      8,
      lod === 0 ? 16 : 8,
      (t, s) => {
        const h = lerp(1.4, -1.4, s);
        return on(h, lerp(upper(h), 1.25, t), shell(t));
      },
      paintLid(upper, true),
      { flip: true },
    );
    w.grid(
      8,
      lod === 0 ? 16 : 8,
      (t, s) => {
        const h = lerp(1.4, -1.4, s);
        return on(h, lerp(lower(h), -1.2, t), t < 0.01 ? 1.0 : 1.05 - 0.06 * t);
      },
      paintLid(lower, false),
    );
    brow(w, face, lod);
    if (lod === 0 && face.lashes > 0.25) {
      // Lashes, a thin dark fan along the upper lid.
      w.grid(
        8,
        16,
        (t, s) => {
          const h = lerp(1.12, -1.0, s);
          const out =
            t *
            (0.1 + 0.14 * smoothstep(-0.2, 1, h)) *
            face.lashes *
            (0.8 + 0.2 * Math.cos(s * 16 * Math.PI));
          return on(h * (1 + out * 0.35), upper(h) + 0.02 + out * 0.55 * t, 1.07 + out);
        },
        (_, _t, s) => {
          const h = lerp(1.12, -1.0, s);
          const to = on(h, lower(h) + 0.02, 1.09);
          const from = on(h, upper(h), 1.09);
          return {
            skin: inHead,
            region: REGION.lid,
            u: to[1] - from[1],
            v: to[2] - from[2],
            edge: 0,
            shade: 0.3,
            fold: 1,
          };
        },
        { flip: true },
      );
    }
  });
}

function brow(w: Pieces, face: Face, lod: number): void {
  const [thick, high, arch] = face.brows;
  w.grid(
    8,
    lod === 0 ? 16 : 8,
    (t, s) => {
      const x = lerp(0.0525, 0.0115, s);
      const k = 1 - s;
      const middle =
        1.6462 +
        0.003 * high +
        (0.0042 * arch + 0.0015) * Math.sin(clamp(k * 1.25, 0, 1.2) * 2.05) -
        0.0035 * k * k;
      const half =
        0.0034 *
          thick *
          smoothstep(0, 0.2, s) *
          (0.5 + 0.5 * smoothstep(1, 0.35, k)) *
          (0.55 + 0.45 * smoothstep(1, 0.86, s)) +
        0.0004;
      const y = middle + lerp(half, -half, t);
      return onFace(
        face,
        x,
        y,
        0.0012 * Math.sin(Math.PI * t) + 0.0004 + 0.0008 * thick * Math.sin(Math.PI * t),
      );
    },
    (_, t, s) => ({
      skin: inHead,
      region: REGION.beard,
      u: s * 0.05,
      v: t * 0.02,
      edge:
        0.012 *
        Math.min(1, Math.sin(Math.PI * t) * 1.5) *
        smoothstep(0, 0.2, s) *
        smoothstep(1, 0.84, s),
      shade: 0.85,
    }),
  );
}

/** Point of the face at a place seen from the front, moved out by `grow`. */
export function onFace(face: Face, x: number, y: number, grow: number): P3 {
  const { rx, rf, cz } = skull(y);
  const flat = lerp(1, 0.9, smoothstep(1.52, 1.57, y) * smoothstep(1.74, 1.68, y));
  const c = clamp(Math.abs(x) / rx, 0, 1) ** (1 / flat);
  const s = Math.sqrt(1 - c * c);
  const { p } = sculpt(face, x, y, cz + s ** flat * rf);
  return [p[0] + Math.sign(x) * c * grow, p[1], p[2] + s * grow];
}

/** An ear with a rim, a bowl and a lobe. */
function ear(w: Pieces, lod: number, face: Face): void {
  const size = 1 + 0.12 * face.old + (face.eye > 1.1 ? 0.06 : 0);
  w.grid(
    8,
    lod === 0 ? 24 : 16,
    (t, s) => {
      const a = s * TAU;
      const up = Math.cos(a);
      const back = Math.sin(a);
      const r = Math.min(t * 1.12, 1);
      const lobe = smoothstep(-0.35, -1, up);
      const wide = back > 0 ? lerp(0.0205, 0.0125, lobe) : 0.0085;
      const y = 1.6165 + up * 0.0315 * size * r;
      const z = -0.006 - back * wide * size * r - up * 0.0055 * r;
      const rim = smoothstep(-0.6, 0.35, back + 0.25);
      const bowl = -0.0055 * bell(r - 0.28, 0.3) * (1 - lobe);
      const inner = 0.0034 * bell(r - 0.62, 0.1) * rim;
      const helix = 0.0052 * bell(r - 0.92, 0.1) * rim - (t > 0.93 ? 0.005 : 0);
      const out = 0.0755 + 0.0125 * r * smoothstep(-0.4, 0.9, back) + bowl + inner + helix;
      return [out - 0.0045 * smoothstep(1.6, 1.66, y) - 0.004 * smoothstep(1.605, 1.58, y), y, z];
    },
    (_, t, s) => {
      const lobe = smoothstep(-0.35, -1, Math.cos(s * TAU));
      return {
        skin: inHead,
        region: REGION.face,
        u: 0,
        v: 1,
        edge: 0,
        shade:
          1 - 0.62 * bell(t - 0.22, 0.2) * (1 - lobe) - 0.28 * bell(t - 0.7, 0.07) * (1 - lobe),
      };
    },
    { closed: true },
  );
}

/** Neck and the skin that shows in a low neckline. */
export function buildNeck(w: Pieces, body: Body, lod: number, old: number): void {
  const skin = ([, y]: P3): Skin => [B.chest, B.head, B.head, smoothstep(1.43, 1.51, y), 0, 0];
  w.grid(
    [24, 16, 4, 4][lod]!,
    [32, 24, 8, 4][lod]!,
    (t, s) => {
      const a = s * TAU + (Math.PI * 3) / 2;
      const y = lerp(1.56, 1.27, t ** 1.1);
      const front = Math.sin(a);
      if (y < 1.45) {
        // The shoulders are hidden in the arms or sleeves.
        const p = torso(body, y, a, 0, 0, true);
        // Collarbones and the small hollow between them.
        const side = Math.abs(p[0]);
        const bar =
          bell(y - (1.417 + side * 0.12), 0.0075) *
          smoothstep(0.012, 0.03, side) *
          smoothstep(0.13, 0.09, side);
        if (front > 0) p[2] += 0.0048 * bar - 0.004 * bell(p[0], 0.012) * bell(y - 1.426, 0.012);
        return p;
      }
      const base = torso(body, 1.45, a, 0);
      const k = smoothstep(1.45, 1.5, y);
      const slim = Math.abs(torso(body, 1.485, 0, 0)[0]) * 0.985;
      // The two long muscles from the ears to the collarbones.
      const cord =
        0.0028 * bell(Math.abs(Math.cos(a)) - lerp(0.72, 0.3, 1 - k), 0.2) * (front > 0 ? 1 : 0);
      const apple =
        front > 0 ? 0.0035 * body.muscle * bell(Math.cos(a), 0.2) * bell(y - 1.488, 0.009) : 0;
      const lean = -0.012 + 0.006 * k;
      // The upper end is hidden in the head.
      const wide = slim * (1 - 0.34 * smoothstep(1.505, 1.56, y));
      const neck: P3 = [
        Math.cos(a) * (wide + cord),
        y,
        lean + front * (wide * 1.02 + cord + apple),
      ];
      return [lerp(base[0], neck[0], k), y, lerp(base[2], neck[2], k)];
    },
    (p, t, s) => {
      const front = Math.sin(s * TAU + (Math.PI * 3) / 2);
      return {
        skin: skin(p),
        region: REGION.skin,
        u: s * 0.4,
        v: p[1],
        shade:
          1 -
          0.52 * smoothstep(1.475, 1.525, p[1]) * (0.5 + 0.5 * front) -
          0.15 * old * bell(((t * 9) % 1) - 0.5, 0.2),
      };
    },
    { closed: true },
  );
}

/** A beard is a shell over the lower face. Its colour fades into the skin along the edges. */
export function buildBeard(
  w: Pieces,
  face: Face,
  kind: 'moustache' | 'goatee' | 'short' | 'full',
  lod: number,
): void {
  if (kind !== 'moustache') {
    const thick = { goatee: 0.0056, short: 0.0052, full: 0.013 }[kind];
    const reach = kind === 'goatee' ? 0.6 : 1.72;
    const long = kind === 'full' ? 0.034 : kind === 'goatee' ? 0.009 : 0.003;
    const point = (t: number, s: number): { p: P3; edge: number } => {
      const a = Math.PI / 2 + lerp(-reach, reach, s);
      const off = Math.abs(a - Math.PI / 2) / 1.72;
      const line =
        kind === 'goatee'
          ? 1.557
          : lerp(1.5655, 1.612, smoothstep(0.3, 1, off)) - 0.006 * bell(off - 0.42, 0.14);
      const end = lerp(1.516, 1.538, smoothstep(0.35, 1, off));
      const y = lerp(line, end, Math.min(1, t * 1.25));
      const { rx, rf, rb, cz } = skull(y);
      const c = Math.cos(a);
      const d = Math.sin(a);
      const at = sculpt(face, c * rx, y, cz + d * (d > 0 ? rf : rb));
      const tuck = Math.max(0, t - 0.8) / 0.2;
      const middle = Math.max(at.lips * 1.4, bell(at.p[0], 0.012) * bell(y - 1.5535, 0.004));
      const mouth = clamp(1 - middle, 0, 1) * (1 - bell(at.p[0], 0.022) * bell(y - 1.564, 0.006));
      const rough = 1 + 0.14 * Math.sin(a * 23 + y * 160) * Math.sin(a * 41 - y * 90);
      const from =
        Math.min(1, t * 5) *
        smoothstep(0, kind === 'goatee' ? 0.32 : 0.1, Math.min(s, 1 - s)) *
        mouth;
      const grow = -0.0012 + thick * rough * Math.sqrt(from) * (1 - tuck) * lerp(1, 0.6, off);
      const drop =
        long * bell(at.p[0], 0.034) * smoothstep(0.3, 0.85, t) * (0.85 + 0.15 * Math.cos(a * 30));
      const p: P3 = [
        at.p[0] + c * grow,
        at.p[1] - drop - tuck * 0.002,
        at.p[2] + d * grow - tuck * 0.024 * d,
      ];
      return { p, edge: 0.014 * from * (1 - 0.3 * tuck) };
    };
    w.grid(
      [24, 16, 4, 4][lod]!,
      [48, 24, 8, 4][lod]!,
      (t, s) => point(t, s).p,
      (_, t, s) => ({
        skin: inHead,
        region: REGION.beard,
        u: s * 0.28,
        v: t * 0.07,
        edge: point(t, s).edge,
        shade: 1 - 0.3 * t,
      }),
    );
  }
  if (lod > 2) return;
  const wide = kind === 'moustache' ? 0.031 : 0.026;
  w.grid(
    8,
    [24, 16, 4, 4][lod]!,
    (t, s) => {
      const x = lerp(wide, -wide, s);
      const k = Math.abs(x) / wide;
      const middle =
        1.5735 - 0.009 * k ** 1.7 + (kind === 'moustache' ? 0.004 * smoothstep(0.8, 1, k) : 0);
      const half = 0.0052 * (1 - 0.75 * k ** 3) * (1 - 0.35 * bell(x, 0.0025));
      const y = middle + lerp(half, -half, t);
      return onFace(
        face,
        x,
        y,
        -0.0006 + 0.0048 * Math.sin(Math.PI * t) ** 0.6 * (1 - 0.6 * k ** 2),
      );
    },
    (_, t, s) => ({
      skin: inHead,
      region: REGION.beard,
      u: s * 0.06 + t * 0.012 * Math.sign(s - 0.5),
      v: t * 0.02,
      edge:
        0.014 * Math.min(1, Math.sin(Math.PI * t) * 1.6) * smoothstep(0, 0.12, Math.min(s, 1 - s)),
      shade: 0.9,
    }),
  );
}
