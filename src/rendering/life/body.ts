import { bone, JOINT } from '../../world/life/poses.ts';
import { SHOULDER_SHIFT, type BodyName } from '../../world/life/people.ts';
import { clamp, lerp, smoothstep } from '../../world/random.ts';
import type { Skin } from './pieces.ts';
import type { P3 } from './weave.ts';

export const TAU = Math.PI * 2;
export const B = {
  hips: bone('hips'),
  chest: bone('chest'),
  head: bone('head'),
  prop: bone('prop'),
  arm: bone('armL'),
  fore: bone('foreL'),
  hand: bone('handL'),
  thigh: bone('thighL'),
  shin: bone('shinL'),
  foot: bone('footL'),
};

/** Shape of a body below the clothes. */
export interface Body {
  /** Half width, reach to the front and to the back for the heights in `LEVELS`. */
  width: readonly number[];
  front: readonly number[];
  back: readonly number[];
  bust: number;
  belly: number;
  /** Thickness of arms, legs and hands. */
  arm: number;
  leg: number;
  hand: number;
  muscle: number;
  /** How far the shoulders are from their place in the skeleton. */
  shoulder?: number;
  /** Skirts are cut for sitting: they lie on the thighs and hang down from the knees. */
  seated?: boolean;
}

const LEVELS = [1.485, 1.455, 1.435, 1.415, 1.38, 1.31, 1.22, 1.12, 1.05, 0.97, 0.9, 0.84] as const;
const F = {
  width: [0.046, 0.053, 0.096, 0.138, 0.157, 0.149, 0.137, 0.123, 0.137, 0.163, 0.171, 0.168],
  front: [0.049, 0.053, 0.061, 0.07, 0.084, 0.095, 0.094, 0.088, 0.092, 0.098, 0.1, 0.097],
  back: [0.053, 0.06, 0.071, 0.08, 0.091, 0.095, 0.087, 0.079, 0.088, 0.108, 0.117, 0.112],
};
const M = {
  width: [0.055, 0.063, 0.113, 0.16, 0.18, 0.173, 0.161, 0.149, 0.149, 0.156, 0.161, 0.159],
  front: [0.054, 0.058, 0.066, 0.078, 0.095, 0.109, 0.108, 0.1, 0.098, 0.101, 0.101, 0.097],
  back: [0.059, 0.068, 0.082, 0.092, 0.103, 0.107, 0.098, 0.088, 0.09, 0.103, 0.111, 0.107],
};
/** Multiplies the numbers of a base shape with one factor for each height. */
const shaped = (values: readonly number[], factors: readonly number[]): number[] =>
  values.map((value, i) => value * factors[i]!);

