import type { Bottom, Shoe, Top } from '../../world/life/people.ts';
import { JOINT } from '../../world/life/poses.ts';
import { clamp, lerp, smoothstep } from '../../world/random.ts';
import {
  armFrame,
  armRadius,
  armSkin,
  B,
  cross,
  ELBOW,
  joinShoulder,
  leg,
  legAt,
  legSkin,
  rigid,
  skirtSkin,
  TAU,
  torso,
  trunkSkin,
  unit,
  type Body,
} from './body.ts';
import type { Paint, Pieces, Vertex } from './pieces.ts';
import { REGION } from './region.ts';
import { spline, type P3 } from './weave.ts';

const FRONT = Math.PI / 2;
const bell = (value: number, width: number): number => Math.exp(-((value / width) ** 2));

interface Cut {
  region: number;
  /** Upper edge around the neck, by the distance to the middle of the front in radians. */
  neck: (fromFront: number) => number;
  hem: (fromFront: number) => number;
  /** Air between skin and cloth. */
  ease: (y: number) => number;
  /** Half of the opening in front in radians, by height. */
  open?: (y: number) => number;
  folds?: (y: number, a: number) => number;
  rows?: number;
  columns?: number;
  loose?: number;
  /** Repeats of the 12 cm wide pattern around the body. */
  repeats?: number;
  /** Cloth that is pulled tight or lies in wrinkles. */
  fold?: (y: number) => number;
  /** Below the hips it is a skirt. */
  skirt?: boolean;
  /** The cloth ends at the shoulders. */
  sleeveless?: boolean;
}

const crew =
  (y = 1.462) =>
  (d: number): number =>
    y - 0.012 * bell(d, 0.8);
const vee =
  (deep: number, wide = 0.34) =>
  (d: number): number =>
    1.462 - deep * Math.max(0, 1 - d / wide) ** 0.9;
const scoop =
  (deep: number) =>
  (d: number): number =>
    1.458 - deep * bell(d, 0.62);

const fromFront = (a: number): number =>
  Math.abs(Math.atan2(Math.sin(a - FRONT), Math.cos(a - FRONT)));

/** Cloth around the upper body, from the neckline to the hem. */
function drape(w: Pieces, body: Body, lod: number, cut: Cut): void {
  const { region, neck, hem, ease, open, folds, loose = 0, repeats = 8, fold, skirt } = cut;
  const sleeved = !cut.sleeveless;
  const rows = [cut.rows ?? 40, 16, 8, 4][lod]!;
  const columns = [cut.columns ?? 48, 24, 8, 8][lod]!;
  const place = (t: number, s: number): { p: P3; a: number; edge: number; y: number } => {
    // The last row turns inside, so that the hem has a thickness.
    const inner = lod < 2 && t > 0.999;
    const down = lod < 2 ? Math.min(1, t * (1 + 1 / rows)) : t;
    let a = open ? FRONT + s * TAU : FRONT + Math.PI + s * TAU;
    const d0 = open ? Math.min(s, 1 - s) * TAU : fromFront(a);
    const top = neck(d0);
    const bottom = hem(d0);
    // More rows where the shoulders curve.
    const y = lerp(top, bottom, down ** 1.25);
    if (open) {
      const gap = open(y);
      a = FRONT + gap + s * (TAU - gap * 2);
    }
    const grow = ease(y) * (lod > 1 ? 1.15 : 1) + (folds?.(y, a) ?? 0) - (inner ? 0.007 : 0);
    const p = torso(body, y, a, grow, 0, sleeved);
    if (inner) p[1] += 0.003;
    return { p, a, edge: y - bottom, y };
  };
  w.grid(
    rows,
    columns,
    (t, s) => place(t, s).p,
    (p, t, s) => {
      const { edge, y, a } = place(t, s);
      const arm = bell(y - 1.33, 0.05) * smoothstep(0.75, 0.98, Math.abs(Math.cos(a)));
      return {
        skin: skirt ? skirtSkin(body, p, loose) : trunkSkin(p, loose * smoothstep(1.1, 0.75, y)),
        region,
        u: s * repeats * 0.12,
        v: y,
        edge,
        shade: 1 - 0.42 * arm - (t > 0.999 ? 0.4 : 0),
        fold: fold ? fold(y) : lerp(0.18, 0.7, bell(y - 1.06, 0.11)),
      };
    },
    { closed: !open },
  );
}

/** Ribbed band around a neckline. */
function band(
  w: Pieces,
  body: Body,
  lod: number,
  neck: (d: number) => number,
  ease: number,
  region: number,
  thick = 0.0045,
  wide = 0.0075,
  /** How far it goes to both sides of the front, in radians. */
  arc = Math.PI,
): void {
  if (lod > 1) return;
  w.tube(
    lod === 0 ? 48 : 24,
    8,
    (t) => {
      const a = FRONT + (t * 2 - 1) * arc;
      const y = neck(fromFront(a)) - 0.002;
      const c = torso(body, y, a, ease);
      const out: P3 = [Math.cos(a), 0, Math.sin(a)];
      const slope = smoothstep(1.4, 1.46, y);
      return {
        c,
        u: [out[0] * thick, 0, out[2] * thick],
        w: [-out[0] * wide * slope * 0.6, wide, -out[2] * wide * slope * 0.6],
      };
    },
    (p, t, s) => ({ skin: trunkSkin(p), region, u: t * 0.5, v: s * 0.03, edge: 0.03, shade: 0.94 }),
  );
}

/** Folded collar of a shirt or jacket. `spread` is half of the gap in front in radians. */
function collar(
  w: Pieces,
  body: Body,
  lod: number,
  region: number,
  size: number,
  ease: number,
  spread = 0.16,
): void {
  if (lod > 2) return;
  const slim = Math.abs(torso(body, 1.485, 0, 0)[0]);
  w.grid(
    [16, 8, 4][lod]!,
    [40, 24, 8][lod]!,
    (t, s) => {
      const a = FRONT + spread * (1 - 0.3 * t) + s * (TAU - spread * 2 * (1 - 0.3 * t));
      const d = Math.min(s, 1 - s) * 2;
      const point = smoothstep(0.34, 0.0, d);
      const stand = 1.489 - 0.016 * smoothstep(0.5, 0, d);
      const c = Math.cos(a);
      const e = Math.sin(a);
      // Up along the neck, over the fold and down on the shoulders.
      if (t < 0.4) {
        const k = t / 0.4;
        const r = slim + 0.0065 + 0.001 * k;
        const base = torso(body, 1.452, a, ease);
        const up: P3 = [c * r, stand, -0.011 + e * r * 1.02];
        const f = Math.sqrt(k);
        return [lerp(base[0], up[0], f), lerp(1.447, stand, k), lerp(base[2], up[2], f)];
      }
      const k = (t - 0.4) / 0.6;
      const drop = size * (0.72 + 0.55 * point);
      const y = stand + 0.0025 * Math.sin(k * Math.PI) - drop * k ** 1.15;
      const r = slim + 0.0085 + 0.006 * Math.sin(Math.min(1, k * 2) * 1.57);
      const free: P3 = [c * (r + 0.014 * k), y, -0.011 + e * (r + 0.014 * k) * 1.02];
      const rest = torso(body, y, a, ease + 0.0065);
      const lies = smoothstep(1.475, 1.45, y);
      return [
        lerp(free[0], Math.abs(rest[0]) > Math.abs(free[0]) ? rest[0] : free[0], lies),
        y,
        lerp(free[2], Math.abs(rest[2]) > Math.abs(free[2]) ? rest[2] : free[2], lies),
      ];
    },
    (p, t, s) => ({
      skin: trunkSkin(p),
      region,
      u: s * 0.48,
      v: t * 0.09,
      edge: Math.max(0.001, Math.min((1 - t) * size, Math.min(s, 1 - s) * 0.4)),
      shade: t < 0.4 ? 0.7 : 1,
      fold: 0.15,
    }),
  );
}

