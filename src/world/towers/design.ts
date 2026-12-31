import type { Lot } from '../plan/buildings.ts';
import { clamp, lerp, Random, smoothstep } from '../random.ts';
import type { SurfaceName } from '../surface.ts';
import type { Tint } from './draft.ts';
import { lobbyOf, type LobbyKind } from './lobby-list.ts';
import { blend, grow, plan, type Plan } from './shape.ts';

export const FLOOR = 3.4;
/** The open base with arcades and lobby is four floors high. */
export const BASE = FLOOR * 4;
export const PLINTH = 0.15;
export const DEEP = -6;

export type Family = 'helix' | 'wave' | 'exo' | 'blades' | 'pods' | 'lily' | 'sail';
export const FAMILIES: readonly Family[] = [
  'helix',
  'wave',
  'exo',
  'blades',
  'pods',
  'lily',
  'sail',
];

/** What a facade is made of. The form of a tower and its finish are chosen apart. */
export type Finish = 'pearl' | 'timber' | 'clay' | 'bronze' | 'verdant';
export const FINISHES: readonly Finish[] = ['pearl', 'timber', 'clay', 'bronze', 'verdant'];

/** Marks the finish in the wear of a glass front. The shader reads it as whole tenths. */
export const FRONT_MARK: Record<Finish | 'landmark', number> = {
  landmark: 0,
  pearl: 0.1,
  timber: 0.2,
  clay: 0.3,
  bronze: 0.4,
  verdant: 0.5,
};

export interface Palette {
  finish: Finish | 'landmark';
  shell: Tint;
  /** Second shell colour for slabs, soffits and accents. */
  accent: Tint;
  /** Spandrels and fins of the glass front. */
  front: Tint;
  /** Everything that stands in front of the glass: bones, fins, nets, ribbons and columns. */
  frame: SurfaceName;
  frameTint: Tint;
  frameWear: number;
  /** Warm light under ceilings and beside paths. */
  light: Tint;
  /** Lines of light in the facade. */
  glow: Tint;
}

export type Skin = 'fins' | 'waves' | 'bones' | 'blade' | 'bands' | 'gills' | 'weave' | 'core';

/** A part of the building with walls. Its plan may change with the height. */
export interface Body {
  y0: number;
  y1: number;
  /** Plan at a height in metres above the ground floor. */
  at: (y: number) => Plan;
  skin: Skin;
  /** Rounded top and bottom edges, in metres. */
  round: number;
  /** How often its plan is sampled for collision, and with how many boxes. */
  slices: number;
  boxes: number;
}

/** A planted floor under the open sky or under a high ceiling. */
export interface Terrace {
  y: number;
  outline: Plan;
  /** What stands on it. */
  core: Plan | null;
  /** Height up to the next ceiling. */
  headroom: number;
  /** Position on the outline that stays free of planting, so that people can land and look out. */
  open: number;
  /** Cantilevered slab with this thickness. Zero is the top of a body. */
  slab: number;
}

export interface Design {
  family: Family;
  seed: number;
  /** Half the footprint. */
  hx: number;
  hz: number;
  height: number;
  palette: Palette;
  lobby: Plan;
  /** The hall that everybody can enter, or nothing if the glass is only painted. */
  open: LobbyKind | undefined;
  /** Plan of the ceiling above the arcade. */
  hall: Plan;
  bodies: Body[];
  terraces: Terrace[];
}

const AMBER: Tint = [1, 0.5, 0.1];
const TEAL: Tint = [0.04, 0.85, 0.7];

type Colours = Omit<Palette, 'light' | 'glow' | 'finish'>;

const ceramic = (shell: Tint, accent: Tint, front = shell): Colours => ({
  shell,
  accent,
  front,
  frame: 'ceramic',
  frameTint: front,
  frameWear: 0.1,
});
const timber = (tint: Tint): Colours => ({
  shell: [1, 0.93, 0.81],
  accent: [0.9, 0.68, 0.46],
  front: [0.52 * tint[0], 0.28 * tint[1], 0.12 * tint[2]],
  frame: 'timber',
  frameTint: tint,
  frameWear: 0.12,
});
/** Satin bronze, or copper that has turned green all over. */
const bronze = (frame: 'brass' | 'copper', tint: Tint, front: Tint): Colours => ({
  shell: [0.84, 0.66, 0.47],
  accent: [0.55, 0.74, 0.64],
  front,
  frame,
  frameTint: tint,
  frameWear: frame === 'copper' ? 1 : 0.1,
});

