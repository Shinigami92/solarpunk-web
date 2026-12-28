import { clamp, lerp } from '../random.ts';
import type { Site } from './building.ts';
import { straight } from './building.ts';
import type { Design } from './styles.ts';
import {
  drawLeaf,
  drawTree,
  drawWindow,
  LIGHT,
  paint,
  paneWall,
  use,
  type Paint,
} from './elements.ts';
import {
  BACK,
  FRONT,
  LEFT,
  makeHole,
  outline,
  Path,
  profile,
  RIGHT,
  TOP,
  type Pair,
  type Pen,
  type PlacedHole,
  type Spot,
} from './pen.ts';

const ALUMINIUM = paint('ceramic', [0.74, 0.76, 0.79], 0.15);

/**
 * Frames between solar modules, as thin strips on any curved area. `at` gives the place for two
 * shares from 0 to 1 and has the same direction as the grid of the area.
 */
function drawModules(
  pen: Pen,
  [rows, columns]: Pair,
  /** Length of the area in both directions. */
  [long, wide]: Pair,
  steps: Pair,
  at: (u: number, v: number) => Spot,
): void {
  pen.detail(() => {
    use(pen, ALUMINIUM, 0.95, 0.4);
    for (let k = 0; k <= columns; k++) {
      const v = k / columns;
      const w = (k === 0 || k === columns ? 0.035 : 0.018) / wide;
      pen.grid(steps[0], 1, (i, j) => at(i / steps[0], v + (2 * j - 1) * w));
    }
    for (let k = 0; k <= rows; k++) {
      const u = k / rows;
      const w = (k === 0 || k === rows ? 0.035 : 0.018) / long;
      pen.grid(1, steps[1], (i, j) => at(u + (2 * i - 1) * w, j / steps[1]));
    }
  });
}

/** Radius around the middle of a terrace that stays empty for the player. */
const FREE = 2.65;

export function drawRoof(site: Site): void {
  const { d } = site;
  if (d.lot.roof === 'terrace') {
    drawDeck(site, roofSurface(d));
    drawFields(site);
    if (site.lod < 3) drawTerrace(site);
    else drawFarLeaf(site);
    return;
  }
  switch (d.roofStyle) {
    case 'canopy':
      drawDeck(site, roofSurface(d));
      drawPenthouse(site);
      break;
    case 'sheds':
      drawSheds(site);
      break;
    case 'boat':
      drawBoat(site, false);
      break;
    case 'glass':
      drawDeck(site, paint('paving'));
      drawBoat(site, true);
      break;
    default:
      drawDeck(site, paint('planter'));
      drawDome(site);
  }
}

/** No two roofs in a row have the same shade: some are pale, some are weathered, some reddish. */
function toned(deck: Paint, seed: number): Paint {
  const deep = 0.62 + 0.42 * ((seed * 7.13) % 1);
  const warm = 0.9 + 0.2 * ((seed * 3.91) % 1);
  const [r, g, b] = deck.color;
  return { ...deck, color: [r * deep * warm, g * deep, b * deep * (2 - warm)] };
}

/** What people walk on. */
export const roofSurface = (d: Design): Paint => toned(d.deck, d.seed);

/** How high a flat inlay lies above the roof. Far away the depth buffer needs more room. */
const LIFT = [0.012, 0.03, 0.09, 0.16] as const;

/**
 * Low planting, solar glass or tiles on both sides of the free middle. Seen from above, they keep
 * the roofs from looking like blank boards.
 */
function drawFields({ pen, d, lod, plan }: Site): void {
  const { hw, hd, top, seed } = d;
  const lift = LIFT[lod];
  const pick = (seed * 5.31) % 1;
  const green = paint('planter', [0.8 + 0.5 * pick, 1.05, 0.7], 0.4);
  const solar = paint('solar');
  const gravel = paint('limestone', [0.72, 0.7, 0.66], 0.6);
  const tiles = paint('terracotta', [0.92, 0.72 + 0.2 * pick, 0.6], 0.5);
  const pair =
    pick < 0.34
      ? [green, green]
      : pick < 0.7
        ? [green, solar]
        : pick < 0.86
          ? [solar, solar]
          : [tiles, green];
  const field = (x0: number, x1: number, o0: number, o1: number, surface: Paint): void => {
    if (x1 - x0 < 0.7 || o1 - o0 < 0.7) return;
    // The frame lies below the field and looks out on all sides.
    for (const [rim, up, material] of [
      [0.14, lift, d.shell],
      [0, lift * 1.8, lod === 0 && surface === solar ? gravel : surface],
    ] as const) {
      use(pen, material, 0.95, seed);
      const y = top + up;
      pen.quad(
        [x0 - rim, y, o1 + rim],
        [x1 + rim, y, o1 + rim],
        [x1 + rim, y, o0 - rim],
        [x0 - rim, y, o0 - rim],
      );
    }
    if (lod > 0) return;
    const y = top + lift * 1.8;
    pen.detail(() => {
      // A kerb around it.
      use(pen, d.shell, 0.92, seed);
      const w = 0.13;
      const h = 0.075;
      const sides = FRONT | BACK | TOP;
      pen.block(x0 - w, x1 + w, top, top + h, o1, o1 + w, sides | LEFT | RIGHT);
      pen.block(x0 - w, x1 + w, top, top + h, o0 - w, o0, sides | LEFT | RIGHT);
      pen.block(x0 - w, x0, top, top + h, o0, o1, LEFT | RIGHT | TOP);
      pen.block(x1, x1 + w, top, top + h, o0, o1, LEFT | RIGHT | TOP);
    });
    const wide = x1 - x0;
    const long = o1 - o0;
    if (surface === solar) {
      drawRacks(pen, x0, x1, o0, o1, top + lift, d);
    } else if (surface === green && wide > 1.6 && long > 4) {
      drawStones(pen, x0, x1, o0, o1, y, seed);
      if ((seed * 23.7 + x0) % 1 < 0.6) {
        // Beside the path.
        const aside = Math.min(1.9, wide / 2 - 0.8);
        if (aside > 1.4) drawSkylight(pen, (x0 + x1) / 2 + aside, o0 + long * 0.3, y, d);
      }
    }
  };
  pen.on(plan, () => {
    const inner = FREE + 0.2;
    const outer = hw - 1.55;
    const back = -hd + 1.8;
    const front = hd - 1.1;
    field(inner, outer, back, front, pair[0]!);
    field(-outer, -inner, back, front, pair[1]!);
    // The bed at the back edge, which nearer levels model.
    if (lod === 3) {
      use(pen, paint('planter', [0.9, 1.1, 0.7], 0.5), 0.9, seed);
      const y = top + lift * 1.8;
      pen.quad(
        [-hw + 1, y, -hd + 1.4],
        [hw - 1, y, -hd + 1.4],
        [hw - 1, y, -hd + 0.2],
        [-hw + 1, y, -hd + 0.2],
      );
    }
  });
}