interface Sleeve {
  region: number;
  /** Share of the arm where the sleeve ends. */
  end: number;
  ease: (t: number) => number;
  /** Extra ring at the end: a cuff, a rolled up sleeve or ribs. */
  cuff?: { wide: number; thick: number; region: number };
  loose?: number;
  /** How far the end hangs down. */
  drop?: number;
  fold?: number;
}

function sleeve(w: Pieces, body: Body, lod: number, own: Sleeve): void {
  const { region, end, ease, cuff, loose = 0, drop = 0, fold = 0.6 } = own;
  const rows = [end > 0.6 ? 40 : 24, 16, 8, 4][lod]!;
  const sides = [24, 16, 4, 4][lod]!;
  const hang = (t: number): number => drop * smoothstep(0.5, 1, t);
  w.both(() => {
    w.tube(
      rows,
      sides,
      (k) => {
        const inner = lod < 2 && k > 0.999;
        const t = Math.min(end, end * k * (lod < 2 ? 1 + 1 / rows : 1));
        // Cloth lies in rings where the elbow bends.
        const rings =
          lod === 0
            ? 0.0032 * bell(t - ELBOW, 0.09) * Math.sin(t * 125) +
              0.0024 * bell(t - end + 0.06, 0.06) * Math.sin(t * 150)
            : 0;
        const r = armRadius(body, t) + ease(t) + rings * fold - (inner ? 0.006 : 0);
        const f = armFrame(t, r, r * 1.05);
        const low = hang(t / end);
        return { ...f, c: [f.c[0], f.c[1] - low, f.c[2] - low * 0.8] };
      },
      (_, k, s) => {
        const t = end * k;
        return {
          skin: armSkin(t, loose * smoothstep(0.5, 1, k)),
          region,
          u: s * 0.24,
          v: t * 0.6 + 0.3,
          edge: (end - t) * 0.6,
          shade:
            1 -
            0.3 * smoothstep(0.16, 0.05, t) * smoothstep(0.2, 0.6, Math.abs(s - 0.0)) -
            (k > 0.999 ? 0.45 : 0),
          fold: fold * (0.22 + 0.78 * bell(t - ELBOW, 0.12)),
        };
      },
      1,
      (p, c, k) => joinShoulder(body, p, c, end * k, ease(end * k)),
    );
    if (!cuff || lod > 1) return;
    w.tube(
      8,
      sides,
      (k) => {
        const t = lerp(end - cuff.wide / 0.6, end + 0.006, clamp(k * 1.15, 0, 1));
        const round = Math.sin(clamp(k, 0.04, 0.96) * Math.PI) ** 0.35;
        const r = armRadius(body, t) + ease(end) + cuff.thick * round - (k > 0.9 ? 0.005 : 0);
        return armFrame(t, r, r * 1.05);
      },
      (_, k, s) => ({
        skin: armSkin(lerp(end - cuff.wide / 0.6, end, k)),
        region: cuff.region,
        u: s * 0.24,
        v: k * cuff.wide,
        edge: Math.min(k, 1 - k) * cuff.wide,
        shade: k > 0.9 ? 0.6 : 1,
        fold: 0.1,
      }),
    );
  });
}

/** Bare arms from `from` down to the wrist, and the hands. */
export function buildArms(w: Pieces, body: Body, from: number, lod: number): void {
  w.both(() => {
    if (from < 0.97) {
      w.tube(
        [32, 16, 8, 4][lod]!,
        [16, 16, 4, 4][lod]!,
        (k) => {
          const t = lerp(Math.max(0, from - 0.06), 1.03, k);
          const r = armRadius(body, t);
          // Wrists are flat, forearms thicker on the outside.
          // The last ring is hidden in the hand.
          const end = 1 - 0.3 * smoothstep(1, 1.03, t);
          return armFrame(
            t,
            r * end * lerp(1, 0.78, smoothstep(0.8, 1, t)),
            r * end * lerp(1, 1.1, smoothstep(0.8, 1, t)),
          );
        },
        (_, k, s) => {
          const t = lerp(Math.max(0, from - 0.06), 1.03, k);
          // Below a sleeve it is dark.
          return {
            skin: armSkin(t),
            region: REGION.skin,
            u: s * 0.2,
            v: t * 0.6,
            shade: lerp(from > 0 ? 0.62 : 0.86, 1, smoothstep(0, 0.12, t - from + 0.01)),
          };
        },
        1,
        (p, c, k) => joinShoulder(body, p, c, lerp(Math.max(0, from - 0.06), 1.03, k), 0.002),
      );
    }
    hand(w, body, lod);
  });
}

/** Down along the hand, and out of its back. The palm looks at the thigh. */
const DOWN = unit([
  JOINT.wrist[0] - JOINT.elbow[0],
  JOINT.wrist[1] - JOINT.elbow[1],
  JOINT.wrist[2] - JOINT.elbow[2],
]);
const AHEAD = unit([-DOWN[2] * DOWN[0], -DOWN[2] * DOWN[1], 1 - DOWN[2] * DOWN[2]]);
const OUT = cross(AHEAD, DOWN).map((v) => -v) as P3;
export const HAND_AXES = { down: DOWN, out: (OUT[0] < 0 ? OUT.map((v) => -v) : OUT) as P3 };

/** Length from the wrist, place across, length and radius of the four fingers. */
const FINGERS = [
  [0.0885, 0.0272, 0.07, 0.0088],
  [0.0925, 0.0092, 0.078, 0.009],
  [0.0885, -0.0088, 0.072, 0.0086],
  [0.0805, -0.0255, 0.057, 0.0076],
] as const;

