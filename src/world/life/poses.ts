import { clamp, lerp, smoothstep } from '../random.ts';

/**
 * The skeleton of all people and its animation clips. The body looks towards +z, its left side is
 * +x. In the bind pose no bone is rotated, so a pose is one matrix per bone.
 */
export type V3 = readonly [number, number, number];
/** Three rows of a 3 x 4 matrix. */
export type Mat = number[];

export const BONES = [
  'hips',
  'chest',
  'head',
  'armL',
  'foreL',
  'handL',
  'armR',
  'foreR',
  'handR',
  'thighL',
  'shinL',
  'footL',
  'thighR',
  'shinR',
  'footR',
  'prop',
] as const;
export type BoneName = (typeof BONES)[number];
export const BONE_COUNT = BONES.length;
export const bone = (name: BoneName): number => BONES.indexOf(name);

/** Joints in the bind pose. The right side is mirrored. */
export const JOINT = {
  hips: [0, 0.96, 0],
  chest: [0, 1.08, -0.005],
  head: [0, 1.475, -0.01],
  shoulder: [0.172, 1.395, -0.01],
  elbow: [0.244, 1.127, -0.018],
  wrist: [0.306, 0.89, 0],
  hip: [0.088, 0.91, 0],
  knee: [0.093, 0.495, 0.012],
  ankle: [0.095, 0.09, -0.02],
} as const satisfies Record<string, V3>;

export const CLIPS = [
  'walk',
  'idle',
  'talk',
  'listen',
  'sit',
  'tend',
  'wave',
  'parasol',
  'basket',
  'cycle',
  'paddle',
  'look',
  'cheer',
  'clap',
  'waveLeft',
  'cane',
  'caneRest',
  'roll',
  'rollRest',
] as const;
export type ClipName = (typeof CLIPS)[number];
export const clip = (name: ClipName): number => CLIPS.indexOf(name);
/** How far the right and the left hand are closed in each clip. 0 is flat, 1 is a fist. */
export const HOLD: Record<ClipName, readonly [number, number]> = {
  walk: [0.3, 0.3],
  idle: [0.26, 0.26],
  talk: [0.14, 0.14],
  listen: [0.3, 0.42],
  sit: [0.2, 0.2],
  tend: [0.55, 0.5],
  wave: [0.03, 0.26],
  parasol: [0.96, 0.26],
  basket: [0.26, 0.9],
  cycle: [0.9, 0.9],
  paddle: [0.95, 0.95],
  look: [0.3, 0.3],
  cheer: [0.05, 0.05],
  clap: [0.02, 0.02],
  waveLeft: [0.26, 0.03],
  cane: [0.92, 0.3],
  caneRest: [0.92, 0.26],
  roll: [0.62, 0.62],
  rollRest: [0.22, 0.22],
};
export const FRAMES = 32;
/** Metres walked in one cycle of the walk clip by a person of normal size. */
export const STRIDE = 1.44;
/** Radius of the big wheels of a wheelchair. They turn once per cycle of the clip. */
export const CHAIR_WHEEL = 0.305;
/** Axle of these wheels, in the bind pose. */
export const CHAIR_AXLE: V3 = [0, 0.305, -0.06];
/** Height of its seat. */
export const CHAIR_SEAT = 0.5;
/** Metres that a wheelchair rolls in one cycle. */
export const CHAIR_STRIDE = Math.PI * 2 * CHAIR_WHEEL;
/** Length of a walking cane from the ground to the hand. */
export const CANE = 0.85;
/** Height of the seat that fits the sitting clip. */
export const SEAT = 0.46;

const TAU = Math.PI * 2;

const identity = (): Mat => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];

export function multiply(a: Mat, b: Mat): Mat {
  const out: Mat = [];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      let sum = c === 3 ? a[r * 4 + 3]! : 0;
      for (let k = 0; k < 3; k++) sum += a[r * 4 + k]! * b[k * 4 + c]!;
      out.push(sum);
    }
  }
  return out;
}

export const apply = (m: Mat, [x, y, z]: V3): V3 => [
  m[0]! * x + m[1]! * y + m[2]! * z + m[3]!,
  m[4]! * x + m[5]! * y + m[6]! * z + m[7]!,
  m[8]! * x + m[9]! * y + m[10]! * z + m[11]!,
];