/** Three shades of every finish, so that relatives are never twins. */
const PALETTES: Record<Finish, readonly [Colours, Colours, Colours]> = {
  pearl: [
    ceramic([1, 1, 0.98], [0.95, 0.9, 0.8]),
    ceramic([1, 0.95, 0.86], [0.82, 0.62, 0.4]),
    ceramic([0.94, 0.98, 1], [0.78, 0.88, 0.84]),
  ],
  timber: [timber([1.6, 1.6, 1.3]), timber([1.75, 1.85, 1.65]), timber([1.45, 1.36, 1.05])],
  clay: [
    ceramic([1, 0.9, 0.78], [1, 0.86, 0.7], [0.9, 0.42, 0.2]),
    ceramic([1, 0.95, 0.86], [1, 0.9, 0.78], [1, 0.57, 0.31]),
    ceramic([1, 0.88, 0.74], [0.98, 0.8, 0.62], [0.78, 0.32, 0.14]),
  ],
  bronze: [
    bronze('brass', [0.56, 0.54, 0.62], [0.5, 0.31, 0.17]),
    bronze('copper', [1, 1, 1], [0.34, 0.46, 0.38]),
    bronze('brass', [0.42, 0.38, 0.44], [0.4, 0.24, 0.13]),
  ],
  verdant: [
    ceramic([1, 0.96, 0.86], [0.86, 0.7, 0.5]),
    ceramic([0.98, 0.98, 0.94], [0.9, 0.8, 0.64]),
    ceramic([0.94, 0.86, 0.72], [0.8, 0.62, 0.42]),
  ],
};

/** Finishes that suit a form. Names that appear twice are twice as likely. */
const SUITS: Record<Family, readonly Finish[]> = {
  helix: ['clay', 'clay', 'pearl', 'bronze', 'timber'],
  wave: ['verdant', 'verdant', 'timber', 'timber', 'pearl'],
  exo: ['pearl', 'pearl', 'timber', 'timber', 'bronze'],
  blades: ['clay', 'clay', 'bronze', 'pearl', 'pearl'],
  pods: ['verdant', 'verdant', 'clay', 'timber', 'pearl'],
  lily: ['pearl', 'bronze', 'bronze', 'timber', 'pearl'],
  sail: ['pearl', 'timber', 'bronze', 'bronze', 'timber'],
};
/** Found by trying: neighbours differ and every finish gets its share of the skyline. */
const SKYLINE = 0x7e0a;

export const finishOf = (lot: Lot, family: Family = familyOf(lot)): Finish =>
  new Random((lot.seed ^ SKYLINE) >>> 0).pick(SUITS[family]);

/** Four entries keep the random numbers that follow, and with them all forms, as they were. */
const SHADES = [0, 0, 1, 2] as const;

/** Height from one opening between the bones of an `exo` tower to the next. */
export const boneWave = (height: number): number =>
  (height - BASE) / Math.max(2, Math.round((height - BASE) / 34));

export const topOf = (lot: Lot): number => lot.floors * FLOOR + 0.6;

/** Glass dome at the back of the roof of a `pods` tower. */
export function domeOf({ height, terraces }: Design): { x: number; z: number; r: number } {
  const roof = terraces.find(({ y }) => y === height)!.outline;
  const r = Math.min(roof.hx, roof.hz) * 0.44;
  const back = roof.hx - r - 1.2;
  return { x: roof.x - back * Math.cos(roof.turn), z: roof.z - back * Math.sin(roof.turn), r };
}