function hand(w: Pieces, body: Body, lod: number): void {
  const size = body.hand;
  const { down, out } = HAND_AXES;
  const at = (l: number, q: number, h: number): P3 =>
    [0, 1, 2].map(
      (i) => JOINT.wrist[i]! + (down[i]! * l + AHEAD[i]! * q + out[i]! * h) * size,
    ) as P3;
  const inHand = rigid(B.hand);
  if (lod > 1) {
    w.tube(
      4,
      4,
      (t) => {
        const [flat, wide] = spline(
          [
            [0.021, 0.026],
            [0.018, 0.04],
            [0.016, 0.042],
            [0.011, 0.034],
            [0.002, 0.006],
          ],
          t,
        ) as [number, number];
        const c = at(t * 0.165, 0, -0.03 * t * t);
        return { c, u: [flat, 0, 0], w: [0, 0, wide] };
      },
      () => ({ skin: inHand, region: REGION.skin }),
    );
    return;
  }
  // Palm: thin at the wrist, wide at the knuckles, with the ball of the thumb.
  w.grid(
    lod === 0 ? 16 : 8,
    16,
    (t, s) => {
      const a = s * TAU;
      const [flat, wide, shift] = spline(
        [
          [0.0155, 0.021, 0],
          [0.0185, 0.0272, 0],
          [0.0155, 0.0345, 0.0025],
          [0.0145, 0.0405, 0.002],
          [0.0128, 0.041, 0.0005],
          [0.0092, 0.0375, 0],
          [0.0005, 0.03, 0],
        ],
        t,
      ) as [number, number, number];
      const c = Math.cos(a);
      const q = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.85;
      let h = Math.sign(c) * Math.abs(c) ** 0.85 * flat;
      if (c < 0)
        h -=
          0.0075 * bell(q * wide - 0.021, 0.014) * bell(t - 0.36, 0.22) +
          0.0045 * bell(q * wide + 0.022, 0.012) * bell(t - 0.42, 0.25);
      // Knuckles and the hollows between them.
      if (c > 0)
        h += 0.0026 * bell(t - 0.86, 0.1) * Math.cos(((q * wide - 0.0092) / 0.018) * TAU) * c;
      return at(t * 0.111 - 0.012 - 0.004 * Math.abs(q) * t, q * wide + shift, h);
    },
    (_, t, s) => ({
      skin: inHand,
      region: REGION.skin,
      u: s * 0.2,
      v: 0.6 + t * 0.09,
      shade: 1 - 0.3 * bell(t - 1, 0.1),
    }),
    { closed: true },
  );
  const digit = (
    l0: number,
    q0: number,
    h0: number,
    long: number,
    radius: number,
    curl: number,
    spread: number,
    thumb: boolean,
  ): void => {
    // It starts thin inside of the palm and has a round tip.
    const thick = (t: number): number =>
      radius *
      lerp(1.05, 0.8, t) *
      lerp(0.45, 1, smoothstep(0, 0.2, t)) *
      (t > 0.86 ? Math.sqrt(Math.max(0, 1 - ((t - 0.86) / 0.14) ** 2)) : 1);
    w.grid(
      lod === 0 ? 16 : 8,
      8,
      (t, s) => {
        const a = s * TAU;
        const joint = 1 + 0.075 * bell(t - 0.42, 0.08) + 0.055 * bell(t - 0.72, 0.07);
        const r = thick(t) * joint;
        const l = t * long;
        if (thumb)
          return at(
            l0 + l * 0.8,
            q0 + l * 0.56 + Math.sin(a) * r * 0.9,
            h0 - l * 0.18 + Math.cos(a) * r - 0.0,
          );
        return at(l0 + l, q0 + l * spread + Math.sin(a) * r, h0 + Math.cos(a) * r * 0.94);
      },
      (_, t, s) => {
        const back = Math.cos(s * TAU);
        const nail = back > 0.55 && t > 0.8 && t < 0.97 ? 1 : 0;
        return {
          skin: inHand,
          region: REGION.finger,
          u: t * long * size,
          v: (back * thick(t) * 0.94 + (thumb ? -t * long * 0.18 : 0)) * size,
          edge: curl,
          shade:
            1 -
            0.36 * bell(Math.abs(Math.sin(s * TAU)) - 1, 0.35) * smoothstep(0.75, 0, t) -
            0.2 * smoothstep(0.12, 0, t),
          fold: nail,
        };
      },
      { closed: true },
    );
  };
  FINGERS.forEach(([l, q, long, r], i) =>
    digit(l - 0.009, q, 0.0012, long + 0.009, r, 0.92 + 0.07 * i, q * 0.7, false),
  );
  digit(0.022, 0.0215, -0.0075, 0.068, 0.0105, 0.34, 0, true);
}

/** Hem of tops that are tucked in, just below the waistband. */
const WAIST = 1.034;
/** Cloth billows a little above the belt. */
const tuck =
  (air: number) =>
  (y: number): number =>
    lerp(0.0045, air + 0.011 * bell(y - 1.1, 0.035), smoothstep(1.045, 1.085, y));

/** Ease of the sleeves, how far they reach and what else belongs to a top. */
export const SLEEVES: Record<Top, number> = {
  tee: 0.4,
  shirt: 1,
  rolled: 0.55,
  sweater: 1,
  jacket: 1,
  vest: 0.55,
  tunic: 0.72,
  robe: 0.93,
  dress: 0.34,
  sundress: 0,
  tank: 0,
  overalls: 0.4,
  blouse: 0.66,
};

/** Jackets lie closer at the neck, so that the collar covers their edge. */
const jacketEase = (y: number): number =>
  0.024 + 0.007 * smoothstep(1.2, 0.95, y) - 0.015 * smoothstep(1.36, 1.44, y);

/** Everything that covers the upper body. `tucked` tops end below the waistband. */
export function buildTop(w: Pieces, body: Body, top: Top, tucked: boolean, lod: number): void {
  const wide = Math.max(0, body.arm - 1);
  switch (top) {
    case 'tee':
    case 'overalls':
      tee(w, body, lod, REGION.panel, true, top === 'overalls', tucked);
      if (top === 'overalls') bib(w, body, lod);
      return;
    case 'tank': {
      const neck = scoop(0.085);
      drape(w, body, lod, {
        region: REGION.panel,
        neck: (d) => neck(d) - 0.012,
        hem: () => (tucked ? WAIST : 0.915),
        ease: tucked ? tuck(0.005) : (y) => lerp(0.0185, 0.005, smoothstep(0.95, 1.25, y)),
        sleeveless: true,
      });
      band(w, body, lod, (d) => neck(d) - 0.012, 0.005, REGION.second, 0.0035, 0.007);
      return;
    }
    case 'shirt':
    case 'rolled':
      shirt(w, body, lod, REGION.panel, top === 'rolled', false, tucked);
      return;
    case 'vest':
      shirt(w, body, lod, REGION.pale, true, true);
      drape(w, body, lod, {
        region: REGION.second,
        neck: vee(0.16, 0.75),
        hem: (d) => 0.93 - 0.035 * bell(d, 0.35),
        ease: (y) => 0.0155 + 0.006 * smoothstep(1.2, 0.95, y),
        open: (y) => 0.05 + 0.36 * smoothstep(1.26, 1.44, y) + 0.03 * smoothstep(1.05, 0.93, y),
        rows: 32,
        sleeveless: true,
      });
      if (lod < 2) {
        pocket(w, body, lod, REGION.second, 0.092, 1.05, 0.07, 0.06, 0.026, false);
        buttons(w, body, lod, REGION.second, 1.23, 0.97, 0.0185, 0.045);
      }
      return;
    case 'sweater': {
      const neck = crew(1.468);
      drape(w, body, lod, {
        region: REGION.knit,
        neck,
        hem: () => 0.905,
        ease: (y) => 0.0165 + 0.011 * bell(y - 0.97, 0.04) - 0.007 * smoothstep(0.93, 0.905, y),
        fold: () => 0.35,
      });
      band(w, body, lod, neck, 0.014, REGION.knit, 0.0085, 0.0145);
      sleeve(w, body, lod, {
        region: REGION.knit,
        end: 0.985,
        ease: (t) => 0.011 + 0.007 * bell(t - 0.88, 0.07) - 0.004 * smoothstep(0.93, 0.98, t),
        fold: 0.7,
      });
      return;
    }
    case 'jacket': {
      tee(w, body, lod, REGION.pale, false);
      drape(w, body, lod, {
        region: REGION.second,
        neck: (d) => 1.455 - 0.02 * bell(d, 0.3),
        hem: () => 0.885,
        ease: jacketEase,
        open: (y) => 0.17 + 0.15 * smoothstep(1.15, 1.42, y) + 0.1 * smoothstep(1.1, 0.9, y),
      });
      collar(w, body, lod, REGION.second, 0.056, 0.013, 0.42);
      sleeve(w, body, lod, {
        region: REGION.second,
        end: 0.965,
        ease: (t) => 0.0075 + 0.008 * smoothstep(0.02, 0.3, t) - 0.002 * smoothstep(0.6, 1, t),
        fold: 0.9,
        cuff: { wide: 0.032, thick: 0.0045, region: REGION.second },
      });
      if (lod < 2) {
        pocket(w, body, lod, REGION.second, 0.098, 1.01, 0.09, 0.095, 0.037, true);
        zip(w, body, lod);
      }
      return;
    }
    case 'tunic': {
      const neck = vee(0.115, 0.28);
      const flare = (y: number): number => 0.013 + 0.2 * Math.max(0, 0.93 - y);
      drape(w, body, lod, {
        region: REGION.main,
        neck,
        hem: (d) => 0.64 - 0.05 * bell(d, 1.2) - 0.05 * bell(Math.PI - d, 1.2),
        ease: flare,
        rows: 48,
        columns: 56,
        loose: 0.8,
        skirt: true,
        repeats: 9,
        folds: (y, a) =>
          smoothstep(1.0, 0.62, y) *
          (0.011 * Math.sin(a * 8 + 0.7) + 0.008 * Math.sin(a * 13 + y * 4)),
      });
      band(w, body, lod, neck, 0.014, REGION.trim, 0.0028, 0.008);
      sleeve(w, body, lod, {
        region: REGION.main,
        end: 0.72,
        ease: (t) => 0.012 + 0.022 * smoothstep(0.3, 0.72, t),
        loose: 0.4,
        drop: 0.012,
      });
      sash(w, body, lod, 0.022);
      return;
    }
    case 'robe':
      robe(w, body, lod);
      return;
    case 'dress':
    case 'sundress': {
      const bare = top === 'sundress';
      const neck = bare ? scoop(0.075) : vee(0.09, 0.42);
      const hem = bare ? 0.52 : 0.34;
      drape(w, body, lod, {
        region: REGION.main,
        neck: (d) => neck(d) - (bare ? 0.01 : 0),
        hem: () => hem,
        ease: (y) =>
          0.0065 +
          (bare ? 0.33 : 0.22) * Math.max(0, 1.0 - y) ** 1.05 +
          0.006 * bell(y - 1.05, 0.04),
        folds: (y, a) => {
          const k = smoothstep(1.05, hem, y);
          return (
            k * (bare ? 0.021 : 0.017) * Math.sin(a * 12 + 0.4) +
            k * 0.011 * Math.sin(a * 19 + y * 5) +
            0.0025 * bell(y - 1.0, 0.06) * Math.sin(a * 34)
          );
        },
        rows: 56,
        columns: 72,
        sleeveless: bare,
        loose: 1,
        skirt: true,
        repeats: 10,
        fold: (y) => 0.55 * bell(y - 1.05, 0.1) + 0.15,
      });
      band(w, body, lod, (d) => neck(d) - (bare ? 0.01 : 0), 0.006, REGION.second, 0.0034, 0.0085);
      if (!bare) {
        sleeve(w, body, lod, {
          region: REGION.main,
          end: 0.34,
          ease: (t) => 0.009 + 0.02 * smoothstep(0.12, 0.34, t),
          loose: 0.3,
        });
        placket(w, body, lod, 1.36, 0.42, 0.0085, (y) => 0.22 * Math.max(0, 1.0 - y) ** 1.05);
      }
      sash(w, body, lod, bare ? 0.016 : 0.014, 0.024);
      return;
    }
    case 'blouse': {
      const neck = scoop(0.05);
      drape(w, body, lod, {
        region: REGION.main,
        neck,
        hem: () => (tucked ? WAIST : 0.93),
        ease: tucked
          ? tuck(0.011)
          : (y) => 0.011 + 0.013 * bell(y - 1.0, 0.055) + 0.01 * smoothstep(1.02, 0.95, y),
        folds: (y, a) =>
          0.0036 * Math.sin(a * 26) * (smoothstep(1.3, 1.44, y) + smoothstep(1.12, 0.98, y)),
        columns: 64,
        fold: () => 0.8,
      });
      band(w, body, lod, neck, 0.012, REGION.trim, 0.0035, 0.009);
      sleeve(w, body, lod, {
        region: REGION.main,
        end: 0.66,
        ease: (t) =>
          0.012 + 0.03 * bell(t - 0.5, 0.15) + 0.008 * bell(t - 0.13, 0.05) + wide * 0.01,
        cuff: { wide: 0.02, thick: -0.012, region: REGION.trim },
        loose: 0.3,
        fold: 1,
      });
    }
  }
}