/** Rotation in the order y, x, z, applied to vectors from right to left. */
export function euler(x: number, y: number, z: number): Mat {
  const cx = Math.cos(x);
  const sx = Math.sin(x);
  const cy = Math.cos(y);
  const sy = Math.sin(y);
  const cz = Math.cos(z);
  const sz = Math.sin(z);
  return [
    cy * cz + sy * sx * sz,
    -cy * sz + sy * sx * cz,
    sy * cx,
    0,
    cx * sz,
    cx * cz,
    -sx,
    0,
    -sy * cz + cy * sx * sz,
    sy * sz + cy * sx * cz,
    cy * cx,
    0,
  ];
}

/** Rotates around `from` in the bind pose and moves that point to `to`. */
export function pivot(rotation: Mat, from: V3, to: V3): Mat {
  const moved = apply(rotation, from);
  const out = rotation.slice();
  for (let i = 0; i < 3; i++) out[i * 4 + 3] = to[i]! - moved[i]! + rotation[i * 4 + 3]!;
  return out;
}

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const size = (a: V3): number => Math.hypot(...a);
const unit = (a: V3): V3 => scale(a, 1 / (size(a) || 1));

/** Smallest rotation that turns one unit vector into another. */
function between(a: V3, b: V3): Mat {
  const v = cross(a, b);
  const c = dot(a, b);
  const k = 1 / (1 + c + 1e-6);
  const [x, y, z] = v;
  return [
    c + k * x * x,
    k * x * y - z,
    k * x * z + y,
    0,
    k * x * y + z,
    c + k * y * y,
    k * y * z - x,
    0,
    k * x * z - y,
    k * y * z + x,
    c + k * z * z,
    0,
  ];
}

/** Middle joint of a limb that reaches from `root` to `end` and bends towards `pole`. */
function bend(root: V3, end: V3, upper: number, lower: number, pole: V3): { mid: V3; end: V3 } {
  const way = sub(end, root);
  const reach = clamp(size(way), Math.abs(upper - lower) + 0.01, (upper + lower) * 0.9995);
  const dir = unit(way);
  const along = (reach * reach + upper * upper - lower * lower) / (2 * reach);
  const out = Math.sqrt(Math.max(0, upper * upper - along * along));
  const side = unit(sub(pole, scale(dir, dot(pole, dir))));
  return {
    mid: add(root, add(scale(dir, along), scale(side, out))),
    end: add(root, scale(dir, reach)),
  };
}

interface Limb {
  /** Wrist in the space of the chest, or ankle in the space of the body. */
  at: V3;
  /** Direction of elbow or knee. */
  pole?: V3;
  /** Rotation of hand or foot around x, y and z. */
  turn?: V3;
}

export interface Pose {
  hips?: V3;
  hipsTurn?: V3;
  chestTurn?: V3;
  headTurn?: V3;
  /** Left hand and foot. Values are for the left side, the right side is mirrored. */
  handL: Limb;
  handR: Limb;
  footL: Limb;
  footR: Limb;
  /** Place of the tip of a cane in the right hand, in the space of the body. */
  tip?: V3;
  /** Angle of the wheels of a wheelchair. */
  wheel?: number;
}

const mirror = ([x, y, z]: V3, side: number): V3 => [x * side, y, z];
const turnOf = ([x, y, z]: V3, side = 1): Mat => euler(x, y * side, z * side);

const UPPER_ARM = size(sub(JOINT.elbow, JOINT.shoulder));
const FOREARM = size(sub(JOINT.wrist, JOINT.elbow));
const THIGH = size(sub(JOINT.knee, JOINT.hip));
const SHIN = size(sub(JOINT.ankle, JOINT.knee));

/** Hips and chest of a pose. */
function trunk(pose: Pose): { hips: Mat; chest: Mat } {
  const hips = pivot(
    turnOf(pose.hipsTurn ?? [0, 0, 0]),
    JOINT.hips,
    add(JOINT.hips, pose.hips ?? [0, 0, 0]),
  );
  const turn = turnOf(pose.chestTurn ?? [0, 0, 0]);
  return { hips, chest: multiply(hips, pivot(turn, JOINT.chest, JOINT.chest)) };
}

/** Puts both hands to places in the space of the body. Values are for the left side. */
function grasp(pose: Pose, left: V3, right: V3): Pose {
  const back = inverse(trunk(pose).chest);
  const [x, y, z] = apply(back, mirror(right, -1));
  return {
    ...pose,
    handL: { ...pose.handL, at: apply(back, left) },
    handR: { ...pose.handR, at: [-x, y, z] },
  };
}