/**
 * Rows of modules that lean towards the street. A flat sheet of solar glass mirrors the sky like
 * a pool.
 */
function drawRacks(
  pen: Pen,
  x0: number,
  x1: number,
  o0: number,
  o1: number,
  y: number,
  d: Design,
): void {
  const rows = Math.max(1, Math.round((o1 - o0) / 1.35));
  const pitch = (o1 - o0) / rows;
  const [a, b] = [x0 + 0.12, x1 - 0.12];
  const modules = Math.max(1, Math.round((b - a) / 1.05));
  const [low, high] = [y + 0.05, y + 0.36];
  const back = paint('iron', [1.1, 1.1, 1.15], 0.3);
  for (let i = 0; i < rows; i++) {
    const front = o1 - pitch * i - 0.1;
    const rear = front - pitch * 0.76;
    use(pen, paint('solar'), 1, d.seed);
    pen.quad([a, low, front], [b, low, front], [b, high, rear], [a, high, rear]);
    use(pen, back, 0.6, d.seed);
    pen.quad([b, y, rear], [a, y, rear], [a, high, rear], [b, high, rear]);
    pen.quad([b, low, front], [b, y, rear], [b, high, rear], [b, high, rear]);
    pen.quad([a, y, rear], [a, low, front], [a, high, rear], [a, high, rear]);
    drawModules(pen, [1, modules], [pitch * 0.8, b - a], [1, 1], (u, v) => [
      lerp(a, b, v),
      lerp(low, high, u) + 0.012,
      lerp(front, rear, u) + 0.004,
    ]);
  }
}

/** Stepping stones that wander through the grass. */
function drawStones(
  pen: Pen,
  x0: number,
  x1: number,
  o0: number,
  o1: number,
  y: number,
  seed: number,
): void {
  use(pen, paint('limestone', [1, 0.97, 0.9], 0.7), 0.9, seed);
  const count = Math.floor((o1 - o0 - 0.8) / 0.62);
  const sway = Math.min(0.6, (x1 - x0) * 0.2);
  pen.detail(() => {
    for (let i = 0; i < count; i++) {
      const s = (x0 + x1) / 2 + sway * Math.sin(i * 0.55 + seed * 20) + 0.13 * (i % 2 ? 1 : -1);
      const o = o1 - 0.5 - i * 0.62;
      const turn = i * 1.7 + seed * 9;
      const corner = (k: number, r: number): Spot => {
        const angle = turn + (Math.PI * 2 * k) / 7;
        const uneven = r * (1 + 0.14 * Math.sin(k * 2.6 + i));
        return [s + Math.sin(angle) * uneven, 0, o + Math.cos(angle) * uneven * 0.8];
      };
      pen.grid(2, 7, (row, k): Spot => {
        const [a, , b] = corner(k, [0.27, 0.25, 0][row]!);
        return [a, y + [0, 0.03, 0.034][row]!, b];
      });
    }
  });
}

/** A low glass box that brings light into the stairs below. */
function drawSkylight(pen: Pen, s: number, o: number, y: number, d: Design): void {
  const [w, l] = [0.62, 0.95];
  use(pen, d.shell, 0.9, d.seed);
  pen.block(s - w, s + w, y - 0.05, y + 0.3, o - l, o + l, FRONT | BACK | LEFT | RIGHT | TOP, 0.02);
  use(pen, paint('glass', [0.8, 1, 1], 0.1), 1, d.seed);
  // Two panes that lean against each other like a tent.
  const e = 0.07;
  const high = y + 0.62;
  const low = y + 0.31;
  pen.quad(
    [s - w + e, low, o + l - e],
    [s, high, o + l - e],
    [s, high, o - l + e],
    [s - w + e, low, o - l + e],
  );
  pen.quad(
    [s, high, o + l - e],
    [s + w - e, low, o + l - e],
    [s + w - e, low, o - l + e],
    [s, high, o - l + e],
  );
  use(pen, d.shell, 0.85, d.seed);
  for (const [z, hand] of [
    [o + l - e, 1],
    [o - l + e, -1],
  ] as const) {
    const tip: Spot = [s, high, z];
    pen.quad([s - hand * (w - e), low, z], [s + hand * (w - e), low, z], tip, tip);
  }
  pen.detail(() => {
    use(pen, d.frame, 0.9, d.seed);
    const bar = (points: readonly Spot[]): void => pen.tube(points, 0.022, 4);
    bar([
      [s, high, o + l - e],
      [s, high, o - l + e],
    ]);
    for (let i = 0; i <= 3; i++) {
      const z = o + (l - e) * ((2 * i) / 3 - 1);
      bar([
        [s - w + e, low, z],
        [s, high, z],
        [s + w - e, low, z],
      ]);
    }
  });
}