export const BODY: Record<BodyName, Body> = {
  slim: { ...F, bust: 0.02, belly: 0, arm: 0.86, leg: 0.92, hand: 0.92, muscle: 0.3 },
  curvy: {
    width: shaped(
      F.width,
      [1.02, 1.02, 1.03, 1.04, 1.05, 1.06, 1.06, 1.08, 1.09, 1.08, 1.08, 1.08],
    ),
    front: shaped(F.front, [1, 1, 1, 1.02, 1.04, 1.06, 1.07, 1.1, 1.1, 1.06, 1.04, 1.04]),
    back: shaped(F.back, [1, 1, 1, 1.02, 1.03, 1.04, 1.05, 1.08, 1.1, 1.1, 1.1, 1.1]),
    bust: 0.038,
    belly: 0.006,
    arm: 0.95,
    leg: 1.04,
    hand: 0.93,
    muscle: 0.3,
  },
  heavy: {
    width: shaped(F.width, [1.12, 1.14, 1.15, 1.18, 1.2, 1.24, 1.31, 1.4, 1.36, 1.25, 1.22, 1.2]),
    front: shaped(F.front, [1.1, 1.1, 1.1, 1.12, 1.16, 1.22, 1.3, 1.42, 1.44, 1.38, 1.28, 1.2]),
    back: shaped(F.back, [1.1, 1.14, 1.16, 1.18, 1.2, 1.22, 1.26, 1.3, 1.3, 1.24, 1.2, 1.18]),
    bust: 0.05,
    belly: 0.028,
    arm: 1.16,
    leg: 1.2,
    hand: 1,
    muscle: 0.1,
  },
  lean: { ...M, bust: 0, belly: 0, arm: 0.98, leg: 0.97, hand: 1.02, muscle: 0.6 },
  broad: {
    width: shaped(M.width, [1.1, 1.14, 1.15, 1.15, 1.14, 1.13, 1.1, 1.07, 1.05, 1.05, 1.05, 1.05]),
    front: shaped(M.front, [1.06, 1.06, 1.06, 1.08, 1.12, 1.14, 1.1, 1.05, 1.04, 1.04, 1.04, 1.04]),
    back: shaped(M.back, [1.06, 1.1, 1.12, 1.12, 1.1, 1.08, 1.06, 1.04, 1.04, 1.04, 1.04, 1.04]),
    bust: 0,
    belly: 0.004,
    arm: 1.13,
    leg: 1.09,
    hand: 1.1,
    muscle: 1,
  },
  stout: {
    width: shaped(M.width, [1.16, 1.18, 1.16, 1.14, 1.13, 1.16, 1.24, 1.33, 1.32, 1.26, 1.2, 1.16]),
    front: shaped(M.front, [1.12, 1.12, 1.1, 1.1, 1.13, 1.2, 1.34, 1.5, 1.5, 1.4, 1.22, 1.12]),
    back: shaped(M.back, [1.14, 1.16, 1.16, 1.14, 1.12, 1.12, 1.14, 1.18, 1.18, 1.12, 1.1, 1.1]),
    bust: 0.012,
    belly: 0.048,
    arm: 1.14,
    leg: 1.12,
    hand: 1.08,
    muscle: 0.3,
  },
  child: {
    width: shaped(F.width, [1.02, 1.05, 1.02, 1, 0.98, 1, 1.05, 1.15, 1.05, 0.93, 0.88, 0.87]),
    front: shaped(F.front, [1, 1, 1, 1, 1.02, 1.02, 1.08, 1.18, 1.14, 1.02, 0.98, 0.96]),
    back: shaped(F.back, [1, 1, 1, 1, 0.98, 0.98, 1, 1.04, 1, 0.9, 0.86, 0.86]),
    bust: 0,
    belly: 0.012,
    arm: 0.92,
    leg: 0.9,
    hand: 0.94,
    muscle: 0,
  },
};

for (const name of Object.keys(BODY) as BodyName[]) BODY[name].shoulder = SHOULDER_SHIFT[name];

const TABLE_TOP = 1.5;
const TABLE_STEP = 0.01;
const TABLE_ROWS = 68;
const tables = new Map<Body, Float32Array>();

/** The outline with soft changes from height to height. */
function table(body: Body): Float32Array {
  const known = tables.get(body);
  if (known) return known;
  const rows = Array.from({ length: TABLE_ROWS }, (_, i) => {
    const y = TABLE_TOP - i * TABLE_STEP;
    let k = 0;
    while (k < LEVELS.length - 2 && LEVELS[k + 1]! > y) k++;
    const t = clamp((LEVELS[k]! - y) / (LEVELS[k]! - LEVELS[k + 1]!), 0, 1);
    return [body.width, body.front, body.back].map((values) => lerp(values[k]!, values[k + 1]!, t));
  });
  for (let pass = 0; pass < 3; pass++) {
    const before = rows.map((row) => row.slice());
    for (let i = 1; i < rows.length - 1; i++) {
      for (let k = 0; k < 3; k++) {
        rows[i]![k] = before[i - 1]![k]! * 0.25 + before[i]![k]! * 0.5 + before[i + 1]![k]! * 0.25;
      }
    }
  }
  const data = new Float32Array(rows.flat());
  tables.set(body, data);
  return data;
}

const bell = (value: number, width: number): number => Math.exp(-((value / width) ** 2));

/** Shoulders and arms melt together within this distance. */
const BLEND = 0.05;
const fillet = (gap: number): number =>
  Math.abs(gap) < BLEND ? 0.25 * BLEND * (1 - Math.abs(gap) / BLEND) ** 2 : 0;

/**
 * Point on the upper body at a height. Angle 0 is the left side and a quarter turn is the front.
 * `grow` moves it outwards, for cloth. `over` is the height above other cloth, for trims.
 * `sleeved` cloth goes over into a sleeve.
 */