/** Lifts or lowers the right hand until the cane in it is exactly long enough. */
function leanOn(pose: Pose): Pose {
  const { chest } = trunk(pose);
  let result = pose;
  for (let i = 0; i < 6; i++) {
    const [x, y, z] = result.handR.at;
    const grip = apply(chest, apply(solve(result)[bone('handR')]!, GRIP));
    const missing = CANE - size(sub(grip, pose.tip!));
    result = { ...pose, handR: { ...pose.handR, at: [x, y + missing, z] } };
  }
  return result;
}

/**
 * One matrix per bone. Head and arms are relative to the chest, so that clips for single arms can
 * be laid over any other clip.
 */
export function solve(pose: Pose): Mat[] {
  const result: Mat[] = BONES.map(identity);
  const { hips, chest } = trunk(pose);
  result[bone('hips')] = hips;
  result[bone('chest')] = chest;
  result[bone('head')] = pivot(turnOf(pose.headTurn ?? [0, 0, 0]), JOINT.head, JOINT.head);

  for (const side of [1, -1]) {
    const hand = side === 1 ? pose.handL : pose.handR;
    const shoulder = mirror(JOINT.shoulder, side);
    const arm = bend(
      shoulder,
      mirror(hand.at, side),
      UPPER_ARM,
      FOREARM,
      mirror(hand.pole ?? [0.5, -0.4, -0.8], side),
    );
    const upperBind = unit(sub(mirror(JOINT.elbow, side), shoulder));
    const lowerBind = unit(sub(mirror(JOINT.wrist, side), mirror(JOINT.elbow, side)));
    const upper = between(upperBind, unit(sub(arm.mid, shoulder)));
    // The forearm first follows the upper arm. That keeps the twist of the sleeve small.
    const carried = unit(apply(upper, lowerBind));
    const lower = multiply(between(carried, unit(sub(arm.end, arm.mid))), upper);
    const names =
      side === 1 ? (['armL', 'foreL', 'handL'] as const) : (['armR', 'foreR', 'handR'] as const);
    result[bone(names[0])] = pivot(upper, shoulder, shoulder);
    result[bone(names[1])] = pivot(lower, mirror(JOINT.elbow, side), arm.mid);
    const handTurn = multiply(lower, turnOf(hand.turn ?? [0, 0, 0], side));
    result[bone(names[2])] = pivot(handTurn, mirror(JOINT.wrist, side), arm.end);
    if (side === -1) {
      // Things in the right hand stay upright.
      const grip = apply(result[bone('handR')]!, GRIP);
      result[bone('prop')] = pivot(euler(-0.16, 0, 0.1), GRIP, grip);
      if (pose.tip) {
        // The arms are relative to the chest, so the tip has to be as well.
        const tip = apply(inverse(chest), pose.tip);
        const along = between([0, -1, 0], unit(sub(tip, grip)));
        result[bone('prop')] = pivot(along, GRIP, grip);
      } else if (pose.wheel !== undefined) {
        const turning = pivot(euler(pose.wheel, 0, 0), CHAIR_AXLE, CHAIR_AXLE);
        result[bone('prop')] = multiply(inverse(chest), turning);
      }
    }

    const foot = side === 1 ? pose.footL : pose.footR;
    const hip = apply(hips, mirror(JOINT.hip, side));
    const leg = bend(
      hip,
      mirror(foot.at, side),
      THIGH,
      SHIN,
      mirror(foot.pole ?? [0.06, 0, 1], side),
    );
    const thighBind = unit(sub(mirror(JOINT.knee, side), mirror(JOINT.hip, side)));
    const shinBind = unit(sub(mirror(JOINT.ankle, side), mirror(JOINT.knee, side)));
    const legs =
      side === 1
        ? (['thighL', 'shinL', 'footL'] as const)
        : (['thighR', 'shinR', 'footR'] as const);
    result[bone(legs[0])] = pivot(
      between(thighBind, unit(sub(leg.mid, hip))),
      mirror(JOINT.hip, side),
      hip,
    );
    result[bone(legs[1])] = pivot(
      between(shinBind, unit(sub(leg.end, leg.mid))),
      mirror(JOINT.knee, side),
      leg.mid,
    );
    result[bone(legs[2])] = pivot(
      turnOf(foot.turn ?? [0, 0, 0], side),
      mirror(JOINT.ankle, side),
      leg.end,
    );
  }
  return result;
}