/** `under` lies tight, because something else is worn on top. */
function tee(
  w: Pieces,
  body: Body,
  lod: number,
  region: number,
  sleeves = true,
  under = !sleeves,
  tucked = false,
): void {
  // Below a jacket only the front of it shows. The rest would come through the collar.
  const round = crew(sleeves ? 1.462 : 1.45);
  const neck = sleeves ? round : (d: number): number => round(d) - 0.06 * smoothstep(0.45, 1.1, d);
  drape(w, body, lod, {
    region,
    neck,
    hem: () => (tucked ? WAIST : !sleeves ? 0.92 : under ? 0.995 : 0.89),
    ease: tucked
      ? tuck(0.009)
      : (y) =>
          under
            ? 0.0065 - (sleeves ? 0 : 0.0035 * smoothstep(1.2, 1.32, y))
            : lerp(0.021, 0.009, smoothstep(0.95, 1.28, y)),
  });
  band(
    w,
    body,
    lod,
    neck,
    sleeves ? 0.009 : 0.004,
    region === REGION.pale ? REGION.pale : REGION.second,
    0.0045,
    0.0085,
    sleeves ? Math.PI : 0.4,
  );
  if (sleeves)
    sleeve(w, body, lod, {
      region,
      end: 0.4,
      ease: (t) => 0.0075 + 0.011 * smoothstep(0.14, 0.4, t),
    });
}

function shirt(
  w: Pieces,
  body: Body,
  lod: number,
  region: number,
  rolled: boolean,
  under = false,
  tucked = false,
): void {
  const neck = vee(0.05, 0.22);
  drape(w, body, lod, {
    region,
    neck,
    // Shirts are longer in front and at the back than at the sides.
    hem: (d) => (tucked ? WAIST : under ? 0.995 : 0.872 + 0.03 * bell(d - 1.57, 0.5)),
    ease: tucked
      ? tuck(0.0105)
      : (y) => (under ? 0.0085 : lerp(0.023, 0.0105, smoothstep(0.95, 1.28, y))),
    fold: (y) => lerp(0.22, 0.8, bell(y - 1.04, 0.1)),
  });
  collar(w, body, lod, region, 0.043, 0.0115);
  if (!under)
    placket(
      w,
      body,
      lod,
      1.425,
      tucked ? 1.045 : 0.885,
      tucked ? 0 : 0.0125,
      tucked ? tuck(0.0105) : (y) => 0.0125 * smoothstep(1.28, 0.95, y),
    );
  else if (lod === 0) buttons(w, body, lod, REGION.trim, 1.4, 1.31, 0.007, 0);
  sleeve(w, body, lod, {
    region,
    end: rolled ? 0.55 : 0.99,
    ease: (t) =>
      0.0085 +
      (rolled
        ? 0.004 * smoothstep(0.2, 0.5, t)
        : 0.007 * bell(t - 0.86, 0.1) +
          0.002 * smoothstep(0.2, 0.5, t) -
          0.003 * smoothstep(0.92, 1, t)),
    fold: 0.9,
    cuff: rolled ? { wide: 0.036, thick: 0.0075, region } : { wide: 0.04, thick: 0.003, region },
  });
  if (lod < 2 && !under)
    pocket(w, body, lod, region, 0.078, 1.262, 0.078, 0.07, 0.0145, false, true);
}

/** Strip with buttons along the middle of the front. */
function placket(
  w: Pieces,
  body: Body,
  lod: number,
  top: number,
  bottom: number,
  ease: number,
  extra: (y: number) => number = () => 0,
): void {
  if (lod > 1) return;
  w.grid(
    [40, 24][lod]!,
    8,
    (t, s) => {
      const y = lerp(top, bottom, t);
      const x = lerp(0.0155, -0.0155, s);
      const p = torso(
        body,
        y,
        FRONT,
        ease + extra(y),
        (body.seated ? 0.0075 : 0.0026) - 0.003 * smoothstep(0.75, 1, Math.abs(s * 2 - 1)),
      );
      return [x, y, p[2]];
    },
    (p, t, s) => ({
      skin: skirtSkin(body, p, 0),
      region: REGION.placket,
      u: (0.5 - s) * 0.031,
      v: t * (top - bottom),
      edge: 0.0155 - Math.abs(0.5 - s) * 0.031,
      shade: 1,
      fold: 0.2,
    }),
  );
}