/** A chimney of bricks with copper hoods that turn with the wind. */
function drawChimney(pen: Pen, s: number, o: number, foot: number, high: number): void {
  const [w, l] = [0.34, 0.52];
  use(pen, paint('brick', [1, 0.95, 0.9], 0.6), 0.9, 0.3);
  pen.block(s - w, s + w, foot, high, o - l, o + l, FRONT | BACK | LEFT | RIGHT);
  use(pen, paint('limestone', [1, 0.97, 0.9], 0.7), 0.95, 0.3);
  const e = 0.07;
  const all = 63;
  pen.block(s - w - e, s + w + e, high, high + 0.11, o - l - e, o + l + e, all, 0.02);
  for (const side of [-0.24, 0.24]) {
    use(pen, paint('terracotta', [1, 0.9, 0.82], 0.5), 0.9, 0.3);
    pen.lathe(s, high + 0.1, o + side, POT, 7);
    use(pen, paint('copper', [1, 1, 1], 0.5), 0.95, 0.4);
    pen.lathe(s, high + 0.52, o + side, HOOD, 8);
  }
  pen.detail(() => {
    use(pen, paint('brick', [1.08, 0.98, 0.9], 0.5), 0.9, 0.7);
    const f = 0.035;
    pen.block(s - w - f, s + w + f, high - 0.2, high - 0.09, o - l - f, o + l + f, all, 0.01);
    // Lead that keeps the water out where the bricks meet the roof.
    use(pen, paint('iron', [1.3, 1.3, 1.35], 0.3), 0.8, 0.3);
    pen.block(s - w - 0.02, s + w + 0.02, foot, foot + 0.62, o - l - 0.02, o + l + 0.02, 15);
  });
}

const POT = profile([
  [0.13, 0],
  [0.1, 0.3],
  [0.135, 0.33],
  [0.12, 0.4],
]);
const HOOD = profile(
  [
    [0.03, -0.14],
    [0.21, 0],
    [0.17, 0.1],
    [0.03, 0.2],
    [0, 0.26],
  ],
  1,
);

/** The flat roof itself. */
function drawDeck({ pen, d, lod, path, plan }: Site, surface: Paint): void {
  use(pen, surface, 0.95, d.seed);
  if (lod === 3) {
    pen.on(plan, () => {
      const { hw, hd, top } = d;
      pen.quad([-hw, top, hd], [hw, top, hd], [hw, top, -hd], [-hw, top, -hd]);
    });
    return;
  }
  const { lot } = d;
  const fx = Math.cos(lot.facing);
  const fz = Math.sin(lot.facing);
  const { out } = pen;
  const centre = out.vertex(lot.x, d.top, lot.z, 0, 1, 0, 0, 0);
  let previous = -1;
  for (const s of path.breaks(0, path.length)) {
    path.locate(s);
    // The simpler rim of the distant shape starts further out.
    const inset = lod === 0 ? 0.18 : -0.08;
    const x = path.px - path.ax * inset;
    const z = path.pz - path.az * inset;
    const dx = x - lot.x;
    const dz = z - lot.z;
    const i = out.vertex(x, d.top, z, 0, 1, 0, dx * fz - dz * fx, dx * fx + dz * fz, 0.78);
    if (previous >= 0) out.triangle(centre, previous, i);
    previous = i;
  }
}

/** A round inlay marks the free middle of a terrace. */
function drawInlay({ pen, d, plan }: Site): void {
  const { top, seed } = d;
  const r = 1.7 + 0.6 * ((seed * 3.7) % 1);
  const ring = (inner: number, outer: number, surface: Paint, lift: number): void => {
    use(pen, surface, 0.95, seed);
    pen.lathe(
      0,
      top + lift,
      0,
      profile([
        [outer, 0],
        [inner, 0],
      ]),
      24,
    );
  };
  pen.on(plan, () => {
    const warm = d.deck.name === 'timber' ? paint('paving', [1, 0.96, 0.9], 0.4) : d.soffit;
    ring(0, r, seed < 0.35 ? paint('mosaic', [1.1, 1, 0.92], 0.3) : warm, 0.006);
    ring(r, r + 0.09, paint('brass', [1, 1, 1], 0.4), 0.008);
    ring(r + 0.34, r + 0.4, paint('brass', [1, 1, 1], 0.4), 0.008);
  });
}

/** Outline of the solar leaf on a terrace, if it has one: middle and half size. */
function leafOf({ hw, hd, seed }: Design): { x: number; o: number; half: Pair } | undefined {
  const deep = hd - FREE;
  const pick = (seed * 7.77) % 1;
  if (deep <= 1.7 || pick >= 0.72) return undefined;
  const half: Pair = [Math.min(hw - 0.5, 3.1 + 1.6 * seed), (deep - 0.15) / 2];
  return { x: (hw - half[0] - 0.4) * (pick < 0.36 ? 1 : -1), o: -hd + half[1] + 0.1, half };
}

/** A tilted sheet instead of the leaf, so that far roofs keep something on top. */
function drawFarLeaf({ pen, d, plan }: Site): void {
  const leaf = leafOf(d);
  if (!leaf) return;
  const { x, o, half } = leaf;
  const [w, h] = [half[0] * 0.9, half[1] * 0.9];
  pen.on(plan, () => {
    use(pen, paint('solar'), 1);
    pen.quad(
      [x - w, d.top + 2.6, o + h],
      [x + w, d.top + 3.0, o + h],
      [x + w, d.top + 2.4, o - h],
      [x - w, d.top + 2.1, o - h],
    );
  });
}