/** Inverse of a rotation with a movement. */
function inverse(m: Mat): Mat {
  const back = [m[0]!, m[4]!, m[8]!, 0, m[1]!, m[5]!, m[9]!, 0, m[2]!, m[6]!, m[10]!, 0];
  const at = apply(back, [m[3]!, m[7]!, m[11]!]);
  for (let i = 0; i < 3; i++) back[i * 4 + 3] = -at[i]!;
  return back;
}

/** Where the right hand holds things, in the bind pose. */
export const GRIP: V3 = [-0.325, 0.815, 0.03];

/** Share of a step cycle in which the foot stands on the ground. */
const DUTY = 0.61;
const BALL = 0.125;
const HEEL = 0.05;

/** Ankle and pitch of a foot. The standing foot moves back exactly as fast as the body walks. */
export function step(phase: number): { at: V3; pitch: number } {
  const p = phase - Math.floor(phase);
  const reach = (DUTY * STRIDE) / 2;
  const [, height, back] = JOINT.ankle;
  if (p < DUTY) {
    const z = reach - STRIDE * p + back + 0.03;
    let pitch = 0;
    if (p < 0.09) pitch = -0.34 * (1 - p / 0.09) ** 1.4;
    else if (p > 0.36) pitch = 0.78 * ((p - 0.36) / (DUTY - 0.36)) ** 1.8;
    const c = Math.cos(pitch);
    const s = Math.sin(Math.abs(pitch));
    // It rolls over the heel and then over the ball.
    if (pitch < 0)
      return {
        at: [JOINT.ankle[0], height * c + HEEL * s, z - HEEL + HEEL * c + height * -s * 0.4],
        pitch,
      };
    return { at: [JOINT.ankle[0], height * c + BALL * s, z + BALL * (1 - c) + height * s], pitch };
  }
  const t = (p - DUTY) / (1 - DUTY);
  const from = step(DUTY - 1e-4);
  const to = step(0);
  const ease = t * t * (3 - 2 * t);
  const lift = Math.sin(Math.PI * t ** 0.8) * 0.055;
  return {
    at: [
      JOINT.ankle[0] - Math.sin(Math.PI * t) * 0.012,
      lerp(from.at[1], to.at[1], ease ** 0.8) + lift,
      lerp(from.at[2], to.at[2], ease * 0.8 + t * 0.2),
    ],
    pitch: lerp(from.pitch, to.pitch, smoothstep(0, 0.82, t)),
  };
}

const wave = (p: number, cycles = 1, offset = 0): number => Math.sin((p * cycles + offset) * TAU);

const standing = (x = 0.02, turn = 0.12): { footL: Limb; footR: Limb } => ({
  footL: { at: [JOINT.ankle[0] + x, 0.09, -0.02], turn: [0, turn, 0] },
  footR: { at: [JOINT.ankle[0] + x, 0.09, 0.03], turn: [0, turn, 0] },
});

