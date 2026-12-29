import type { SkillId } from '../gameplay/skills.ts';

/** How the skill tree is drawn, on a sheet of this size. */
export const SHEET = { width: 1200, height: 900 } as const;
export const SEED = { x: 600, y: 812 } as const;

type Point = readonly [x: number, y: number];

/** Buds sit slightly out of line, like on a real plant. No two branches cross. */
export const PLACES: Record<SkillId, Point> = {
  wheels: [325, 676],
  wings: [600, 652],
  sense: [885, 680],
  strokes: [150, 530],
  leap: [445, 500],
  turns: [650, 484],
  growth: [838, 512],
  whistle: [1050, 530],
  dolphin: [84, 352],
  spring: [276, 338],
  gust: [484, 316],
  falcon: [664, 334],
  throw: [832, 312],
  bloom: [968, 352],
  friends: [1112, 386],
  lilies: [170, 162],
  vine: [380, 130],
  petals: [580, 106],
  eyes: [760, 142],
  catapult: [946, 168],
};

/** Petals from their foot to the tip. */
const PETALS = {
  round: 'M0 0C-14-8-15-35 0-41C15-35 14-8 0 0Z',
  pointed: 'M0 0C-13-11-12-28 0-45C12-28 13-11 0 0Z',
  heart: 'M0 0C-17-12-18-37-7-40C-3-41 0-37 0-34C0-37 3-41 7-40C18-37 17-12 0 0Z',
  narrow: 'M0 0C-7-13-7-32 0-44C7-32 7-13 0 0Z',
  wide: 'M0 0C-22-9-21-31-9-38C-4-40 4-40 9-38C21-31 22-9 0 0Z',
  spoon: 'M0 0C-3-12-5-18-8-25C-13-37-4-43 0-43C4-43 13-37 8-25C5-18 3-12 0 0Z',
} as const;

export interface Flower {
  petal: string;
  count: number;
  /** Colours of the outer petals, of the ring inside, and at the foot of a petal. */
  outer: string;
  inner: string;
  deep: string;
}

const flower = (
  shape: keyof typeof PETALS,
  count: number,
  outer: string,
  inner: string,
): Flower => ({
  petal: PETALS[shape],
  count,
  outer,
  inner,
  deep: `color-mix(in oklab, ${outer} 62%, #7a1f5c)`,
});

/** Every skill opens into a flower of its own. Warm for ways, blue for wind, pink for the garden. */
export const FLOWERS: Record<SkillId, Flower> = {
  wheels: flower('narrow', 12, '#ffc861', '#fff0c4'),
  strokes: flower('round', 6, '#ffb070', '#ffe2b8'),
  leap: flower('pointed', 8, '#ff9d5c', '#ffd9a0'),
  dolphin: flower('spoon', 7, '#ff8f6b', '#ffe0c2'),
  spring: flower('heart', 5, '#ffb347', '#fff0b8'),
  lilies: flower('pointed', 11, '#ff7f66', '#ffd2ae'),
  wings: flower('wide', 5, '#8edcff', '#e8fbff'),
  turns: flower('spoon', 6, '#74c7ff', '#dcf4ff'),
  gust: flower('round', 8, '#7ff0e4', '#e6fffb'),
  falcon: flower('pointed', 6, '#6aa9ff', '#d6e8ff'),
  vine: flower('heart', 6, '#8ff0b0', '#eaffdf'),
  petals: flower('wide', 7, '#a6b8ff', '#f0edff'),
  sense: flower('narrow', 10, '#ff9ecb', '#ffe6f2'),
  growth: flower('heart', 5, '#ffa7b5', '#ffeae6'),
  whistle: flower('spoon', 8, '#e59bff', '#f9e4ff'),
  throw: flower('round', 7, '#ff8bb5', '#ffe0d6'),
  bloom: flower('wide', 6, '#ff93c0', '#fff0d8'),
  friends: flower('heart', 7, '#d9a2ff', '#ffe6fb'),
  eyes: flower('narrow', 14, '#c08bff', '#f2dfff'),
  catapult: flower('pointed', 9, '#ff6fae', '#ffd9a8'),
};