/** Beds, canopies, a glass house and a small turbine at the edges of a walkable roof. */
function drawTerrace(site: Site): void {
  const { pen, d, lod, plan } = site;
  const { hw, hd, top, lot, seed } = d;
  const deep = hd - FREE;
  const side = hw - FREE;
  if (lod === 0) drawInlay(site);
  const rb = 0.25 + d.corners[2] * 0.6;
  if (deep > 0.75) {
    drawBed(site, straight(lot, [hw - rb, -hd], [-hw + rb, -hd]), Math.min(1.5, deep), 0);
  }
  if (lod < 2 && side > 0.8) {
    const reach = Math.min(1.3, side);
    if (d.trellis >= 0) {
      drawBed(site, straight(lot, [-hw, -hd + 1.2], [-hw, hd - 2.2]), reach, 1);
    } else {
      drawBed(site, straight(lot, [hw, hd - 2.2], [hw, -hd + 1.2]), reach, 2);
    }
  }
  const pick = (seed * 7.77) % 1;
  const leaf = leafOf(d);
  if (leaf) {
    const { x, o, half } = leaf;
    const height = (s: number, z: number): number => {
      const a = (s - x) / half[0];
      const b = (z - o) / half[1];
      return top + 2.55 + 0.22 * b + 0.42 * a * a - 0.18 * b * b + 0.16 * a;
    };
    pen.on(plan, () => {
      drawLeaf(pen, x, o, half, 2.5, height, paint('solar'), d.shell, d.soffit, lod);
      if (lod >= 2) return;
      for (const t of [-0.55, 0.55]) {
        drawTree(
          pen,
          x + half[0] * t,
          o - 0.1,
          top,
          (s, z) => height(s, z) - 0.06,
          [half[0] * 0.33, half[1] * 0.6],
          d.shell,
          lod,
          4,
          0.06,
        );
      }
      if (lod === 0) {
        use(pen, d.soffit, 0.8, seed);
        pen.block(
          x - half[0] * 0.45,
          x + half[0] * 0.45,
          top + 0.36,
          top + 0.43,
          o - 0.1,
          o + 0.36,
          63,
          0.02,
        );
        use(pen, d.shell, 0.7, seed);
        for (const t of [-0.32, 0.32]) {
          pen.block(
            x + half[0] * t - 0.08,
            x + half[0] * t + 0.08,
            top,
            top + 0.36,
            o - 0.05,
            o + 0.3,
            FRONT | LEFT | RIGHT,
          );
        }
      }
    });
  }
  if (deep > 1.5 && pick >= 0.72) {
    const r = Math.min(1.7, deep / 2);
    const x = (hw - r - 0.35) * (pick < 0.86 ? 1 : -1);
    pen.on(plan, () => drawGlassHouse(site, x, -hd + r + 0.2, r));
  }
  if (lod < 2 && (seed * 13.3) % 1 < 0.3 && lot.floors > 1) {
    const x = (hw - 0.75) * (pick < 0.36 || (pick >= 0.72 && pick < 0.86) ? -1 : 1);
    pen.on(plan, () => drawTurbine(site, x, -hd + 0.75));
  }
}

/** A bed with a flowing inner edge between the lip of the roof and the free middle. */
function drawBed(site: Site, edge: Path, reach: number, salt: number): void {
  const { pen, d, lod } = site;
  const { top, seed } = d;
  const { length } = edge;
  const columns = lod === 0 ? Math.max(6, Math.ceil(length / 0.85)) : lod === 1 ? 4 : 2;
  const inner = (t: number): number => {
    const wave = 0.72 + 0.28 * Math.sin(t * length * 0.9 + seed * 9 + salt * 2);
    return -0.24 - (reach - 0.24) * Math.min(1, Math.sin(Math.PI * t) * 1.8) ** 0.7 * wave;
  };
  pen.on(edge, () => {
    const at = (j: number): number => 1 - j / columns;
    if (lod < 2) {
      use(pen, d.shell.name === 'ceramic' ? d.shell : d.soffit, 0.85, seed);
      const lip: readonly Pair[] =
        lod === 0
          ? [
              [0.03, 0],
              [0.04, 0.22],
              [-0.03, 0.31],
              [-0.12, 0.22],
            ]
          : [
              [0.03, 0],
              [0, 0.3],
            ];
      pen.grid(lip.length - 1, columns, (i, j): Spot => {
        const [out, up] = lip[i]!;
        return [at(j) * length, top + up, inner(at(j)) - out];
      });
    }
    use(pen, paint('planter', [1, 1, 1], 0.5), 0.92);
    const rows = lod === 0 ? 2 : 1;
    pen.grid(rows, columns, (i, j): Spot => {
      const t = i / rows;
      const mound =
        lod === 0
          ? Math.sin(Math.PI * t) * (0.16 + 0.12 * Math.sin(j * 1.9 + i * 2 + seed * 30))
          : 0;
      return [at(j) * length, top + 0.22 + mound, lerp(inner(at(j)) + 0.05, -0.16, t)];
    });
    if (site.anchors && lod === 0) {
      edge.locate(length / 2);
      const o = inner(0.5) / 2;
      site.anchors.push({
        x: edge.px + edge.ax * o,
        y: top + 0.28,
        z: edge.pz + edge.az * o,
        nx: edge.ax,
        nz: edge.az,
        length: length * 0.8,
        kind: 'bed',
      });
    }
  });
}

/** Glass dome on a low base, with plants inside. */
function drawGlassHouse({ pen, d, lod }: Site, s: number, o: number, r: number): void {
  const { top } = d;
  const segments = lod === 0 ? 12 : lod === 1 ? 6 : 4;
  use(pen, d.shell, 0.9);
  pen.lathe(
    s,
    top,
    o,
    profile(
      [
        [r, 0],
        [r + 0.03, 0.26],
        [r - 0.06, 0.36],
      ],
      1.2,
    ),
    segments,
  );
  if (lod === 0) {
    use(pen, paint('planter'), 0.8);
    pen.lathe(
      s,
      top,
      o,
      profile(
        [
          [r - 0.1, 0.3],
          [r * 0.6, 0.62],
          [0, 0.85],
        ],
        1.4,
      ),
      9,
    );
  }
  const rise = r * 1.25;
  const steps = lod === 0 ? 5 : 2;
  const arc: Pair[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    arc.push([(r - 0.04) * Math.cos((t * Math.PI) / 2), 0.34 + rise * Math.sin((t * Math.PI) / 2)]);
  }
  use(pen, paint('glass', [1, 1, 1], 0.1), 1);
  pen.lathe(s, top, o, profile(arc, 1.5), segments);
  if (lod > 0) return;
  use(pen, d.shell, 0.95);
  for (let k = 0; k < 6; k++) {
    const angle = (Math.PI * 2 * k) / 6;
    pen.tube(
      arc.map(([a, y]): Spot => [
        s + Math.sin(angle) * (a + 0.02),
        top + y,
        o + Math.cos(angle) * (a + 0.02),
      ]),
      0.028,
      3,
    );
  }
}