/** Half angle of the gap in the crown of a `lily` tower. The lift arrives through it. */
export const LILY_GATE = 0.45;
/** Radius that the tips of the outer petals of a `lily` tower reach. */
export const lilyReach = ({ hx, hz }: Design): number => Math.min(hx, hz) + 2.3;

/** Distance of a petal from the stem, from its foot (`t` = 0) to its tip (1). */
export function petalRadius(t: number, foot: number, reach: number, open: number): number {
  const bud = Math.sin(t * 2.05) - 0.2 * t * t;
  const lily = 0.55 * Math.sin(t * 1.5708) + 0.45 * t ** 2.6;
  return foot + (reach - foot) * (bud + (lily - bud) * open);
}

export function familyOf(lot: Lot): Family {
  const rng = new Random(lot.seed ^ 0x5eed);
  const wide = Math.min(lot.width, lot.depth) > 25;
  const pool: Family[] = wide
    ? ['wave', 'blades', 'pods', 'sail', 'exo', 'helix', 'blades', 'wave']
    : ['helix', 'exo', 'pods', 'lily', 'wave', 'sail', 'blades', 'exo', 'lily'];
  const usable = pool.filter(
    (family) =>
      (family !== 'lily' || lot.floors >= 24) &&
      (family !== 'exo' || lot.floors >= 20) &&
      (family !== 'helix' || lot.floors >= 20),
  );
  return rng.pick(usable);
}

/** Rounds a height to a floor. */
const level = (y: number): number => Math.round(y / FLOOR) * FLOOR;

export function describeTower(
  lot: Lot,
  family: Family = familyOf(lot),
  finish: Finish = finishOf(lot, family),
): Design {
  const rng = new Random(lot.seed);
  const hx = lot.depth / 2;
  const hz = lot.width / 2;
  const height = topOf(lot);
  const colours = PALETTES[finish][rng.pick(SHADES)];
  // The random number is spent for the sake of those that follow.
  rng.next();
  const design: Design = {
    family,
    seed: lot.seed,
    hx,
    hz,
    height,
    palette: {
      finish,
      ...colours,
      light: [1, 0.7, 0.38],
      glow: finish === 'pearl' || finish === 'bronze' ? TEAL : AMBER,
    },
    lobby: plan(hx - 3.6, hz - 3.4, 3.2, { x: -0.6 }),
    open: lobbyOf(lot),
    hall: plan(hx - 0.4, hz - 0.4, 3, { bulge: 0 }),
    bodies: [],
    terraces: [],
  };
  BUILDERS[family](design, rng);
  return design;
}