export function torso(
  body: Body,
  y: number,
  angle: number,
  grow = 0,
  over = 0,
  sleeved = false,
): P3 {
  const p = trunk(body, y, angle, grow + over);
  if (y > 1.25 && y < 1.45) {
    // Cloth on the body is wider than the sleeve, so its corner has to go below the sleeve.
    const [out, gap] = armSide(body, p, Math.min(grow, 0.01));
    const tip = ARM_TOP[0] + (body.shoulder ?? 0);
    const sink =
      (sleeved ? Math.max(0, gap + 0.003) : 0) *
      smoothstep(tip - 0.035, tip - 0.005, Math.abs(p[0])) *
      smoothstep(1.3, 1.36, y);
    p[0] -= Math.sign(p[0]) * out[0] * sink;
    p[1] -= out[1] * sink;
    p[2] -= out[2] * sink;
    const more = fillet(armGap(body, p, grow)) * smoothstep(1.25, 1.33, y);
    const up = smoothstep(1.36, 1.41, y);
    p[0] += Math.cos(angle) * more;
    p[1] += up * more;
    p[2] += Math.sin(angle) * more;
  }
  if (body.seated && y < 0.97)
    return mix3(lap(body, y, angle, grow, over), p, smoothstep(0.87, 0.97, y));
  return p;
}

/** Cloth around both legs of somebody who sits. */
function lap(body: Body, y: number, angle: number, grow: number, over: number): P3 {
  const air = Math.min(grow, 0.016) + Math.max(0, grow - 0.016) * 0.14 + over;
  const { x, z, r } = legAt(body, y);
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  // Below the knees it hangs straight down.
  const round = Math.max(r, 0.064 * body.leg) + air;
  const pow = (v: number): number => Math.sign(v) * Math.abs(v) ** 0.72;
  const side = pow(c) * (x + round);
  const sag = s > 0 ? 0.017 * bell(side, 0.045) * smoothstep(0.88, 0.78, y) : 0;
  return [side, y, z + pow(s) * round - sag];
}

/** Direction and distance from the arm to a point on the upper body, on the left side. */
function armSide(body: Body, [x, y, z]: P3, grow: number): [P3, number] {
  const [ax, ay, az] = [ARM_TOP[0] + (body.shoulder ?? 0), ARM_TOP[1], ARM_TOP[2]];
  const { elbow } = JOINT;
  const d: P3 = [elbow[0] - ARM_TOP[0], elbow[1] - ay, elbow[2] - az];
  const side = Math.abs(x);
  const k = clamp(
    ((side - ax) * d[0] + (y - ay) * d[1] + (z - az) * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2),
    0,
    1,
  );
  const away: P3 = [side - ax - d[0] * k, y - ay - d[1] * k, z - az - d[2] * k];
  const far = Math.hypot(...away);
  return [unit(away), far - armRadius(body, 0.12 + k * (ELBOW - 0.12)) - grow];
}

const armGap = (body: Body, p: P3, grow: number): number => armSide(body, p, grow)[1];

/** Moves a point on a sleeve or a bare arm, so that it goes over into the shoulder. */
export function joinShoulder(body: Body, p: P3, centre: P3, t: number, grow: number): P3 {
  if (t > 0.34 || p[1] > 1.45) return p;
  const x = p[0] + (body.shoulder ?? 0);
  const z = p[2] + 0.006;
  const q = trunk(body, p[1], Math.atan2(z, x), grow);
  // The top of the shoulder is nearly flat, so the way out of it is much shorter than sideways.
  const above = trunk(body, p[1] + 0.01, Math.atan2(z, x), grow);
  const slope = (Math.hypot(q[0], q[2] + 0.006) - Math.hypot(above[0], above[2] + 0.006)) / 0.01;
  const gap = (Math.hypot(x, z) - Math.hypot(q[0], q[2] + 0.006)) / Math.hypot(1, slope);
  const more = fillet(gap) * smoothstep(0.34, 0.2, t);
  const out = unit([p[0] - centre[0], p[1] - centre[1], p[2] - centre[2]]);
  return [p[0] + out[0] * more, p[1] + out[1] * more, p[2] + out[2] * more];
}