/** Slim wind turbine with three twisted blades. */
function drawTurbine({ pen, d, lod }: Site, s: number, o: number): void {
  const { top } = d;
  use(pen, paint('ceramic', [1, 1, 1], 0.1), 1);
  pen.tube(
    [
      [s, top, o],
      [s, top + 1.6, o],
      [s, top + 4.4, o],
    ],
    [0.06, 0.03],
    lod === 0 ? 6 : 3,
  );
  const steps = lod === 0 ? 8 : 3;
  for (let k = 0; k < 3; k++) {
    const point = (i: number, side: number): Spot => {
      const t = i / steps;
      const angle = (Math.PI * 2 * k) / 3 + t * 1.9 + side * 0.32;
      const r = 0.16 + 0.42 * Math.sin(Math.PI * clamp(t, 0.02, 0.98)) ** 0.6;
      return [s + Math.sin(angle) * r, top + 1.55 + 2.7 * t, o + Math.cos(angle) * r];
    };
    pen.grid(steps, 1, (i, j) => point(i, j));
    pen.grid(steps, 1, (i, j) => point(i, 1 - j));
  }
}

/** Glass rooms below one large leaf that covers the whole roof. */
function drawPenthouse(site: Site): void {
  const { pen, d, lod, plan } = site;
  const { hw, hd, top, lot, seed } = d;
  const tilt = seed > 0.5 ? 1 : -1;
  const inlay = (seed * 9.7) % 1 < 0.6 ? paint('solar') : paint('planter', [0.95, 1.1, 0.7], 0.4);
  const height = (s: number, o: number): number => {
    const a = s / hw;
    const b = o / hd;
    return top + 3.25 + 0.75 * a * tilt + 0.55 * b + 0.7 * (1 - a * a) - 0.3 * b * b;
  };
  pen.on(plan, () => {
    if (lod === 3) {
      use(pen, d.roof, 1);
      const spot = (a: number, b: number, up = 0): Spot => [
        a * hw,
        height(a * hw, b * hd) + up,
        b * hd,
      ];
      pen.quad(spot(-0.9, 0.9), spot(0.9, 0.9), spot(0.9, -0.9), spot(-0.9, -0.9));
      if (d.roof.name !== 'ceramic') return;
      use(pen, inlay, 1, seed);
      pen.quad(
        spot(-0.6, 0.55, 0.2),
        spot(0.6, 0.55, 0.2),
        spot(0.6, -0.55, 0.2),
        spot(-0.6, -0.55, 0.2),
      );
      return;
    }
    drawLeaf(pen, 0, 0, [hw + 0.15, hd + 0.15], 3, height, d.roof, d.shell, d.soffit, lod);
    if (d.roof.name === 'ceramic') {
      // Solar glass or low plants in the middle of a plain leaf
      const across = lod === 0 ? 8 : lod === 1 ? 4 : 2;
      const along = lod === 0 ? 5 : lod === 1 ? 3 : 1;
      use(pen, inlay, 1, seed);
      pen.grid(across, along, (i, j): Spot => {
        const b = 0.6 - (1.2 * j) / along;
        const wide = 0.72 * Math.sqrt(1 - 0.6 * b * b);
        const s = hw * wide * ((2 * i) / across - 1);
        return [s, height(s, b * hd) + (lod === 2 ? 0.16 : 0.07), b * hd];
      });
      if (lod === 0 && inlay.name === 'solar') {
        const area: Pair = [hw * 1.3, hd * 1.2];
        const modules: Pair = [Math.round(area[0]), Math.round(area[1] / 1.7)];
        drawModules(pen, modules, area, [8, 5], (u, v) => {
          const b = 0.6 - 1.2 * v;
          const s = hw * 0.72 * Math.sqrt(1 - 0.6 * b * b) * (2 * u - 1);
          return [s, height(s, b * hd) + 0.095, b * hd];
        });
      }
    }
    if (lod === 0) {
      for (const [a, b] of [
        [-0.62, 0.7],
        [0.62, 0.7],
        [-0.62, -0.7],
        [0.62, -0.7],
      ] as const) {
        drawTree(
          pen,
          a * hw,
          b * hd,
          top,
          (s, o) => height(s, o) - 0.06,
          [1.3, 0.9],
          d.shell,
          lod,
          4,
          0.1,
        );
      }
    }
  });
  // The rooms have rounded corners as well.
  const samples: [number, number, number, number][] = [];
  const fx = Math.cos(lot.facing);
  const fz = Math.sin(lot.facing);
  const count = lod === 0 ? 24 : lod === 1 ? 12 : 6;
  for (let i = 0; i <= count; i++) {
    const angle = -Math.PI + (Math.PI * 2 * i) / count;
    const c = Math.sin(angle);
    const e = Math.cos(angle);
    const r = (Math.abs(c) ** 3.4 + Math.abs(e) ** 3.4) ** (-1 / 3.4);
    const u = c * r * hw * 0.72;
    const v = e * r * hd * 0.7 - hd * 0.08;
    const nu = Math.sign(c) * Math.abs(c) ** 2.4 * hd;
    const nv = Math.sign(e) * Math.abs(e) ** 2.4 * hw;
    const l = Math.hypot(nu, nv) || 1;
    samples.push([
      lot.x + fx * v + fz * u,
      lot.z + fz * v - fx * u,
      (fx * nv + fz * nu) / l,
      (fz * nv - fx * nu) / l,
    ]);
  }
  const rooms = new Path(samples);
  pen.on(rooms, () => {
    const panes = lod === 0 ? Math.round(rooms.length / 1.8) : lod === 1 ? 6 : 3;
    for (let i = 0; i < panes; i++) {
      const a = (rooms.length * i) / panes;
      use(pen, paint('window'), 0.6, (seed * 31 + i * 0.37) % 1);
      paneWall(pen, a, (rooms.length * (i + 1)) / panes, top, top + 3.3, 0);
      if (lod > 0) continue;
      use(pen, d.frame, 0.6, seed);
      pen.block(a - 0.03, a + 0.03, top, top + 3.6, 0, 0.09, FRONT | LEFT | RIGHT);
    }
  });
}