function buttons(
  w: Pieces,
  body: Body,
  lod: number,
  region: number,
  top: number,
  bottom: number,
  ease: number,
  side: number,
): void {
  if (lod > 0) return;
  for (let i = 0; i < 4; i++) {
    const y = lerp(top, bottom, i / 3);
    const a = FRONT - side * 1.6;
    const p = torso(body, y, a, ease + 0.0045);
    w.block(
      p,
      [0.0062, 0.0062, 0.0028],
      () => ({ skin: trunkSkin(p), region: region === REGION.second ? REGION.metal : REGION.trim }),
      8,
      8,
      0.8,
    );
  }
}

/** Patch pocket that hugs the body. */
function pocket(
  w: Pieces,
  body: Body,
  lod: number,
  region: number,
  x: number,
  y: number,
  wide: number,
  high: number,
  ease: number,
  flap: boolean,
  single = false,
): void {
  const build = (): void => {
    const put = (px: number, py: number, grow: number): P3 => {
      // Finds the angle that belongs to a distance from the middle.
      let a = FRONT;
      for (let i = 0; i < 7; i++) {
        const p = torso(body, py, a, grow);
        a += (p[0] - px) * 3.4;
        a = clamp(a, -0.2, FRONT + 0.2);
      }
      return torso(body, py, a, grow);
    };
    w.grid(
      8,
      8,
      (t, s) => {
        const round = 0.16 * smoothstep(0.72, 1, t);
        const k = lerp(-0.5 + round * 0.5, 0.5 - round * 0.5, 1 - s);
        const rim = Math.min(Math.min(s, 1 - s) * 4, (1 - t) * 4, 1);
        return put(x + k * wide, y + high / 2 - t * high, ease + 0.0036 * Math.sqrt(rim) - 0.0008);
      },
      (p, t, s) => ({
        skin: trunkSkin(p),
        region,
        u: s * wide,
        v: -t * high,
        edge: Math.max(
          0.0006,
          Math.min(Math.min(s, 1 - s) * wide, (1 - t) * high, t * high + 0.004),
        ),
        shade: 0.97 - 0.2 * bell(t, 0.1),
        fold: 0.25,
      }),
    );
    if (!flap && !single) return;
    if (single) return;
    w.grid(
      8,
      8,
      (t, s) => {
        const k = lerp(-0.53, 0.53, 1 - s);
        const point = 0.014 * (1 - Math.abs(k) * 2);
        return put(
          x + k * wide,
          y + high / 2 + 0.006 - t * (0.026 + point),
          ease + 0.0075 * Math.sin(Math.min(1, t * 2 + 0.05) * 1.57),
        );
      },
      (p, t, s) => ({
        skin: trunkSkin(p),
        region,
        u: s * wide,
        v: t * 0.04,
        edge: Math.min(Math.min(s, 1 - s) * wide, (1 - t) * 0.04) + 0.0004,
        shade: 1,
        fold: 0.1,
      }),
    );
    if (lod === 0) {
      const p = put(x, y + high / 2 - 0.022, ease + 0.0095);
      w.block(
        p,
        [0.006, 0.006, 0.0025],
        () => ({ skin: trunkSkin(p), region: REGION.metal }),
        8,
        8,
        0.8,
      );
    }
  };
  if (single) build();
  else w.both(build);
}

function zip(w: Pieces, body: Body, lod: number): void {
  if (lod > 0) return;
  w.both(() => {
    w.grid(
      40,
      8,
      (t, s) => {
        const y = lerp(1.43, 0.892, t);
        const gap = 0.17 + 0.15 * smoothstep(1.15, 1.42, y) + 0.1 * smoothstep(1.1, 0.9, y);
        const grow = jacketEase(y) + 0.002 - 0.004 * s;
        return torso(body, y, FRONT - gap - 0.006 + s * 0.05, grow);
      },
      (p, t, s) => ({
        skin: trunkSkin(p),
        region: s > 0.55 ? REGION.metal : REGION.rubber,
        u: s * 0.01,
        v: t * 0.54,
        shade: 0.8 + 0.2 * Math.sin(t * 540),
      }),
    );
  });
}

/** Belt of cloth with a knot. */
function sash(w: Pieces, body: Body, lod: number, ease: number, half = 0.03): void {
  if (lod > 2) return;
  w.grid(
    8,
    [48, 24, 8][lod]!,
    (t, s) => {
      const a = FRONT + Math.PI + s * TAU;
      const y = 1.052 + lerp(half, -half, t);
      return torso(
        body,
        y,
        a,
        ease +
          0.0065 * Math.sin(t * Math.PI) ** 0.5 +
          (lod === 0 ? 0.0016 * Math.sin(t * 16 + Math.sin(a * 3) * 1.6) : 0) -
          0.003,
      );
    },
    (p, t, s) => ({
      skin: trunkSkin(p),
      region: REGION.second,
      u: s * 0.96,
      v: t * half * 2,
      edge: 0.08,
      shade: 1 - 0.25 * Math.abs(t - 0.5) * 2,
      fold: 0.9,
    }),
    { closed: true },
  );
  if (lod > 1) return;
  const knot = torso(body, 1.05, FRONT - 0.42, ease + 0.013);
  w.block(
    knot,
    [0.019, 0.017, 0.013],
    () => ({ skin: trunkSkin(knot), region: REGION.second, edge: 0.08, fold: 1 }),
    8,
    8,
    0.85,
  );
  for (const [i, side] of [-1, 1].entries()) {
    w.grid(
      16,
      8,
      (t, s) => {
        const y = 1.045 - t * (0.23 + i * 0.05);
        const wide = 0.013 + 0.016 * t;
        const a = FRONT - 0.42 - side * 0.04 * t;
        const p = torso(
          body,
          y,
          a,
          ease + 0.25 * Math.max(0, 0.98 - y),
          0.017 + 0.005 * Math.sin(s * 7 + t * 5),
        );
        return [p[0] + (0.5 - s) * 2 * wide + side * 0.012 * t, y, p[2]];
      },
      (p, t, s) => ({
        skin: skirtSkin(body, p, 0.6 * t),
        region: REGION.second,
        u: s * 0.05,
        v: y01(t),
        edge: (1 - t) * 0.25,
        shade: 1,
        fold: 0.8,
      }),
    );
  }
}
const y01 = (t: number): number => t * 0.25;