function trunk(body: Body, y: number, angle: number, grow: number): P3 {
  const data = table(body);
  const at = clamp((TABLE_TOP - y) / TABLE_STEP, 0, TABLE_ROWS - 1.001);
  const i = Math.floor(at);
  const f = at - i;
  const read = (k: number): number => lerp(data[i * 3 + k]!, data[i * 3 + 3 + k]!, f);
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const rx = read(0);
  const depth = s > 0 ? read(1) : read(2);
  // Chests are a little flatter than an ellipse.
  const flat = lerp(1, 0.88, smoothstep(1.42, 1.3, y));
  const x = Math.sign(c) * Math.abs(c) ** flat * rx;
  let z = lerp(-0.012, 0, smoothstep(1.45, 1.25, y)) + Math.sign(s) * Math.abs(s) ** flat * depth;
  const side = Math.abs(x);
  if (s > 0) {
    const cup =
      bell(side - 0.068, 0.052) * (y > 1.27 ? bell(y - 1.27, 0.078) : bell(y - 1.27, 0.046));
    z += body.bust * cup;
    z += body.belly * bell(y - 1.07, 0.11) * bell(x, 0.13);
    z += body.muscle * 0.009 * bell(side - 0.07, 0.05) * bell(y - 1.31, 0.045);
  } else {
    z -= 0.022 * bell(side - 0.068, 0.055) * bell(y - 0.92, 0.075);
    z -= 0.009 * bell(side - 0.075, 0.04) * bell(y - 1.33, 0.06);
    z += 0.008 * bell(x, 0.022) * smoothstep(1.42, 1.3, y) * smoothstep(0.98, 1.08, y);
  }
  const up = smoothstep(1.375, 1.43, y) * grow;
  return [x + c * grow, y + up, z + s * grow];
}

/** Upper body: hips below, chest above, and both thighs below the hips. */
export function trunkSkin([x, y]: P3, loose = 0): Skin {
  if (y > 0.985) return [B.hips, B.chest, B.chest, smoothstep(0.99, 1.2, y), 0, loose];
  const left = smoothstep(-0.12, 0.12, x);
  const follow = smoothstep(0.985, 0.82, y);
  return [B.hips, B.thigh, bone('thighR'), follow * left, follow * (1 - left), loose];
}

/** Cloth below the hips follows both legs, so that they never cut through it. */
export function skirtSkin(body: Body, p: P3, loose: number): Skin {
  const [x, y] = p;
  if (body.seated) {
    if (y >= 0.62) return trunkSkin(p, loose * 0.1);
    const left = smoothstep(-0.12, 0.12, x);
    const low = smoothstep(0.585, 0.43, y);
    const thigh = x > 0 ? B.thigh : bone('thighR');
    return [
      thigh,
      B.shin,
      bone('shinR'),
      low * left,
      low * (1 - left),
      loose * 0.3 * smoothstep(0.45, 0.2, y),
    ];
  }
  const sway = loose * smoothstep(0.95, 0.4, y);
  if (y >= 0.62) return trunkSkin(p, sway);
  const left = smoothstep(-0.12, 0.12, x);
  // The lower part of long dresses also follows the shins, which matters for sitting.
  const low = smoothstep(0.62, 0.24, y) * smoothstep(0, 0.085, Math.abs(x)) * 0.88;
  const rest = 1 - low;
  const shin = x > 0 ? B.shin : bone('shinR');
  return [shin, B.thigh, bone('thighR'), rest * left, rest * (1 - left), sway];
}

/** Skin of a leg, always for the left side. */
export function legSkin([, y]: P3, loose = 0): Skin {
  if (y > 0.7) return [B.hips, B.thigh, B.thigh, smoothstep(0.985, 0.82, y), 0, loose];
  if (y > 0.2) return [B.thigh, B.shin, B.shin, smoothstep(0.565, 0.425, y), 0, loose];
  return [B.shin, B.foot, B.foot, smoothstep(0.115, 0.07, y), 0, loose];
}

/** Heights, radii and shift to the front of a leg. */
const LEG = [
  [0.95, 0.088, 0],
  [0.9, 0.087, 0],
  [0.8, 0.0815, 0.002],
  [0.7, 0.073, 0.004],
  [0.6, 0.0625, 0.004],
  [0.53, 0.0565, 0.004],
  [0.495, 0.0555, 0.005],
  [0.455, 0.0515, 0],
  [0.4, 0.053, -0.008],
  [0.34, 0.0535, -0.011],
  [0.26, 0.046, -0.008],
  [0.18, 0.0375, -0.003],
  [0.12, 0.0345, 0],
  [0.06, 0.036, 0],
] as const;