/** Curved roof along the depth of the building with a large opening in its gable. */
function drawBoat(site: Site, glass: boolean): void {
  const { pen, d, lod, plan } = site;
  const { hw, hd, top, lot, seed } = d;
  const spans = !glass && lot.width > 15.5 ? 2 : 1;
  const half = hw / spans;
  const rise = Math.min(glass ? 4.8 : 6, half * (glass ? 0.78 : 1.02));
  const power = glass ? 2.3 : 1.55 + 0.75 * ((seed * 5.1) % 1);
  const curve = (x: number): number => 1 - Math.min(1, Math.abs(x)) ** power;
  const rows = lod === 0 ? 9 : lod === 1 ? 4 : 2;
  const columns = lod === 0 ? 4 : 1;
  // The ridge sinks a little towards the back.
  const lift = (o: number): number => (glass ? 1 : lerp(0.86, 1, ((o + hd) / (2 * hd)) ** 2));
  const front = straight(lot, [-hw, hd], [hw, hd]);
  const back = straight(lot, [hw, -hd], [-hw, -hd]);
  for (let n = 0; n < spans; n++) {
    const middle = -hw + half * (2 * n + 1);
    const surface = (
      from: number,
      to: number,
      raise: number,
      material: Paint,
      steps: number,
      ends: Pair = [-1, 1],
    ): void => {
      use(pen, material, 1, seed);
      for (const hand of [-1, 1]) {
        pen.grid(steps, columns, (i, j): Spot => {
          const x = lerp(from, to, i / steps);
          const t = hand < 0 ? j / columns : 1 - j / columns;
          const o = lerp(ends[0], ends[1], t) * (hd - 0.02);
          return [middle + hand * x * (half + raise), top + (rise * curve(x) + raise) * lift(o), o];
        });
      }
    };
    const frames = (from: number, to: number, raise: number, ends: Pair): void => {
      const long = (ends[1] - ends[0]) * hd;
      const wide = (from - to) * half * 1.15;
      for (const hand of [-1, 1]) {
        const modules: Pair = [
          Math.max(1, Math.round(wide / 1.1)),
          Math.max(2, Math.round(long / 1.7)),
        ];
        drawModules(pen, modules, [wide, long], [4, 3], (u, v) => {
          const x = lerp(from, to, u);
          const o = lerp(ends[0], ends[1], hand < 0 ? v : 1 - v) * (hd - 0.02);
          return [middle + hand * x * (half + raise), top + (rise * curve(x) + raise) * lift(o), o];
        });
      }
    };
    pen.on(plan, () => {
      surface(1, 0, 0, glass ? paint('glass', [1, 1, 1], 0.1) : d.roof, rows);
      if (glass || d.roof.name === 'solar') return;
      if (lod < 2) surface(0.62, 0.18, 0.05, paint('solar'), lod === 0 ? 4 : 2, [-0.8, 0.72]);
      if (lod > 0) return;
      frames(0.62, 0.18, 0.062, [-0.8, 0.72]);
      // Caps along the ridge, each a little wider at the end that covers the next one.
      const caps = Math.max(6, Math.round((2 * hd) / 0.46));
      use(pen, d.roof.name === 'copper' ? d.roof : d.shell, 0.95, seed);
      const ridge = (o: number): Spot => [middle, top + rise * lift(o) + 0.015, o];
      for (let k = 0; k < caps; k++) {
        const from = -hd + (2 * hd * k) / caps;
        pen.tube([ridge(from - 0.04), ridge(from + (2 * hd) / caps)], [0.13, 0.1], 5);
      }
      if (n === 0 && (seed * 17.3) % 1 < 0.55) {
        const x = seed < 0.5 ? 0.5 : -0.5;
        const o = -hd * 0.55;
        // The panels end before it.
        const foot = top + rise * curve(x) * lift(o);
        drawChimney(pen, middle + x * half * 1.42, o, foot - rise * 0.5, foot + 0.75);
      }
    });
    if (glass && lod < 2) {
      pen.on(plan, () => {
        const ribs = lod === 0 ? Math.max(3, Math.round((2 * hd) / 1.9)) : 2;
        use(pen, d.shell, 1, seed);
        for (let k = 1; k < ribs; k++) {
          const o = -hd + (2 * hd * k) / ribs;
          const line: Spot[] = [];
          for (let i = 0; i <= rows * 2; i++) {
            const x = -1 + i / rows;
            line.push([middle + x * half, top + rise * curve(x) + 0.03, o]);
          }
          pen.tube(line, 0.07, lod === 0 ? 4 : 3);
        }
        if (lod > 0) return;
        surface(0.45, 0.05, 0.06, paint('solar'), 3, [-0.95, 0.95]);
        frames(0.45, 0.05, 0.075, [-0.95, 0.95]);
        use(pen, paint('planter'), 0.8);
        // Rows of plants with a path between them.
        for (const side of [-0.62, 0, 0.62]) {
          pen.grid(8, 3, (i, j): Spot => {
            const bush = Math.sin((Math.PI * j) / 3) * Math.min(1, Math.sin((Math.PI * i) / 8) * 3);
            return [
              middle + half * (side + 0.2 * ((2 * j) / 3 - 1)),
              top + 0.02 + bush * (0.75 + 0.3 * Math.sin(i * 2.1 + side * 5)),
              hd * 0.8 * (1 - i / 4),
            ];
          });
        }
      });
    }
    if (lod === 3) {
      for (const wall of [front, back]) {
        pen.on(wall, () => {
          use(pen, d.wall, 0.95, seed);
          const c = wall === front ? hw + middle : hw - middle;
          const k = wall === front ? 1 : 0.86;
          pen.quad(
            [c - half, top, 0],
            [c + half, top, 0],
            [c + half * 0.55, top + rise * curve(0.55) * k, 0],
            [c - half * 0.55, top + rise * curve(0.55) * k, 0],
          );
        });
      }
      continue;
    }
    const gable = (wall: Path, c: number, k: number, main: boolean): void => {
      pen.on(wall, () => {
        const holes: PlacedHole[] = [];
        const width = Math.min(glass ? half * 1.5 : half * 0.95, main ? 7 : 1.6);
        const height = main ? rise * (glass ? 0.8 : 0.66) : 1.7;
        const kind = glass ? 'basket' : d.opening === 'disc' || power < 1.9 ? 'parabola' : 'round';
        if (main || rise > 3) {
          holes.push({
            hole: makeHole(width, height, kind, lod === 0 ? 10 : 6),
            s: c,
            y: top + 0.35,
          });
        }
        use(pen, d.wall, 0.98, seed);
        const line = (s: number): number => top + rise * curve((s - c) / half) * k;
        if (lod >= 2) pen.pierced(c - half, c + half, top - 0.05, line, [], half / 1.5);
        else
          pen.pierced(
            c - half,
            c + half,
            top - 0.05,
            line,
            lod === 0 ? holes : [],
            half / (lod === 0 ? 7 : 3),
          );
        for (const hole of holes) {
          drawWindow(
            pen,
            hole,
            {
              reveal: d.shell,
              frame: d.frame,
              glazing: 'grid',
              depth: 0.32,
              flare: 0.14,
              lip: main,
              lit: main && d.glow,
              coarse: !main,
            },
            (seed * 3.3) % 1,
            lod,
          );
        }
        if (lod >= 2) return;
        // A rounded rim follows the curve and shades the gable.
        const points: Pair[] = [];
        const steps = lod === 0 ? 18 : 8;
        for (let i = 0; i <= steps; i++) {
          const x = -Math.cos((Math.PI * i) / steps);
          points.push([c + x * half, line(c + x * half)]);
        }
        use(pen, d.shell, 1, seed);
        pen.ribbon(outline(points), 0, 0, lod === 0 ? RIM : RIM_COARSE, 0);
        if (main && d.glow && lod === 0) {
          use(pen, LIGHT, 1, 0.5);
          pen.ribbon(outline(points), 0, 0, RIM_LIGHT, 0);
        }
      });
    };
    gable(front, hw + middle, 1, true);
    gable(back, hw - middle, lift(-hd), false);
  }
}