/** Long open coat with wide sleeves that is wrapped around and tied. */
function robe(w: Pieces, body: Body, lod: number): void {
  const long = (y: number): number => 0.012 + 0.2 * Math.max(0, 0.98 - y);
  const folds = (y: number, a: number): number =>
    smoothstep(1.0, 0.3, y) * (0.016 * Math.sin(a * 9 + 0.5) + 0.011 * Math.sin(a * 15 + y * 5));
  const neck = (d: number): number => 1.462 - 0.2 * Math.max(0, 1 - d / 0.4) ** 0.8;
  drape(w, body, lod, {
    region: REGION.main,
    neck,
    hem: () => 0.17,
    ease: long,
    folds,
    rows: 64,
    columns: 64,
    loose: 1,
    skirt: true,
    repeats: 9,
    fold: (y) => 0.3 + 0.5 * bell(y - 1.05, 0.12),
  });
  if (lod < 3) {
    // The bands of the two sides cross each other.
    for (const side of [1, -1]) {
      w.grid(
        [48, 24, 8][lod]!,
        [8, 8, 4][lod]!,
        (t, s) => {
          const y = lerp(1.462, 0.19, t);
          const over = smoothstep(1.46, 1.1, y);
          const back = smoothstep(0.1, 0, t);
          const x =
            side * lerp(0.062, -0.014 * (side > 0 ? 1 : 0.4), over ** 0.75) + (0.5 - s) * 0.044;
          const a = Math.acos(clamp(x / Math.abs(torso(body, y, 0, long(y))[0]), -1, 1));
          const p = torso(
            body,
            y,
            a,
            long(y) + folds(y, a),
            (body.seated ? 0.007 : 0.004) +
              (side > 0 ? 0.003 : 0) -
              0.003 * smoothstep(0.6, 1, Math.abs(s * 2 - 1)),
          );
          return [x, y + back * 0.004, p[2] - back * 0.02];
        },
        (p, t, s) => ({
          skin: skirtSkin(body, p, 0.7),
          region: REGION.second,
          u: s * 0.044,
          v: t * 1.27,
          edge: Math.min(s, 1 - s) * 0.044 + 0.0004,
          shade: 1,
          fold: 0.25,
        }),
      );
    }
  }
  sleeve(w, body, lod, {
    region: REGION.main,
    end: 0.9,
    ease: (t) => 0.014 + 0.048 * smoothstep(0.35, 0.9, t),
    loose: 0.6,
    drop: 0.035,
    fold: 0.7,
  });
  sash(w, body, lod, 0.021, 0.038);
}

/** Bib and straps of dungarees. */
function bib(w: Pieces, body: Body, lod: number): void {
  w.grid(
    [24, 16, 4, 4][lod]!,
    [24, 16, 4, 4][lod]!,
    (t, s) => {
      const y = lerp(1.31, 1.03, t);
      const wide = lerp(0.42, 0.62, t ** 1.5) * (1 + 1.6 * smoothstep(0.75, 1, t));
      const rim = Math.min(1, Math.min(s, 1 - s) * 12, t * 12 + 0.1);
      return torso(body, y, FRONT + lerp(-wide, wide, s), 0.014 + 0.004 * Math.sqrt(rim));
    },
    (p, t, s) => ({
      skin: trunkSkin(p),
      region: REGION.legs,
      u: s * 0.24,
      v: -t * 0.28,
      edge: Math.min(Math.min(s, 1 - s) * 0.22, t * 0.28) + 0.0006,
      shade: 1,
      fold: 0.4,
    }),
  );
  if (lod < 2) {
    pocket(w, body, lod, REGION.legs, 0, 1.2, 0.115, 0.085, 0.019, false, true);
  }
  if (lod > 2) return;
  w.both(() => {
    w.grid(
      [32, 16, 8][lod]!,
      [8, 8, 4][lod]!,
      (t, s) => {
        // From the bib over the shoulder and down the back.
        const across = (0.5 - s) * 0.034;
        const lie = (y: number, x: number, side: 1 | -1): P3 => {
          const turn = Math.acos(clamp(x / Math.abs(torso(body, y, 0, 0.012)[0]), -1, 1));
          return torso(body, y, side * turn, 0.0195);
        };
        const high = 1.437;
        const [front, back] = [lie(high, 0.077, 1), lie(high, 0.077, -1)];
        if (t < 0.4) {
          const k = t / 0.4;
          const p = lie(lerp(1.29, high, k), lerp(0.066, 0.077, k), 1);
          return [p[0] + across, p[1], p[2]];
        }
        if (t < 0.52) {
          const k = (t - 0.4) / 0.12;
          return [
            0.077 + across,
            lerp(front[1], back[1], k) + 0.007 * Math.sin(k * Math.PI),
            lerp(front[2], back[2], k),
          ];
        }
        const k = (t - 0.52) / 0.48;
        const p = lie(lerp(high, 1.04, k), lerp(0.077, 0.05, k), -1);
        return [p[0] + across, p[1], p[2]];
      },
      (p, t, s) => ({
        skin: trunkSkin(p),
        region: REGION.legs,
        u: s * 0.034,
        v: t * 0.8,
        edge: Math.min(s, 1 - s) * 0.034 + 0.0004,
        shade: 1,
        fold: 0.1,
      }),
      { flip: true },
    );
    if (lod === 0) {
      const p = torso(body, 1.292, FRONT - 0.4, 0.0245);
      w.block(
        p,
        [0.013, 0.0105, 0.004],
        () => ({ skin: trunkSkin(p), region: REGION.metal }),
        8,
        8,
        0.4,
      );
    }
  });
}