const BUILDERS: Record<Family, (d: Design, rng: Random) => void> = {
  helix(d, rng) {
    const { hx, hz, height } = d;
    const small = Math.min(hx, hz);
    const turn = rng.range(0.7, 1.02) * (rng.chance(0.5) ? 1 : -1);
    const base = plan(hx - 0.45, hz - 0.45, 3, { bulge: 0.35 });
    const top = plan(small * 0.72, small * 0.72, 3, { bulge: 0.5, turn });
    d.hall = base;
    const at = (y: number): Plan => {
      const t = clamp((y - BASE) / (height - BASE), 0, 1);
      const p = blend(base, top, t);
      const square = smoothstep(0, 0.3, t);
      const mean = Math.min(p.hx, p.hz);
      p.hx = lerp(p.hx, mean, square);
      p.hz = lerp(p.hz, mean, square);
      p.turn = turn * (t * 0.6 + t * t * 0.4);
      // Slim enough that the turned corners stay near the plot
      const reach = mean * (Math.cos(p.turn) + Math.abs(Math.sin(p.turn))) - 1.2;
      const fit = Math.min(1, (small + 1.2) / reach);
      p.hx *= lerp(1, fit, square);
      p.hz *= lerp(1, fit, square);
      return p;
    };
    stack(d, at, 'fins', [0.4, 0.74], FLOOR * 3, 0.36, 3, 1);
  },

  wave(d, rng) {
    const { hx, hz, height } = d;
    const mirror = rng.chance(0.5) ? 1 : -1;
    const corner = 4.4;
    const step = Math.max(5.9, hz * 0.46);
    const back = Math.max(5.9, hx * 0.5);
    const a = plan(hx - 1.1, hz - 1.1, corner, { bulge: 0.5 });
    const b = { ...a, hz: a.hz - step / 2, z: (step / 2) * mirror };
    const c = { ...b, hx: b.hx - back / 2, x: -back / 2 };
    const y1 = level(lerp(BASE, height, rng.range(0.42, 0.52)));
    const y2 = level(lerp(BASE, height, rng.range(0.74, 0.82)));
    d.hall = a;
    d.bodies.push(
      body(BASE, y1, () => a, 'waves', 1, 2),
      body(y1, y2, () => b, 'waves', 1, 2),
      body(y2, height, () => c, 'waves', 1, 2),
    );
    d.terraces.push(
      { y: y1, outline: a, core: b, headroom: 99, open: mirror > 0 ? 2.5 : 6.5, slab: 0 },
      { y: y2, outline: b, core: c, headroom: 99, open: 0.5, slab: 0 },
      { y: height, outline: c, core: null, headroom: 99, open: 0.5, slab: 0 },
    );
    // A cantilevered deck looks over the street.
    const y3 = level(lerp(BASE, y1, 0.55));
    d.terraces.push(deckAt(d, a, y3, rng.pick([0.5, 0.5, 4.5])));
  },

  exo(d, rng) {
    const { hx, hz, height } = d;
    const base = plan(hx - 0.9, hz - 0.9, 4.6, { bulge: 0.3 });
    const slim = rng.range(0.72, 0.8);
    const lean = rng.range(-1, 1);
    d.hall = base;
    const at = (y: number): Plan => {
      const t = clamp((y - BASE) / (height - BASE), 0, 1);
      // Narrow in the middle and slightly wider again below the crown
      const f = 1 - (1 - slim) * (smoothstep(0, 0.62, t) - 0.35 * smoothstep(0.62, 1, t));
      return {
        ...base,
        hx: base.hx * f,
        hz: base.hz * f,
        corner: Math.min(4.8, base.corner * (0.4 + 0.6 * f)),
        other: Math.min(4.8, base.other * (0.4 + 0.6 * f)),
        z: lean * Math.sin(t * 3) * 0.9,
      };
    };
    // The gardens lie where the bones part.
    const waves = Math.round((height - BASE) / boneWave(height));
    const open = (share: number): number =>
      (clamp(Math.round(share * waves - 0.5), 0, waves - 1) + 0.46) / waves;
    stack(
      d,
      at,
      'bones',
      [open(rng.range(0.3, 0.4)), open(rng.range(0.66, 0.74))],
      FLOOR * 3,
      0.34,
      2,
      2,
    );
  },

  blades(d, rng) {
    const { hx, hz, height } = d;
    const gap = clamp(hz * 0.46, 5.4, 7.2);
    const thick = (2 * hz - 1.2 - gap) / 2;
    const offset = (gap + thick) / 2;
    const mirror = rng.chance(0.5) ? 1 : -1;
    const shift = Math.min(2.2, hx * 0.16);
    const tall = plan(hx - 0.7 - shift / 2, thick / 2, 2.4, {
      z: offset * mirror,
      x: -shift / 2,
      bulge: 0.35,
    });
    const low = plan(hx - 0.7 - shift / 2, thick / 2, 2.4, {
      z: -offset * mirror,
      x: shift / 2,
      bulge: 0.35,
    });
    const lowTop = level(lerp(BASE, height, rng.range(0.7, 0.8)));
    const coreTop = lowTop - FLOOR * 3;
    const core = plan(hx * 0.42, gap / 2 + 0.6, 0.8, { x: -hx * 0.42 });
    d.hall = plan(hx - 0.5, hz - 0.5, 2.6);
    d.bodies.push(
      body(BASE, height, () => tall, 'blade', 1, 1),
      body(BASE, lowTop, () => low, 'blade', 1, 1),
      body(BASE, coreTop, () => core, 'core', 1, 1),
    );
    d.terraces.push(
      { y: height, outline: tall, core: null, headroom: 99, open: 0.5, slab: 0 },
      { y: lowTop, outline: low, core: null, headroom: 99, open: 0.5, slab: 0 },
      { y: coreTop, outline: core, core: null, headroom: 99, open: 4.5, slab: 0 },
    );
    // Gardens hang between the blades.
    const count = clamp(Math.round((coreTop - BASE) / 26), 2, 6);
    const front = plan((hx + 1.4) / 2, gap / 2 + 0.35, 1.2, { x: (hx + 1.4) / 2 - 0.1 });
    for (let i = 0; i < count; i++) {
      const y = level(lerp(BASE, coreTop, (i + 0.55) / count));
      d.terraces.push({
        y,
        outline: front,
        core: null,
        headroom: (coreTop - BASE) / count - 1,
        open: 0.5,
        slab: 0.9,
      });
    }
  },

  pods(d, rng) {
    const { hx, hz, height } = d;
    const small = Math.min(hx, hz);
    const count = clamp(Math.round((height - BASE) / 30), 3, 5);
    const neck = FLOOR * 2;
    const turn = rng.range(0.16, 0.3) * (rng.chance(0.5) ? 1 : -1);
    const drift = rng.range(0, 6.28);
    let y = BASE;
    for (let i = 0; i < count; i++) {
      const last = i === count - 1;
      const t = i / (count - 1);
      const end = last ? height : level(lerp(BASE, height, (i + 1) / count) - neck);
      const size = lerp(1, 0.74, t) * (i % 2 ? 0.94 : 1);
      const sway = i === 0 ? 0 : 0.9;
      const shape = plan(
        i === 0 ? hx - 0.8 : lerp(hx, small, 0.6) * size - 0.3,
        i === 0 ? hz - 0.8 : lerp(hz, small, 0.6) * size - 0.3,
        3.3,
        {
          bulge: 0.9,
          turn: i === 0 ? 0 : turn * i,
          x: Math.cos(drift + i * 2.1) * sway,
          z: Math.sin(drift + i * 2.1) * sway,
        },
      );
      if (i === 0) d.hall = shape;
      const part = body(y, end, () => shape, 'bands', 1, 1);
      part.round = i === 0 ? 0 : 1.5;
      d.bodies.push(part);
      const core = last
        ? null
        : plan(Math.max(2.8, shape.hx - 6.6), Math.max(2.8, shape.hz - 6.6), 1.6, {
            x: shape.x,
            z: shape.z,
            turn: shape.turn,
          });
      d.terraces.push({
        y: end,
        outline: shape,
        core,
        headroom: last ? 99 : neck,
        open: rng.pick([0.5, 2.5, 6.5]),
        slab: 0,
      });
      if (core) d.bodies.push(body(end, end + neck, () => core, 'core', 1, 1));
      y = end + neck;
    }
  },

  lily(d, rng) {
    const { hx, hz, height } = d;
    const small = Math.min(hx, hz);
    const r = Math.max(5.6, small * 0.56);
    const slim = Math.max(4.4, r * 0.78);
    const change = level(lerp(BASE, height, 0.6));
    const at = (y: number): Plan => {
      const s = lerp(r, slim, smoothstep(change - 3, change + 3, y));
      return plan(s, s, s - 0.6);
    };
    d.hall = plan(r + 1, r + 1, r + 0.4);
    d.lobby = plan(r - 0.4, r - 0.4, 3.2);
    d.bodies.push(body(BASE, change, at, 'gills', 1, 4), body(change, height, at, 'gills', 1, 4));
    const start = rng.range(0, 6.28);
    const levels = [0.3, 0.6, 0.86];
    levels.forEach((share, i) => {
      const y = level(lerp(BASE, height, share));
      const reach = i === 0 ? 0.8 : 1.2;
      const half = Math.min(small + 1.6 - reach, r + 6.4) * (1 - i * 0.04);
      const angle = start + i * 2.3;
      d.terraces.push({
        y,
        outline: plan(half, half, 4.6, {
          x: Math.cos(angle) * reach,
          z: Math.sin(angle) * reach,
          bulge: 0.4,
        }),
        core: at(y + 1),
        headroom: 99,
        open: 0.5,
        slab: 0.7,
      });
    });
    d.terraces.push({
      y: height,
      outline: plan(slim + 2.2, slim + 2.2, 3.4, { bulge: 0.4 }),
      core: null,
      headroom: 99,
      open: 0.5,
      slab: 0.7,
    });
  },

  sail(d, rng) {
    const { hx, hz, height } = d;
    const mirror = rng.chance(0.5);
    const big = Math.min(hx, hz) * 0.82;
    const leaf = (p: Plan, r: number): Plan =>
      mirror ? { ...p, corner: r, other: 1.6 } : { ...p, corner: 1.6, other: r };
    const step = Math.max(5.9, hx * 0.44);
    const a = leaf(plan(hx - 0.8, hz - 0.8, 1.6, { bulge: 0.2 }), big);
    const b = leaf({ ...a, hx: a.hx - step / 2, x: -step / 2 }, big * 0.8);
    const side = Math.max(5.7, hz * 0.4);
    const c = leaf(
      { ...b, hz: b.hz - side / 2, z: (mirror ? -1 : 1) * (-side / 2) },
      Math.min(big * 0.6, b.hx - 1, b.hz - side / 2 - 1),
    );
    const y1 = level(lerp(BASE, height, rng.range(0.34, 0.44)));
    const y2 = level(lerp(BASE, height, rng.range(0.68, 0.76)));
    d.hall = a;
    d.bodies.push(
      body(BASE, y1, () => a, 'weave', 1, 4),
      body(y1, y2, () => b, 'weave', 1, 4),
      body(y2, height, () => c, 'weave', 1, 4),
    );
    d.terraces.push(
      { y: y1, outline: a, core: b, headroom: 99, open: 0.5, slab: 0 },
      { y: y2, outline: b, core: c, headroom: 99, open: mirror ? 6.5 : 2.5, slab: 0 },
      { y: height, outline: c, core: null, headroom: 99, open: 0.5, slab: 0 },
    );
  },
};