const RIM = profile(
  [
    [-0.24, 0],
    [-0.2, 0.17],
    [-0.08, 0.27],
    [0.06, 0.24],
    [0.13, 0.08],
    [0.1, -0.12],
    [0, -0.3],
  ],
  1.3,
);
const RIM_COARSE = profile([
  [-0.2, 0.05],
  [-0.05, 0.25],
  [0.12, 0],
]);
const RIM_LIGHT = profile([
  [-0.262, 0.02],
  [-0.245, 0.09],
]);

/** Curved sheds that open their glass sides to the light. */
function drawSheds(site: Site): void {
  const { pen, d, lod, plan } = site;
  const { hw, hd, top, lot, seed } = d;
  const count = Math.max(2, Math.round(lot.width / 4.6));
  const width = lot.width / count;
  const rise = 2.7;
  const hand = seed > 0.5 ? 1 : -1;
  const curve = (t: number): number => 0.12 + 0.88 * Math.sin((t * Math.PI) / 2) ** 1.25;
  const rows = lod === 0 ? 7 : lod === 1 ? 3 : 1;
  const front = straight(lot, [-hw, hd], [hw, hd]);
  const back = straight(lot, [hw, -hd], [-hw, -hd]);
  for (let n = 0; n < count; n++) {
    // t runs from the low to the high edge of a shed.
    const x = (t: number): number => (hand > 0 ? -hw + width * (n + t) : hw - width * (n + t));
    pen.on(plan, () => {
      const sheet = (
        from: number,
        to: number,
        raise: number,
        material: Paint,
        steps: number,
        inset: number,
      ): void => {
        use(pen, material, 1, seed);
        pen.grid(steps, 1, (i, j): Spot => {
          const t = lerp(from, to, i / steps);
          const o = (hd - inset) * (hand > 0 ? 2 * j - 1 : 1 - 2 * j);
          return [x(t), top + rise * curve(t) + raise, o];
        });
      };
      sheet(
        0,
        1,
        0,
        d.shell.name === 'ceramic' ? d.shell : paint('copper', [1, 1, 1], 0.5),
        rows,
        0.02,
      );
      if (lod < 2) sheet(0.12, 0.9, 0.05, paint('solar'), lod === 0 ? 5 : 2, 0.7);
      if (lod === 0) {
        const long = 2 * (hd - 0.7);
        const modules: Pair = [
          Math.max(1, Math.round((width * 0.9) / 1.1)),
          Math.round(long / 1.7),
        ];
        drawModules(pen, modules, [width * 0.95, long], [5, 1], (u, v) => {
          const t = lerp(0.12, 0.9, u);
          return [x(t), top + rise * curve(t) + 0.064, (hd - 0.7) * hand * (2 * v - 1)];
        });
      }
      const s = x(1) - 0.002 * hand;
      const low = top + (n === count - 1 ? 0 : rise * curve(0));
      const high = top + rise;
      const panes = lod === 0 ? Math.max(3, Math.round(hd)) : 1;
      for (let k = 0; k < panes; k++) {
        const a = -hd + 0.02 + ((2 * hd - 0.04) * k) / panes;
        const b = -hd + 0.02 + ((2 * hd - 0.04) * (k + 1)) / panes;
        use(pen, paint('window'), 0.9, (seed * 17 + k * 0.29 + n * 0.41) % 1);
        if (hand > 0) pen.quad([s, low, b], [s, low, a], [s, high, a], [s, high, b]);
        else pen.quad([s, low, a], [s, low, b], [s, high, b], [s, high, a]);
        if (lod > 0 || k === 0) continue;
        use(pen, d.frame, 0.9, seed);
        pen.tube(
          [
            [s + 0.02 * hand, low, a],
            [s + 0.02 * hand, high, a],
          ],
          0.035,
          4,
        );
      }
    });
    for (const wall of [front, back]) {
      const main = wall === front;
      const c = (t: number): number => (main ? hw + x(t) : hw - x(t));
      const a = Math.min(c(0), c(1));
      const b = Math.max(c(0), c(1));
      const line = (s: number): number => {
        const t = clamp((s - c(0)) / (c(1) - c(0)), 0, 1);
        return top + rise * curve(t);
      };
      pen.on(wall, () => {
        use(pen, d.wall, 0.98, seed);
        const hole: PlacedHole = {
          hole: makeHole(1.25, 1.25, 'disc', 8),
          s: c(0.66),
          y: top + 0.3,
        };
        const step = lod === 0 ? 0.5 : lod === 1 ? width / 3 : width;
        pen.pierced(a, b, top - 0.05, line, lod === 0 && main ? [hole] : [], step);
        if (lod >= 2) return;
        if (main) {
          drawWindow(
            pen,
            hole,
            {
              reveal: d.shell,
              frame: d.frame,
              glazing: 'plain',
              depth: 0.25,
              flare: 0.1,
              lip: true,
            },
            (seed + n * 0.3) % 1,
            lod,
          );
        }
        const points: Pair[] = [];
        const steps = lod === 0 ? 9 : 4;
        for (let i = 0; i <= steps; i++) {
          const s = a + ((b - a) * i) / steps;
          points.push([s, line(s)]);
        }
        use(pen, d.shell, 1, seed);
        pen.ribbon(
          outline(points),
          0,
          0,
          main && lod === 0 ? SHED_RIM : RIM_COARSE,
          main ? 0 : -0.08,
        );
      });
    }
  }
}