const POSES: Record<ClipName, (p: number) => Pose> = {
  walk(p) {
    const left = step(p);
    const right = step(p + 0.5);
    const swing = Math.cos(p * TAU);
    const hand = (s: number): Limb => ({
      at: [
        0.238 - 0.03 * Math.max(0, s),
        0.905 + 0.05 * s * s + 0.035 * Math.max(0, s),
        0.035 + 0.2 * s,
      ],
      pole: [0.35, 0, -1],
    });
    return {
      hips: [0.017 * Math.sin(p * TAU + 0.5), -0.03 - 0.017 * Math.cos(2 * p * TAU + 0.2), 0.012],
      hipsTurn: [0.02, -0.085 * swing, 0.035 * Math.sin(p * TAU + 0.4)],
      chestTurn: [0.035, 0.2 * swing, -0.04 * Math.sin(p * TAU + 0.4)],
      headTurn: [-0.045 + 0.012 * Math.cos(2 * p * TAU), -0.11 * swing, 0],
      handL: hand(-swing),
      handR: hand(swing),
      footL: { at: left.at, turn: [left.pitch, 0.07, 0] },
      footR: { at: right.at, turn: [right.pitch, 0.07, 0] },
    };
  },
  idle(p) {
    const breath = wave(p, 2);
    return {
      hips: [0.022 + 0.01 * wave(p), -0.012, 0],
      hipsTurn: [0, 0.05, 0.035],
      chestTurn: [0.01 + 0.012 * breath, -0.05 + 0.03 * wave(p), -0.045],
      headTurn: [0.02 + 0.02 * wave(p, 1, 0.2), 0.12 * wave(p, 1, 0.1), 0.02],
      handL: { at: [0.232, 0.9 + 0.004 * breath, 0.05], pole: [0.5, 0, -1] },
      handR: { at: [0.236, 0.9 + 0.004 * breath, 0.04], pole: [0.5, 0, -1] },
      ...standing(0.025, 0.2),
    };
  },
  talk(p) {
    const a = wave(p, 3);
    const b = wave(p, 2, 0.3);
    return {
      hips: [-0.02 + 0.012 * wave(p), -0.012, 0],
      hipsTurn: [0, 0.06 * wave(p, 1, 0.2), -0.03],
      chestTurn: [0.03 + 0.015 * b, 0.1 * wave(p, 1, 0.4), 0.03],
      headTurn: [0.03 * a, 0.12 * wave(p, 1, 0.6), 0.05 * b],
      handL: {
        at: [0.2 + 0.05 * b, 1.13 + 0.06 * a, 0.3 + 0.04 * b],
        pole: [0.7, -0.9, -0.4],
        turn: [-0.3, 0.5, 0.2 * a],
      },
      handR: {
        at: [0.22 + 0.07 * a, 1.1 + 0.07 * b, 0.27 + 0.05 * a],
        pole: [0.7, -0.9, -0.4],
        turn: [-0.3, 0.4, 0.25 * b],
      },
      ...standing(0.02, 0.18),
    };
  },
  listen(p) {
    const nod = Math.max(0, wave(p, 3)) * smoothstep(0.5, 0.6, p) * smoothstep(1, 0.9, p);
    return {
      hips: [0.028, -0.014, 0],
      hipsTurn: [0, -0.06, 0.05],
      chestTurn: [-0.01 + 0.01 * wave(p, 2), 0.04, -0.06],
      headTurn: [0.03 + 0.12 * nod, 0.06 * wave(p), 0.07],
      // One hand on the other arm.
      handL: { at: [-0.02, 1.13, 0.215], pole: [0.8, -0.8, 0.1], turn: [0, 0, 0.2] },
      handR: { at: [-0.015, 1.075, 0.235], pole: [0.8, -0.8, 0.1], turn: [0, 0, 0.2] },
      ...standing(0.03, 0.22),
    };
  },
  sit(p) {
    const breath = wave(p, 2);
    return {
      hips: [0, SEAT + 0.1 - JOINT.hips[1], 0],
      hipsTurn: [-0.1, 0, 0],
      chestTurn: [0.14 + 0.012 * breath, 0.06 * wave(p), 0],
      headTurn: [0.02, 0.22 * wave(p, 1, 0.3), 0.03 * wave(p)],
      handL: { at: [0.11, 1.025, 0.31], pole: [0.8, -0.5, -0.5], turn: [-0.3, 0.3, 0] },
      handR: { at: [0.13, 1.025, 0.28], pole: [0.8, -0.5, -0.5], turn: [-0.3, 0.3, 0] },
      footL: { at: [0.11, 0.09, 0.45], turn: [0, 0.1, 0], pole: [0.16, 0.3, 1] },
      footR: { at: [0.1, 0.09, 0.37], turn: [0, 0.12, 0], pole: [0.12, 0.3, 1] },
    };
  },
  tend(p) {
    const a = wave(p, 2);
    const b = wave(p, 2, 0.25);
    return {
      // One knee on the ground.
      hips: [0, -0.5, -0.04],
      hipsTurn: [0.12, 0, 0],
      chestTurn: [0.46 + 0.05 * wave(p), 0.1 * a, 0],
      headTurn: [-0.05, 0.12 * a, 0],
      handL: {
        at: [0.1 + 0.04 * a, 0.96 + 0.045 * b, 0.36 + 0.04 * a],
        pole: [0.8, -0.3, -0.6],
        turn: [-0.5, 0, 0],
      },
      handR: {
        at: [0.13 + 0.05 * b, 0.94 + 0.045 * a, 0.35 + 0.05 * b],
        pole: [0.8, -0.3, -0.6],
        turn: [-0.5, 0, 0],
      },
      footL: { at: [0.12, 0.09, 0.27], pole: [0.25, 0.3, 1] },
      footR: { at: [0.1, 0.13, -0.42], turn: [1.0, 0, 0], pole: [0.1, -0.3, 1] },
    };
  },
  wave(p) {
    const s = wave(p, 4);
    return {
      ...POSES.idle(p),
      handR: {
        at: [0.35 + 0.085 * s, 1.74, 0.12],
        pole: [1, -0.7, -0.1],
        turn: [-0.2, 0, 0.35 * s],
      },
    };
  },
  parasol(p) {
    return {
      ...POSES.idle(p),
      handR: {
        at: [0.15, 1.2 + 0.008 * wave(p, 2), 0.24],
        pole: [0.7, -1, -0.3],
        turn: [-0.5, 0, 0],
      },
    };
  },
  basket(p) {
    return {
      ...POSES.idle(p),
      handL: {
        at: [0.12, 1.11 + 0.008 * wave(p, 2), 0.25],
        pole: [0.8, -1, -0.4],
        turn: [0, 0, 0.2],
      },
    };
  },
  cycle(p) {
    const pedal = (q: number): Limb => {
      const a = q * TAU;
      return {
        at: [0.11, 0.345 + 0.165 * Math.cos(a), 0.1 + 0.165 * Math.sin(a)],
        turn: [0.22 - 0.22 * Math.sin(a), 0, 0],
        pole: [0.08, 0.2, 1],
      };
    };
    return {
      hips: [0.008 * wave(p), 0.05, -0.17],
      hipsTurn: [0.18, 0, 0.02 * wave(p)],
      chestTurn: [0.16, 0, -0.02 * wave(p)],
      headTurn: [-0.3, 0, 0],
      handL: { at: [0.235, 1.07, 0.46], pole: [0.8, -0.8, -0.3], turn: [-0.35, 0, 0] },
      handR: { at: [0.235, 1.07, 0.46], pole: [0.8, -0.8, -0.3], turn: [-0.35, 0, 0] },
      footL: pedal(p),
      footR: pedal(p + 0.5),
    };
  },
  paddle(p) {
    const a = p * TAU;
    const reach = Math.cos(a);
    const dip = Math.sin(a);
    return {
      hips: [0, 0.34 - JOINT.hips[1], 0],
      hipsTurn: [-0.05, 0, 0],
      chestTurn: [0.2 + 0.16 * reach, -0.22 * reach, 0.05 * dip],
      headTurn: [-0.12, 0.16 * reach, 0],
      handL: { at: [0.12, 1.27 - 0.05 * dip, 0.34 + 0.07 * reach], pole: [1, -0.3, -0.4] },
      handR: { at: [0.35, 1.0 - 0.07 * dip, 0.33 + 0.16 * reach], pole: [0.9, -0.5, -0.5] },
      footL: { at: [0.13, 0.12, 0.62], turn: [-0.35, 0.1, 0], pole: [0.3, 1, 0.5] },
      footR: { at: [0.13, 0.12, 0.6], turn: [-0.35, 0.1, 0], pole: [0.3, 1, 0.5] },
    };
  },
  look(p) {
    // Hands behind the back, enjoying the view.
    return {
      hips: [-0.015, -0.01, 0.01],
      hipsTurn: [-0.02, 0, -0.02],
      chestTurn: [-0.05 + 0.014 * wave(p, 2), 0.05 * wave(p), 0.02],
      headTurn: [-0.08 + 0.03 * wave(p), 0.4 * wave(p, 1, 0.15), 0],
      handL: { at: [0.045, 0.93, -0.165], pole: [1, 0, -0.5] },
      handR: { at: [0.03, 0.95, -0.185], pole: [1, 0, -0.5] },
      ...standing(0.035, 0.22),
    };
  },
  cheer(p) {
    const s = wave(p, 4);
    const t = wave(p, 4, 0.12);
    return {
      ...POSES.idle(p),
      handL: {
        at: [0.34 + 0.05 * t, 1.86 + 0.05 * s, 0.08],
        pole: [1, -0.5, -0.1],
        turn: [-0.1, 0, -0.25 * t],
      },
      handR: {
        at: [0.34 + 0.05 * s, 1.88 + 0.05 * t, 0.08],
        pole: [1, -0.5, -0.1],
        turn: [-0.1, 0, 0.25 * s],
      },
    };
  },
  clap(p) {
    const open = 0.5 + 0.5 * wave(p, 7);
    const lift = 0.012 * wave(p, 2);
    return {
      ...POSES.idle(p),
      handL: {
        at: [0.035 + 0.1 * open, 1.3 + lift, 0.3],
        pole: [0.9, -0.8, -0.3],
        turn: [-0.7, 0.2, 0],
      },
      handR: {
        at: [0.035 + 0.1 * open, 1.31 + lift, 0.3],
        pole: [0.9, -0.8, -0.3],
        turn: [-0.7, 0.2, 0],
      },
    };
  },
  waveLeft(p) {
    const { handL, handR, ...rest } = POSES.wave(p);
    return { ...rest, handL: handR, handR: handL };
  },
  cane(p) {
    const pose = POSES.walk(p);
    // The cane helps the left leg, so both touch the ground at the same time.
    const { at } = step(p);
    const tip: V3 = [-0.29, Math.max(0, at[1] - JOINT.ankle[1]) * 0.6, at[2] * 0.85 + 0.2];
    return leanOn({
      ...pose,
      chestTurn: [0.17, pose.chestTurn![1] * 0.6, pose.chestTurn![2]],
      headTurn: [-0.17, pose.headTurn![1] * 0.6, 0],
      handR: { at: [0.27, 0.95, 0.1 + at[2] * 0.3], pole: [0.5, 0, -1], turn: [-0.25, 0, 0] },
      tip,
    });
  },
  caneRest(p) {
    const pose = POSES.idle(p);
    return leanOn({
      ...pose,
      chestTurn: [0.15 + 0.01 * wave(p, 2), 0.03 * wave(p), -0.02],
      headTurn: [-0.14 + 0.02 * wave(p, 1, 0.2), 0.12 * wave(p, 1, 0.1), 0.02],
      handR: { at: [0.24, 0.95, 0.17], pole: [0.5, 0, -1], turn: [-0.25, 0, 0] },
      tip: [-0.27, 0, 0.26],
    });
  },
  roll(p) {
    // The hands push the rims from behind the top to the front and swing back in the air.
    const push = 0.27;
    const from = -0.6;
    const to = from + push * TAU;
    const held = p < push;
    const t = held ? p / push : (p - push) / (1 - push);
    const angle = held ? lerp(from, to, t) : lerp(to, from, t * t * (3 - 2 * t));
    const lift = held ? 0 : Math.sin(Math.PI * t) * 0.1;
    const lean = smoothstep(from, to, angle);
    const rim: V3 = [
      0.315 + lift * 0.15,
      CHAIR_AXLE[1] + Math.cos(angle) * (0.35 - lift),
      CHAIR_AXLE[2] + Math.sin(angle) * (0.33 - lift),
    ];
    return grasp(
      {
        ...SEATED,
        chestTurn: [0.1 + 0.13 * lean, 0, 0],
        headTurn: [-0.06 - 0.08 * lean, 0, 0],
        wheel: p * TAU,
      },
      rim,
      rim,
    );
  },
  rollRest(p) {
    return { ...SEATED, chestTurn: [0.06, 0, 0], headTurn: [-0.02, 0, 0], wheel: p * TAU };
  },
};