function body(
  y0: number,
  y1: number,
  at: (y: number) => Plan,
  skin: Skin,
  slices: number,
  boxes: number,
): Body {
  return { y0, y1, at, skin, round: 0, slices, boxes };
}

/** A deck that sticks out of a facade by a few metres and reaches back to it. */
function deckAt(d: Design, wall: Plan, y: number, open: number): Terrace {
  const front = open < 4;
  const x0 = front ? wall.hx - 3.2 : -(wall.hx - 3.2);
  const x1 = front ? d.hx + 1.8 : -(d.hx + 1.8);
  return {
    y,
    outline: plan(Math.abs(x1 - x0) / 2, wall.hz * 0.62, 2.2, { x: (x0 + x1) / 2 }),
    core: grow(wall, 0),
    headroom: 99,
    open,
    slab: 0.8,
  };
}

/** One continuous form, cut by open gardens that leave only a core. */
function stack(
  d: Design,
  at: (y: number) => Plan,
  skin: Skin,
  cuts: readonly number[],
  gap: number,
  core: number,
  slices: number,
  boxes: number,
): void {
  let y = BASE;
  for (const cut of cuts) {
    const end = level(lerp(BASE, d.height, cut));
    d.bodies.push(body(y, end, at, skin, slices, boxes));
    const outline = at(end);
    const inner: Plan = {
      ...outline,
      hx: Math.max(2.6, outline.hx * core),
      hz: Math.max(2.6, outline.hz * core),
      corner: 1.6,
      other: 1.6,
      bulge: 0,
    };
    d.bodies.push(body(end, end + gap, () => inner, 'core', 1, 1));
    d.terraces.push({ y: end, outline, core: inner, headroom: gap, open: 0.5, slab: 0 });
    y = end + gap;
  }
  d.bodies.push(body(y, d.height, at, skin, boxes > 1 ? 1 : slices, boxes));
  d.terraces.push({
    y: d.height,
    outline: at(d.height),
    core: null,
    headroom: 99,
    open: 0.5,
    slab: 0,
  });
}