/** Line icons on a grid of 24. */
export const SKILL_ICONS: Record<SkillId, string> = {
  wheels: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm0 0v16M4 12h16M6.3 6.3l11.4 11.4m0-11.4L6.3 17.7',
  wings:
    'M2 14.500C5.500 8.500 9 7 12 7s6.500 1.500 10 7.500c-4-2-7-2.700-10-2.700s-6 .7-10 2.700Zm10-2.700V18',
  sense:
    'M12 11.500v1M8.500 15.500a5 5 0 0 1 0-7m7 0a5 5 0 0 1 0 7M5.500 18.500a9.200 9.200 0 0 1 0-13m13 0a9.200 9.200 0 0 1 0 13',
  strokes:
    'M3 15c2.200 0 2.200 1.500 4.500 1.500S9.800 15 12 15s2.200 1.500 4.500 1.500S18.800 15 21 15M3 19.500c2.200 0 2.200 1.500 4.500 1.500s2.300-1.500 4.500-1.500 2.200 1.500 4.500 1.500 2.300-1.500 4.500-1.500M4.500 11.500l6-5.500 4.500 5.500M18.500 6a1.700 1.700 0 1 0 0 3.400 1.700 1.700 0 0 0 0-3.400Z',
  leap: 'M3 17C5 7 13 3.500 19.500 10.500m0 0V5m0 5.500H14M7 20.500h14',
  turns: 'M6 20C6 11 10 8 18.500 8m0 0-4-4.500m4 4.500-4 4.500',
  growth:
    'M12 21V10m0 4c-4 0-6.500-2-7-6 4 0 6.500 2 7 6Zm0-3c0-4.500 2.500-7 7-7.500 0 4.500-2.500 7-7 7.500Z',
  whistle:
    'M8.500 11h7v4a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2Zm0 1L5 8m10.500 4L19 8M2.500 8h5m9 0h5M12 13.800v.4',
  dolphin:
    'M3 14.500C5.500 8 11 5 17 7.500l4 3.500c-3.500-.5-5.500 0-7.500 1.500-3.500.2-7.300.3-10.500 2Zm8.500-8L13 3l2.300 3.700M3 14.500 1.800 18M3 14.500l3.600 1.700M4 21c2.500 0 2.500-1.500 5-1.500s2.500 1.500 5 1.500 2.500-1.500 5-1.500',
  spring: 'M7 21h10M8 20l8-2.700-8-2.700 8-2.700L8 9.300M12 7.500v-5m0 0-3 3m3-3 3 3',
  gust: 'M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h6.500A2.300 2.300 0 1 1 7.200 19.300',
  falcon: 'M12 21.500 9 14 3 4.500c4 .5 7 2.500 9 6 2-3.500 5-5.500 9-6L15 14Z',
  throw:
    'M4.500 19.500C6 13 9.500 9.500 14 8m5.500-4.500c.7 3.500-.7 5.700-4.500 6.500-1-3.600.6-6 4.500-6.500ZM9 20.500h.01m3.990 0h.01m3.990 0h.01',
  bloom:
    'M12 9.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5ZM12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12Zm0-4v1m0 18v1M2 12h1m18 0h1M5 5l.7.7m12.600 12.600.7.7M19 5l-.7.7M5.700 18.300 5 19',
  friends:
    'M8.500 4.500a2.800 2.800 0 1 0 0 5.600 2.800 2.800 0 0 0 0-5.600Zm8 2.500a2.200 2.200 0 1 0 0 4.400 2.200 2.200 0 0 0 0-4.400ZM3 19.500c0-4.300 2.200-6.500 5.500-6.500s5.500 2.200 5.500 6.500m1.500-5.500c3.300-.4 5.200 1.300 5.500 4.500',
  lilies:
    'M13.500 9.200c4.300.4 7.500 2.200 7.500 4.800 0 3-4 5-9 5s-9-2-9-5c0-2.600 3.200-4.400 7.500-4.800L12 14ZM12 6.500C10.700 5 10.700 3.500 12 2c1.300 1.500 1.300 3 0 4.500Z',
  vine: 'M6 21.500C4 15 13.500 14.500 11 9c-1.200-3 2.500-5.500 7-6m0 0-3.500-1.200M18 3l-1.800 3.200M8.700 15.200c-2.200.2-3.900-.8-4.700-3 2.200-.2 3.900.8 4.700 3Zm2.500-4.700c2.200.7 4.200.1 5.500-1.900-2.200-.7-4.200-.1-5.500 1.900Z',
  petals:
    'M12.500 12.500c-.5-2 2.500-2.300 3 0s-2.500 5-5.700 3.500S6.500 8.500 11.500 7s9 3 8 7.500-6 7.500-10.500 6.500M4 4.500c2 0 3.200 1 3.300 3-2 0-3.200-1-3.300-3ZM20.500 2c-.1 2-1.300 3-3.300 3 .1-2 1.300-3 3.300-3Z',
  eyes: 'M2 12c3-5 6.500-7 10-7s7 2 10 7c-3 5-6.500 7-10 7s-7-2-10-7Zm10-3.200a3.200 3.200 0 1 0 0 6.400 3.200 3.200 0 0 0 0-6.400Z',
  catapult:
    'M12 21.500v-6m0 0c-4 0-7-2-8.500-6 4.500-.5 7.500 1.500 8.500 6Zm0 0c4 0 7-2 8.500-6-4.500-.5-7.500 1.500-8.500 6ZM12 9V2.500m0 0-3 3m3-3 3 3',
};