export function legAt(body: Body, y: number): { x: number; z: number; r: number } {
  let k = 0;
  while (k < LEG.length - 2 && LEG[k + 1]![0] > y) k++;
  const [y0, r0, z0] = LEG[k]!;
  const [y1, r1, z1] = LEG[k + 1]!;
  const raw = clamp((y0 - y) / (y0 - y1), 0, 1);
  const { hip, knee, ankle } = JOINT;
  const upper = y > knee[1];
  const [a, b] = upper ? [hip, knee] : [knee, ankle];
  const t = clamp((a[1] - y) / (a[1] - b[1]), 0, 1);
  const thick = lerp(body.leg, lerp(1, body.leg, 0.55), smoothstep(0.7, 0.15, y));
  return {
    x: lerp(a[0], b[0], t),
    z: lerp(a[2], b[2], t) + lerp(z0, z1, raw),
    r: lerp(r0, r1, raw) * thick,
  };
}

/** Point on trousers or on a bare leg. Above the crotch both legs together form the pelvis. */
export function leg(body: Body, y: number, angle: number, grow: number): P3 {
  const { x, z, r } = legAt(body, y);
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const tube: P3 = [Math.max(0.004, x + c * (r + grow)), y, z + s * (r + grow)];
  const k = smoothstep(0.79, 0.89, y);
  if (k === 0) return tube;
  const outside = trunk(body, y, c > 0 ? angle : Math.sign(s) * (Math.PI / 2), grow);
  const pelvis: P3 = c > 0 ? outside : [0, y, outside[2] * Math.abs(s)];
  return [lerp(tube[0], pelvis[0], k), y, lerp(tube[2], pelvis[2], k)];
}

export const unit = (a: P3): P3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const cross = (a: P3, b: P3): P3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const mix3 = (a: readonly number[], b: readonly number[], t: number): P3 => [
  lerp(a[0]!, b[0]!, t),
  lerp(a[1]!, b[1]!, t),
  lerp(a[2]!, b[2]!, t),
];

const ARM_IN: P3 = [0.1, 1.372, -0.01];
const ARM_TOP: P3 = [0.16, 1.35, -0.01];
/** Share of the arm where shoulder, elbow and wrist are. */
export const ELBOW = 0.54;

/** Middle line of the left arm, from inside of the chest to the wrist. */
export function armPath(t: number): P3 {
  if (t < 0.12) return mix3(ARM_IN, ARM_TOP, t / 0.12);
  if (t < ELBOW) return mix3(ARM_TOP, JOINT.elbow, (t - 0.12) / (ELBOW - 0.12));
  return mix3(JOINT.elbow, JOINT.wrist, (t - ELBOW) / (1 - ELBOW));
}

/** Centre and half axes of a cross-section of the left arm. */
export function armFrame(t: number, rx: number, rz: number): { c: P3; u: P3; w: P3 } {
  const a = armPath(Math.max(0, t - 0.09));
  const b = armPath(Math.min(1, t + 0.09));
  const d = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
  const u = unit(cross([0, 0, 1], d));
  const f = unit(cross(d, u));
  return {
    c: armPath(t),
    u: [u[0] * rx, u[1] * rx, u[2] * rx],
    w: [f[0] * rz, f[1] * rz, f[2] * rz],
  };
}

const ARM = [
  [0, 0.03],
  [0.08, 0.043],
  [0.16, 0.0505],
  [0.24, 0.0485],
  [0.34, 0.044],
  [0.44, 0.0405],
  [0.54, 0.0385],
  [0.63, 0.0405],
  [0.75, 0.0355],
  [0.88, 0.0275],
  [1, 0.0255],
] as const;

/** Radius of a bare arm. */
export function armRadius(body: Body, t: number): number {
  let k = 0;
  while (k < ARM.length - 2 && ARM[k + 1]![0] < t) k++;
  const [t0, r0] = ARM[k]!;
  const [t1, r1] = ARM[k + 1]!;
  const f = clamp((t - t0) / (t1 - t0), 0, 1);
  const swell = 1 + body.muscle * 0.1 * bell(t - 0.28, 0.12);
  return lerp(r0, r1, f * f * (3 - 2 * f)) * lerp(body.arm, 1, smoothstep(0.6, 1, t) * 0.5) * swell;
}

export function armSkin(t: number, loose = 0): Skin {
  const chest = smoothstep(0.1, 0, t);
  if (chest > 0) return [B.chest, B.arm, B.arm, 1 - chest, 0, loose];
  const first = smoothstep(ELBOW - 0.075, ELBOW + 0.075, t);
  const second = smoothstep(0.93, 1.03, t);
  return [B.arm, B.fore, B.hand, first * (1 - second), second, loose];
}

export const rigid = (index: number): Skin => [index, index, index, 0, 0, 0];