/** Trousers, skirts and bare legs. `belt` is part of the waistband. */
export function buildBottom(
  w: Pieces,
  body: Body,
  bottom: Bottom,
  boots: boolean,
  lod: number,
  /** Something long is worn above. Nothing may come through it. */
  covered = false,
): void {
  if (bottom === 'skirt' || bottom === 'longSkirt') {
    const hem = bottom === 'skirt' ? 0.5 : 0.2;
    const flare = bottom === 'skirt' ? 0.26 : 0.17;
    drape(w, body, lod, {
      region: REGION.legs,
      neck: () => 1.055,
      hem: () => hem,
      ease: (y) => 0.0045 + flare * Math.max(0, 1.0 - y),
      folds: (y, a) =>
        smoothstep(1.05, hem, y) * (0.02 * Math.sin(a * 11) + 0.01 * Math.sin(a * 17 + y * 6)) +
        0.002 * bell(y - 1.0, 0.05) * Math.sin(a * 40),
      rows: 40,
      columns: 64,
      loose: 0.9,
      skirt: true,
      repeats: 10,
      fold: () => 0.25,
    });
    waistband(w, body, lod, REGION.legs);
  }
  if (bottom === 'bare' || bottom === 'skirt' || bottom === 'longSkirt' || bottom === 'shorts') {
    const from = bottom === 'shorts' ? 0.66 : bottom === 'longSkirt' ? 0.4 : 0.74;
    w.both(() => {
      w.grid(
        [40, 16, 8, 4][lod]!,
        [16, 16, 4, 4][lod]!,
        (t, s) => {
          const y = lerp(from, 0.055, t);
          const a = s * TAU;
          const p = leg(body, y, a, 0);
          // Kneecap, shin and ankle bones.
          const front = Math.max(0, Math.sin(a));
          p[2] += front * (0.006 * bell(y - 0.505, 0.03) - 0.003 * bell(y - 0.455, 0.02));
          p[0] += Math.sign(Math.cos(a)) * 0.0055 * bell(y - 0.092, 0.014) * Math.abs(Math.cos(a));
          return p;
        },
        (p, t, s) => ({
          skin: legSkin(p),
          region: REGION.skin,
          u: s * 0.3,
          v: p[1],
          shade:
            1 -
            0.35 * smoothstep(0.1, 0, t) -
            0.12 * bell(p[1] - 0.47, 0.012) * Math.max(0, Math.sin(s * TAU)),
        }),
        { closed: true },
      );
    });
  }
  if (bottom !== 'trousers' && bottom !== 'wide' && bottom !== 'shorts') return;
  // The hem ends above the shoe and rises to the front, so that the whole shoe shows. Far away
  // it hides the ankle.
  const short = lod < 2 && !boots && bottom !== 'shorts';
  const end =
    bottom === 'shorts'
      ? 0.53
      : boots
        ? 0.2
        : (bottom === 'wide' ? 0.075 : 0.085) + (short ? 0.032 : 0);
  const rise = (y: number, a: number): number =>
    short ? 0.012 * Math.sin(a) * smoothstep(0.3, 0.13, y) : 0;
  const air = (y: number): number =>
    covered ? lerp(0.0035, loose(y), smoothstep(0.64, 0.52, y)) : loose(y);
  const loose = (y: number): number => {
    const down = smoothstep(0.86, 0.1, y);
    if (bottom === 'wide') return 0.012 + 0.046 * down;
    if (bottom === 'shorts') return 0.012 + 0.03 * smoothstep(0.86, 0.5, y);
    const tight = boots ? 0.01 * smoothstep(0.34, 0.22, y) : 0.011 * smoothstep(0.36, 0.13, y);
    return 0.0105 + 0.017 * down - tight;
  };
  w.both(() => {
    const rows = [bottom === 'shorts' ? 32 : 56, 16, 8, 4][lod]!;
    w.grid(
      rows,
      [24, 16, 8, 4][lod]!,
      (t, s) => {
        const inner = lod < 2 && t > 0.999;
        const a = s * TAU;
        const flat = lerp(1.055, end, Math.min(1, t * (lod < 2 ? 1 + 1 / rows : 1)));
        const y = flat + rise(flat, a);
        let grow = air(y);
        if (lod === 0) {
          // Cloth gathers behind the knee, at the crotch and on the shoe.
          const c = Math.cos(a - 0.4);
          grow +=
            0.0034 * bell(y - 0.5, 0.06) * Math.sin(y * 150 + c * 2.2) * (0.6 - 0.4 * Math.sin(a));
          if (bottom === 'trousers' && !boots)
            grow += 0.0052 * bell(y - 0.15, 0.055) * Math.sin(y * 120 + c * 1.6);
          if (bottom === 'wide') grow += 0.008 * smoothstep(0.7, 0.1, y) * Math.sin(a * 5 + 1);
          grow +=
            0.0024 * bell(y - 0.85, 0.05) * Math.sin(y * 130 + a * 2) * Math.max(0, Math.sin(a));
        }
        const p = leg(body, y, a, grow - (inner ? 0.007 : 0));
        if (inner) p[1] += 0.004;
        // A crease on the front of the leg.
        if (lod < 2 && bottom === 'wide')
          p[2] +=
            0.006 * bell(Math.cos(a), 0.12) * Math.sign(Math.sin(a)) * smoothstep(0.85, 0.6, y);
        return p;
      },
      (p, t, s) => {
        const a = s * TAU;
        const crotch = bell(p[1] - 0.83, 0.05) * smoothstep(0.35, 0.95, -Math.cos(a));
        return {
          skin: legSkin(p, bottom === 'wide' ? 0.5 * smoothstep(0.6, 0.1, p[1]) : 0),
          region: REGION.legs,
          u: s * 0.36,
          v: p[1],
          edge: p[1] - end - rise(p[1], a),
          shade: 1 - 0.55 * crotch - (t > 0.999 ? 0.45 : 0) - 0.2 * smoothstep(1.0, 1.05, p[1]),
          fold:
            0.16 +
            0.6 * bell(p[1] - 0.5, 0.09) +
            0.4 * bell(p[1] - 0.86, 0.07) +
            (bottom === 'trousers' ? 0.4 * bell(p[1] - 0.14, 0.06) : 0),
        };
      },
      { closed: true },
    );
    if (lod === 0 && !covered) {
      // Pocket openings at the hips.
      w.grid(
        8,
        8,
        (t, s) => {
          const y = lerp(1.022, 0.905, t);
          const a = lerp(0.98, 0.42, t ** 0.7) - (s - 0.5) * 0.075;
          return leg(body, y, a, air(y) + 0.0032 * Math.sin(Math.PI * s) - 0.0006);
        },
        (p, t, s) => ({
          skin: legSkin(p),
          region: REGION.legs,
          u: s * 0.018,
          v: t * 0.13,
          edge: Math.min(s, 1 - s) * 0.018 + 0.003,
          shade: s < 0.3 ? 0.45 : 1,
          fold: 0,
        }),
        { flip: true },
      );
    }
  });
  if (!covered) waistband(w, body, lod, REGION.legs);
}

function waistband(w: Pieces, body: Body, lod: number, region: number): void {
  if (lod > 1) return;
  w.grid(
    8,
    [48, 24][lod]!,
    (t, s) =>
      torso(
        body,
        lerp(1.064, 1.026, t),
        FRONT + Math.PI + s * TAU,
        0.0105 + 0.004 * Math.sin(Math.PI * clamp(t, 0.04, 0.96)) ** 0.4,
      ),
    (p, t, s) => ({
      skin: trunkSkin(p),
      region,
      u: s * 0.96,
      v: t * 0.038,
      edge: Math.min(t, 1 - t) * 0.038 + 0.0004,
      shade: 1,
      fold: 0.1,
    }),
    { closed: true },
  );
}

/** Leather belt with a buckle. It lies on whatever covers the waist, `ease` metres above the skin. */
export function buildBelt(w: Pieces, body: Body, ease: number, lod: number): void {
  if (lod > 1) return;
  w.grid(
    8,
    [48, 24][lod]!,
    (t, s) =>
      torso(
        body,
        lerp(1.064, 1.03, t),
        FRONT + Math.PI + s * TAU,
        ease + 0.0038 * Math.sin(Math.PI * clamp(t, 0.03, 0.97)) ** 0.3,
      ),
    (p, t, s) => ({
      skin: trunkSkin(p),
      region: REGION.leather,
      u: s * 0.96,
      v: t * 0.034,
      edge: Math.min(t, 1 - t) * 0.034 + 0.0004,
      shade: 1,
    }),
    { closed: true },
  );
  const z = torso(body, 1.047, FRONT, ease + 0.006)[2];
  w.grid(
    lod === 0 ? 24 : 16,
    8,
    (t, s) => {
      // A rounded frame.
      const a = t * TAU;
      const pow = (v: number): number => Math.sign(v) * Math.abs(v) ** 0.45;
      const b = s * TAU;
      const r = 1 + 0.12 * Math.cos(b);
      return [
        pow(Math.cos(a)) * 0.0225 * r,
        1.047 + pow(Math.sin(a)) * 0.0205 * r,
        z + 0.0028 * Math.sin(b),
      ];
    },
    (p) => ({ skin: trunkSkin(p), region: REGION.metal }),
    { closed: true, flip: true },
  );
}