const SHED_RIM = profile(
  [
    [-0.16, 0],
    [-0.12, 0.14],
    [0.02, 0.18],
    [0.08, 0.06],
    [0.05, -0.1],
  ],
  1.3,
);

/** Dome with petals of glass and shell. */
function drawDome(site: Site): void {
  const { pen, d, lod, plan } = site;
  const { hw, hd, top, seed } = d;
  const wide = d.roofStyle === 'shell';
  const ru = wide ? hw * 0.93 : Math.min(hw, hd) * 0.88;
  const rd = wide ? hd * 0.93 : ru;
  const rise = Math.min(5.6, Math.min(ru, rd) * (wide ? 0.72 : 0.95));
  const petals = lod === 0 ? 10 : lod === 1 ? 8 : lod === 2 ? 8 : 4;
  const rows = lod === 0 ? 7 : lod === 1 ? 4 : 2;
  const around = lod === 0 ? 3 : 1;
  const point = (angle: number, t: number, raise: number): Spot => {
    const c = Math.sin(angle);
    const e = Math.cos(angle);
    const k = wide ? (Math.abs(c) ** 2.6 + Math.abs(e) ** 2.6) ** (-1 / 2.6) : 1;
    const q = Math.cos((t * Math.PI) / 2) ** 0.92;
    return [
      c * k * (ru * q + raise),
      top + 0.35 + rise * Math.sin((t * Math.PI) / 2) ** 1.05 + raise * t,
      e * k * (rd * q + raise),
    ];
  };
  const cover = d.roof.name === 'solar' ? paint('solar') : d.roof;
  pen.on(plan, () => {
    use(pen, d.shell, 0.95, seed);
    if (lod < 3) {
      pen.grid(lod === 0 ? 3 : 1, lod === 0 ? 30 : petals, (i, j): Spot => {
        const [s, , o] = point(
          -Math.PI + (Math.PI * 2 * j) / (lod === 0 ? 30 : petals),
          0,
          lod === 0 ? 0.12 - 0.05 * i : 0.06,
        );
        return [s, top + (lod === 0 ? [0, 0.3, 0.42, 0.36][i]! : i * 0.4), o];
      });
    }
    for (let p = 0; p < petals; p++) {
      const a0 = -Math.PI + (Math.PI * 2 * p) / petals;
      const a1 = a0 + (Math.PI * 2) / petals;
      const clear = p % 2 === 1;
      use(
        pen,
        clear ? paint('window') : cover,
        clear ? 0.9 : 1,
        clear ? (seed * 11 + p * 0.31) % 1 : seed,
      );
      pen.grid(rows, around, (i, j) =>
        point(lerp(a0, a1, j / around), (i / rows) * 0.97, clear ? -0.05 : 0),
      );
      if (lod > 0) continue;
      if (clear) {
        // Bars divide the large panes.
        pen.detail(() => {
          use(pen, d.frame, 0.95, seed);
          const bar = (points: Spot[]): void => pen.tube(points, 0.028, 4);
          const mid = (a0 + a1) / 2;
          // It follows the rows of the glass, or it would sink into it.
          bar(Array.from({ length: rows }, (_, i) => point(mid, (i / rows) * 0.97, -0.03)));
          for (const t of [(2 / rows) * 0.97, (4 / rows) * 0.97]) {
            bar(Array.from({ length: 4 }, (_, i) => point(lerp(a0, a1, i / 3), t, -0.03)));
          }
        });
      }
      use(pen, d.shell, 1, seed);
      pen.tube(
        Array.from({ length: rows + 1 }, (_, i) => point(a0, (i / rows) * 0.97, 0.02)),
        [0.13, 0.06],
        5,
      );
    }
    if (lod >= 2) return;
    // A small lantern lets the warm air out.
    use(pen, d.shell, 1, seed);
    const y = top + 0.3 + rise;
    pen.lathe(
      0,
      y,
      0,
      profile(
        [
          [0.55, -0.1],
          [0.5, 0.06],
          [0.36, 0.1],
        ],
        1.2,
      ),
      lod === 0 ? 10 : 5,
    );
    use(pen, paint('emissive', [1, 0.76, 0.46], 0), 1, 0.45);
    pen.lathe(
      0,
      y,
      0,
      profile([
        [0.34, 0.08],
        [0.34, 0.6],
      ]),
      lod === 0 ? 10 : 5,
    );
    use(pen, d.shell, 1, seed);
    pen.lathe(
      0,
      y,
      0,
      profile(
        [
          [0.3, 0.58],
          [0.56, 0.62],
          [0.5, 0.72],
          [0.12, 0.92],
          [0.03, 1.5],
          [0, 1.55],
        ],
        1,
      ),
      lod === 0 ? 10 : 5,
    );
  });
}