/** Somebody in a wheelchair with the hands in the lap. */
const SEATED: Pose = {
  hips: [0, CHAIR_SEAT + 0.1 - JOINT.hips[1], 0],
  handL: { at: [0.1, 1.045, 0.27], pole: [0.8, -0.5, -0.5], turn: [-0.3, 0.3, 0] },
  handR: { at: [0.11, 1.045, 0.25], pole: [0.8, -0.5, -0.5], turn: [-0.3, 0.3, 0] },
  footL: { at: [0.1, 0.23, 0.47], turn: [-0.1, 0.08, 0], pole: [0.1, 0.4, 1] },
  footR: { at: [0.1, 0.23, 0.47], turn: [-0.1, 0.08, 0], pole: [0.1, 0.4, 1] },
};

export const poseOf = (name: ClipName, phase: number): Mat[] => solve(POSES[name](phase));

/** All clips as rows of matrices: clip, frame, bone, row. */
export function bakeClips(): Float32Array {
  const data = new Float32Array(CLIPS.length * FRAMES * BONE_COUNT * 12);
  let at = 0;
  for (const name of CLIPS) {
    for (let frame = 0; frame < FRAMES; frame++) {
      for (const matrix of poseOf(name, frame / FRAMES)) {
        data.set(matrix, at);
        at += 12;
      }
    }
  }
  return data;
}
