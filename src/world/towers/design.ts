import type { Lot } from '../plan/buildings.ts';
import { clamp, lerp, Random, smoothstep } from '../random.ts';
import type { Tint } from './draft.ts';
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

export interface Palette {
  shell: Tint;
  /** Second shell colour for slabs, soffits and accents. */
  accent: Tint;
  glass: Tint;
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
  /** Plan of the ceiling above the arcade. */
  hall: Plan;
  bodies: Body[];
  terraces: Terrace[];
}

const AMBER: Tint = [1, 0.5, 0.1];
const TEAL: Tint = [0.04, 0.85, 0.7];

type Colours = Omit<Palette, 'light' | 'glow'>;
const PALETTES: readonly Colours[] = [
  // White ceramic with sea-green glass
  { shell: [1, 1, 0.98], accent: [0.95, 0.9, 0.8], glass: [0.72, 1.05, 1.02] },
  // Warm cream with champagne details
  { shell: [1, 0.93, 0.81], accent: [0.82, 0.62, 0.4], glass: [0.85, 1, 0.95] },
  // Pale terracotta
  { shell: [0.98, 0.74, 0.58], accent: [1, 0.92, 0.82], glass: [0.8, 1, 0.92] },
  // Pearl with deep blue-green glass
  { shell: [0.94, 0.98, 1], accent: [0.78, 0.88, 0.84], glass: [0.55, 0.95, 1.05] },
];

/** Height from one opening between the bones of an `exo` tower to the next. */
export const boneWave = (height: number): number =>
  (height - BASE) / Math.max(2, Math.round((height - BASE) / 34));

export const topOf = (lot: Lot): number => lot.floors * FLOOR + 0.6;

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

export function describeTower(lot: Lot, family: Family = familyOf(lot)): Design {
  const rng = new Random(lot.seed);
  const hx = lot.depth / 2;
  const hz = lot.width / 2;
  const height = topOf(lot);
  const design: Design = {
    family,
    seed: lot.seed,
    hx,
    hz,
    height,
    palette: {
      ...PALETTES[pickPalette(family, rng)]!,
      light: [1, 0.7, 0.38],
      glow: rng.chance(0.5) ? TEAL : AMBER,
    },
    lobby: plan(hx - 3.6, hz - 3.4, 3.2, { x: -0.6 }),
    hall: plan(hx - 0.4, hz - 0.4, 3, { bulge: 0 }),
    bodies: [],
    terraces: [],
  };
  BUILDERS[family](design, rng);
  return design;
}

function pickPalette(family: Family, rng: Random): number {
  const choices: Record<Family, readonly number[]> = {
    helix: [0, 0, 3, 1],
    wave: [0, 1, 3, 1],
    exo: [0, 0, 1, 3],
    blades: [2, 0, 1, 3],
    pods: [1, 2, 0, 2],
    lily: [0, 1, 0, 3],
    sail: [2, 3, 1, 0],
  };
  return rng.pick(choices[family]);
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