/** Shoes, always with a sole. The foot is a little longer than in the skeleton. */
export function buildShoes(w: Pieces, body: Body, shoe: Shoe, lod: number, coloured = false): void {
  const [ax, , az] = JOINT.ankle;
  const foot = rigid(B.foot);
  const upper = shoe !== 'sneakers' ? REGION.leather : coloured ? REGION.second : REGION.pale;
  // Pale sneakers have a collar and laces in another colour.
  const accent = shoe === 'sneakers' && !coloured ? REGION.second : upper;
  const slim = lerp(1, body.leg, 0.4) * lerp(1, body.hand, 0.6);
  /** Half width and height of a foot for the distance to the ankle, from heel to toe. */
  const outline: readonly (readonly number[])[] = [
    [-0.0625, 0, 0.026, 0],
    [-0.058, 0.0185, 0.052, 0],
    [-0.04, 0.0305, 0.072, 0],
    [-0.01, 0.0325, 0.082, 0.001],
    [0.025, 0.0335, 0.074, 0.003],
    [0.06, 0.037, 0.058, 0.004],
    [0.1, 0.0425, 0.045, 0.004],
    [0.135, 0.0415, 0.0365, 0.001],
    [0.162, 0.034, 0.0295, -0.003],
    [0.1755, 0.0235, 0.024, -0.0055],
    [0.1825, 0.0125, 0.019, -0.0075],
    [0.185, 0, 0.013, -0.008],
  ];
  const sole =
    shoe === 'boots' ? 0.024 : shoe === 'sneakers' ? 0.022 : shoe === 'sandals' ? 0.016 : 0.014;
  const paint =
    (region: number, extra: Partial<Vertex> = {}): Paint =>
    (_, t, s) => ({ skin: foot, region, u: s * 0.2, v: t * 0.27, ...extra });
  const raise = (z: number): number => 0.011 * smoothstep(0.12, 0.185, z) + 0.002;
  w.both(() => {
    // Sole with a flat bottom and a clear edge.
    w.grid(
      [24, 16, 4, 4][lod]!,
      [16, 8, 4, 4][lod]!,
      (t, s) => {
        const [z, half, , shift] = spline(outline, t) as [number, number, number, number];
        const a = s * TAU;
        const pow = (v: number, k: number): number => Math.sign(v) * Math.abs(v) ** k;
        const wide =
          (half + (shoe === 'sandals' ? 0.004 : 0.0055) * Math.min(1, Math.max(0, half) / 0.013)) *
          slim;
        const waist =
          shoe === 'shoes' ? 0.86 + 0.14 * Math.abs(smoothstep(-0.02, 0.09, z) * 2 - 1) : 1;
        const heel = shoe === 'shoes' || shoe === 'boots' ? 1 : 0;
        const arch = heel * 0.007 * smoothstep(-0.018, -0.005, z) * smoothstep(0.075, 0.03, z);
        const flat = Math.sqrt(Math.min(1, Math.max(0, half) / 0.013));
        const y = pow(Math.sin(a), 0.35) * sole * 0.5 * flat + sole * 0.5;
        return [
          ax + shift - pow(Math.cos(a), 0.55) * wide * waist,
          raise(z) + Math.max(y, arch),
          az + z * 1.03 + 0.001,
        ];
      },
      (p, t, s) => ({
        skin: foot,
        region: REGION.sole,
        u: s * 0.2,
        v: t * 0.27,
        shade: lerp(0.62, 1, smoothstep(0, 0.012, p[1])),
      }),
      { closed: true },
    );
    const bare = shoe === 'sandals';
    w.grid(
      [24, 16, 4, 4][lod]!,
      [16, 16, 4, 4][lod]!,
      (t, s) => {
        const [z, half, height, shift] = spline(outline, t) as [number, number, number, number];
        const a = s * TAU;
        const c = Math.cos(a);
        const d = Math.sin(a);
        const grow = bare ? -0.003 : 0.0025;
        const top = (bare ? height * 0.9 : height) - sole * 0.35;
        let y = d > 0 ? d ** 0.92 * top : d * 0.004;
        const x =
          Math.sign(c) *
          Math.abs(c) ** 0.86 *
          (half + grow) *
          slim *
          (1 - 0.12 * Math.max(0, d) ** 2);
        if (bare && lod === 0 && z > 0.118 && d > -0.2) {
          // Toes.
          const toes = Math.cos(((x + 0.003) / 0.0155) * TAU);
          y +=
            0.0032 * toes * smoothstep(0.118, 0.15, z) -
            0.002 * bell(z - 0.13, 0.01) * smoothstep(0.118, 0.13, z);
        }
        if (shoe === 'shoes' || shoe === 'boots')
          y += 0.0022 * bell(z - 0.112, 0.006) * Math.max(0, d);
        return [ax + shift - x, raise(z) + sole + Math.max(y, -0.004) - 0.002, az + z];
      },
      bare
        ? (_, t, s) => ({
            skin: foot,
            region: REGION.skin,
            u: s * 0.2,
            v: t * 0.27,
            shade: lerp(0.55, 1, smoothstep(-0.1, 0.5, Math.sin(s * TAU))),
          })
        : (_, t, s) => ({
            skin: foot,
            region: upper,
            u: s * 0.2,
            v: t * 0.27,
            edge: Math.sin(s * TAU) > -0.1 ? 0.004 + 0.1 * Math.max(0, Math.sin(s * TAU)) : 0.003,
            shade: lerp(0.6, 1, smoothstep(-0.1, 0.35, Math.sin(s * TAU))),
          }),
      { closed: true },
    );
    if (lod > 2) return;
    if (shoe !== 'boots' && lod < 2) {
      // Socks, or the ankles above sandals, up into the trousers.
      w.grid(
        lod === 0 ? 6 : 2,
        lod === 0 ? 16 : 8,
        (t, s) => {
          const a = s * TAU;
          const y = lerp(bare ? 0.19 : 0.17, bare ? 0.05 : 0.08, t);
          const { x, z, r } = legAt(body, y);
          const grow = bare ? -0.0015 : 0.0028 - (t < 0.01 ? 0.004 : 0);
          return [x + Math.cos(a) * (r + grow), y, z + Math.sin(a) * (r + grow)];
        },
        (p, t, s) => ({
          skin: legSkin(p),
          region: bare ? REGION.skin : REGION.pale,
          u: s * 0.3,
          v: p[1],
          edge: bare ? undefined : (1 - t) * 0.09,
          shade: 0.62 + 0.3 * t,
        }),
        { closed: true },
      );
    }
    if (bare) {
      if (lod > 1) return;
      const strap = (z0: number, wide: number, lean: number): void => {
        w.grid(
          8,
          16,
          (t, s) => {
            const z = z0 + (0.5 - t) * wide + lean * Math.cos(s * Math.PI);
            const k = clamp((z + 0.062) / 0.245, 0, 1);
            const [, half, height, shift] = spline(outline, k) as [number, number, number, number];
            const a = s * Math.PI;
            return [
              ax + shift + Math.cos(a) * (half + 0.0022) * slim,
              raise(z) +
                sole -
                0.004 +
                Math.sin(a) ** 0.8 * height * 0.93 +
                0.001 * Math.sin(t * Math.PI),
              az + z,
            ];
          },
          paint(REGION.leather),
          { flip: true },
        );
      };
      strap(0.105, 0.026, 0.006);
      strap(0.045, 0.018, -0.008);
      return;
    }
    // Opening around the ankle, or the shaft of a boot.
    const high = shoe === 'boots' ? 0.225 : shoe === 'sneakers' ? 0.106 : 0.092;
    w.grid(
      [8, 8, 4][lod]!,
      [24, 16, 4][lod]!,
      (t, s) => {
        const a = s * TAU;
        const y = lerp(high - 0.006 * Math.max(0, Math.sin(a)), 0.058, t);
        const { x, z, r } = legAt(body, y);
        const grow = lerp(shoe === 'boots' ? 0.0165 : 0.0055, 0.0065, t) - (t < 0.01 ? 0.004 : 0);
        return [
          x + Math.cos(a) * (r + grow),
          y,
          z + Math.sin(a) * (r + grow) * (1 + 0.32 * t) + 0.006 * t,
        ];
      },
      (p, t, s) => ({
        skin: shoe === 'boots' ? legSkin(p) : foot,
        region: accent,
        u: s * 0.3,
        v: t * 0.1,
        edge: t * 0.1 + 0.0006,
        shade: t < 0.01 ? 0.5 : 1,
        fold: shoe === 'boots' ? 0.5 : 0,
      }),
      { closed: true },
    );
    if (lod > 0 || shoe === 'shoes') return;
    // Laces.
    for (let i = 0; i < 4; i++) {
      const z = 0.03 + i * 0.0165;
      const [, half, height, shift] = spline(outline, clamp((z + 0.062) / 0.245, 0, 1)) as [
        number,
        number,
        number,
        number,
      ];
      w.tube(
        8,
        8,
        (t) => {
          const k = (t - 0.5) * 1.5;
          return {
            c: [
              ax + shift + Math.sin(k) * half * 0.86,
              raise(z) + sole + Math.cos(k) ** 0.8 * (height - sole * 0.35) + 0.0012,
              az + z + (t - 0.5) * 0.012 * (i % 2 ? 1 : -1),
            ],
            u: [0, 0.0022, 0],
            w: [0, 0, 0.003],
          };
        },
        paint(coloured || shoe === 'boots' ? REGION.pale : accent),
      );
    }
  });
}