const round = (value: number): number => Math.round(value * 10) / 10;

type Curve = readonly [Point, Point, Point, Point];

const curveOf = ([ax, ay]: Point, [bx, by]: Point): Curve => {
  const up = ay - by;
  return [
    [ax, ay],
    [ax + (bx - ax) * 0.12, ay - up * 0.52],
    [bx - (bx - ax) * 0.04, by + up * 0.5],
    [bx, by],
  ];
};

const at = ([a, b, c, d]: Curve, t: number): Point => {
  const s = 1 - t;
  const mix = (i: 0 | 1): number =>
    a[i] * s ** 3 + 3 * b[i] * s * s * t + 3 * c[i] * s * t * t + d[i] * t ** 3;
  return [mix(0), mix(1)];
};

export interface Stem {
  id: string;
  from: SkillId | undefined;
  to: SkillId;
  /** The middle line, and the outline that gets thinner upwards. */
  line: string;
  outline: string;
  /** What the branch covers, with some room around it. */
  box: { x: number; y: number; width: number; height: number };
  leaves: { x: number; y: number; turn: number; size: number; late: number }[];
}

/** A branch between two buds, or out of the seed. */
export function stemOf(from: SkillId | undefined, to: SkillId, index: number): Stem {
  const curve = curveOf(from ? PLACES[from] : [SEED.x, SEED.y - 14], PLACES[to]);
  const [a, b, c, d] = curve.map((point) => point.map(round).join(' '));
  // Younger branches are thinner.
  const age = (SHEET.height - PLACES[to][1]) / SHEET.height;
  const [thick, thin] = [19 - age * 15, 14 - age * 11.5];
  const left: string[] = [];
  const right: string[] = [];
  const steps = 16;
  const side = (t: number): Point => {
    const [x0, y0] = at(curve, Math.max(0, t - 0.01));
    const [x1, y1] = at(curve, Math.min(1, t + 0.01));
    const length = Math.hypot(x1 - x0, y1 - y0) || 1;
    return [-(y1 - y0) / length, (x1 - x0) / length];
  };
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const [x, y] = at(curve, t);
    const [nx, ny] = side(t);
    const half = (thick + (thin - thick) * t + Math.sin(t * 9 + index) * 0.5) / 2;
    left.push(`${round(x + nx * half)} ${round(y + ny * half)}`);
    right.unshift(`${round(x - nx * half)} ${round(y - ny * half)}`);
  }
  const leaves = [0.34, 0.56, 0.74].map((share, i) => {
    const t = share + ((index * 7 + i * 3) % 5) * 0.012;
    const [x, y] = at(curve, t);
    const [nx, ny] = side(t);
    const way = (i + index) % 2 === 0 ? 1 : -1;
    const up = (Math.atan2(ny * way, nx * way) * 180) / Math.PI + 90;
    // Leaves lean towards the light.
    const turn = ((((up + 180) % 360) + 360) % 360) - 180;
    return {
      x: round(x),
      y: round(y),
      turn: round(turn * 0.72),
      size: round(0.8 + ((index * 5 + i * 7) % 6) * 0.08 - age * 0.25),
      late: 0.35 + share * 0.6,
    };
  });
  return {
    id: `${from ?? 'seed'}-${to}`,
    from,
    to,
    line: `M${a}C${b} ${c} ${d}`,
    box: {
      x: Math.min(curve[0][0], curve[3][0]) - 30,
      y: curve[3][1] - 20,
      width: Math.abs(curve[0][0] - curve[3][0]) + 60,
      height: curve[0][1] - curve[3][1] + 40,
    },
    outline: `M${[...left, ...right].join('L')}Z`,
    leaves,
  };
}

export const LEAF = 'M0 0C-9-6-10-19 0-30C10-19 9-6 0 0Z';
