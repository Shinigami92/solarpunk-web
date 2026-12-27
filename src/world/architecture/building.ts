import { lerp, smoothstep } from '../random.ts';
import type { Lot } from '../plan/buildings.ts';
import type { SurfaceBuilder, Vec3 } from '../surface.ts';
import {
  drawAwning,
  drawBalcony,
  drawCanopy,
  drawEspalier,
  drawLamp,
  drawLouvres,
  drawPipe,
  drawPod,
  drawPost,
  drawRelief,
  drawSconce,
  drawShutter,
  drawSign,
  drawTree,
  drawTrough,
  drawVent,
  drawWindow,
  LIGHT,
  paint,
  paneWall,
  SHAPES,
  squeeze,
  use,
  type Paint,
  type WindowStyle,
} from './elements.ts';
import {
  BOTTOM,
  FRONT,
  LEFT,
  makeHole,
  outline,
  Path,
  Pen,
  profile,
  RIGHT,
  TOP,
  type ArchKind,
  type Hole,
  type Pair,
  type PlacedHole,
  type Profile,
  type Spot,
} from './pen.ts';
import { drawRoof } from './roofs.ts';
import { designBuilding, type Design } from './styles.ts';

export const FLOOR = 3.4;
const FOUNDATION = 6;

/** A place where plants grow out of a building, for the vegetation. */
export interface PlantAnchor {
  x: number;
  y: number;
  z: number;
  /** Direction away from the building. */
  nx: number;
  nz: number;
  /** Free length along the wall. */
  length: number;
  /** Trailing plants hang over an edge, beds grow upwards. */
  kind: 'trail' | 'bed';
}

/** Pen for houses: their walls carry coordinates that start at the ground and at the murals. */
class HousePen extends Pen {
  left = 0;
  base = 0;

  override v(
    s: number,
    y: number,
    o: number,
    ns: number,
    ny: number,
    no: number,
    u: number,
    v: number,
    ao?: number,
  ): number {
    return super.v(s, y, o, ns, ny, no, u - this.left, v - this.base, ao);
  }
}

/** The surface shader reads these numbers from the seed, see `surface-material.ts`. */
const GROUNDED = 2;
const MURAL = 8;
/** Glass from floor to ceiling shows a home, on the ground floor a shop. */
const paneSeed = (floor: number, seed: number): number => (floor === 0 ? 4 : 2) + seed * 0.99;

/** A large painting on a wall without windows. */
interface Mural {
  from: number;
  to: number;
  code: number;
}

/** Distances along the outline at which its sides begin and end. */
interface Marks {
  start: number;
  front0: number;
  front1: number;
  right0: number;
  right1: number;
  back0: number;
  back1: number;
  left0: number;
  left1: number;
}

export interface Site {
  pen: HousePen;
  d: Design;
  lod: number;
  path: Path;
  /** Straight line through the middle: s is to the right, o towards the street. */
  plan: Path;
  marks: Marks;
  ground: (x: number, z: number) => number;
  anchors: PlantAnchor[] | undefined;
  murals: Mural[];
}

/** A straight wall between two points of the plan, given as right and front distances. */
export function straight(lot: Lot, a: Pair, b: Pair): Path {
  const fx = Math.cos(lot.facing);
  const fz = Math.sin(lot.facing);
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const nu = -(b[1] - a[1]) / l;
  const nd = (b[0] - a[0]) / l;
  const sample = ([u, d]: Pair): [number, number, number, number] => [
    lot.x + fx * d + fz * u,
    lot.z + fz * d - fx * u,
    fx * nd + fz * nu,
    fz * nd - fx * nu,
  ];
  return new Path([sample(a), sample(b)]);
}

function trace(d: Design, lod: number): { path: Path; marks: Marks } {
  const { lot, hw, hd } = d;
  const fx = Math.cos(lot.facing);
  const fz = Math.sin(lot.facing);
  const samples: [number, number, number, number][] = [];
  let length = 0;
  let pu = 0;
  let pd = 0;
  const add = (u: number, v: number, nu: number, nv: number): number => {
    if (samples.length > 0) {
      const step = Math.hypot(u - pu, v - pd);
      if (step < 1e-4) return length;
      length += step;
    }
    pu = u;
    pd = v;
    samples.push([
      lot.x + fx * v + fz * u,
      lot.z + fz * v - fx * u,
      fx * nv + fz * nu,
      fz * nv - fx * nu,
    ]);
    return length;
  };
  const corner = (cu: number, cv: number, r: number, from: number): number => {
    const fine =
      lod === 0 ? Math.ceil(r / 0.34) + 1 : lod === 1 ? (r > 0.8 ? 3 : 1) : r > 0.8 ? 2 : 1;
    const steps = Math.min(7, fine);
    for (let i = 0; i <= steps; i++) {
      const angle = from + (Math.PI / 2) * (i / steps);
      const nu = Math.sin(angle);
      const nv = Math.cos(angle);
      add(cu + r * nu, cv + r * nv, nu, nv);
    }
    return length;
  };
  const [rl, rr, rb] = d.corners;
  const start = 0;
  const front0 = corner(-hw + rl, hd - rl, rl, -Math.PI / 2);
  const [depth, waves] = d.bend;
  if (depth > 0 && lod < 2) {
    // The front swings back between its fixed ends.
    const u0 = -hw + Math.max(rl, d.trellis < 0 ? 2 : 0);
    const u1 = hw - Math.max(rr, d.trellis > 0 ? 2 : 0);
    const span = u1 - u0;
    const steps = Math.ceil(span / (lod === 0 ? 0.62 : 1.8));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const angle = Math.PI * 2 * waves * t;
      const inset = depth * (0.5 - 0.5 * Math.cos(angle));
      const slope = (depth * 0.5 * Math.sin(angle) * Math.PI * 2 * waves) / span;
      const l = Math.hypot(slope, 1);
      add(u0 + span * t, hd - inset, slope / l, 1 / l);
    }
  }
  const front1 = add(hw - rr, hd, 0, 1);
  const right0 = corner(hw - rr, hd - rr, rr, 0);
  const right1 = add(hw, -hd + rb, 1, 0);
  const back0 = corner(hw - rb, -hd + rb, rb, Math.PI / 2);
  const back1 = add(-hw + rb, -hd, 0, -1);
  const left0 = corner(-hw + rb, -hd + rb, rb, Math.PI);
  const left1 = add(-hw, hd - rl, -1, 0);
  return {
    path: new Path(samples),
    marks: { start, front0, front1, right0, right1, back0, back1, left0, left1 },
  };
}

/**
 * Adds one building. The result depends only on the lot and the ground around it. The optional
 * list receives the places where plants can grow.
 */
export function buildBuilding(
  out: SurfaceBuilder,
  lot: Lot,
  lod: 0 | 1 | 2 | 3,
  ground: (x: number, z: number) => number,
  anchors?: PlantAnchor[],
): void {
  if (lot.floors === 0 || lot.roof === 'tower') return;
  const d = designBuilding(lot);
  const { path, marks } = trace(d, lod);
  const pen = new HousePen(out, path);
  const plan = straight(lot, [0, 0], [1, 0]);
  const site: Site = { pen, d, lod, path, plan, marks, ground, anchors, murals: [] };
  if (lod === 3) {
    drawFar(site);
    return;
  }
  const height = d.top - lot.y;
  pen.shade = (_, y) =>
    lerp(0.6, 1, smoothstep(-0.2, 1.7, y - lot.y)) * (y > lot.y + height - 0.5 ? 0.72 : 1);
  site.murals = planMurals(site);
  drawFoundation(site);
  const zone = frontZone(site);
  if (d.kind === 'waves') drawWaves(site, zone);
  else if (d.kind === 'lattice') drawLattice(site, zone);
  else if (d.kind === 'ribs') drawRibs(site, zone);
  else drawCells(site, zone);
  drawSides(site, zone);
  if (d.trellis !== 0) drawTrellisWall(site, zone);
  if (lod === 0) drawDetails(site, zone);
  drawEdge(site, zone);
  drawRoof(site);
}

/** The part of the front that can be designed freely, including round corners. */
function frontZone({ d, marks }: Site): Pair {
  const scale = (marks.front1 - marks.front0) / (2 * d.hw - d.corners[0] - d.corners[1]);
  const wide = d.kind === 'waves' || d.kind === 'lattice';
  const [left, right] = d.corners;
  // Glass floors run around soft corners, single openings stay on the front.
  const s0 =
    d.trellis < 0
      ? marks.front0 + (1.95 - left) * scale
      : left < 0.6
        ? marks.front0 + 0.15
        : wide
          ? marks.start + 0.2
          : marks.front0 - left * 0.45;
  const s1 =
    d.trellis > 0
      ? marks.front1 - (1.95 - right) * scale
      : right < 0.6
        ? marks.front1 - 0.15
        : wide
          ? marks.right0 + Math.min(2.2, (marks.right1 - marks.right0) * 0.35)
          : marks.front1 + right * 0.45;
  return [s0, s1];
}

const FOOTING = profile([
  [0.1, -FOUNDATION],
  [0.1, 0],
]);

function drawFoundation({ pen, d, lod, path }: Site): void {
  use(pen, paint('limestone', [0.92, 0.88, 0.8], 0.7), 0.6, d.seed);
  if (lod === 0) {
    pen.moulding(FOOTING, 0, path.length, d.lot.y, { caps: false });
    return;
  }
  pen.wall(0, path.length, d.lot.y - FOUNDATION, d.lot.y, 0, 0.6, 0.6);
}

/** Part of the outer walls with its openings. Murals run across it. */
function drawStrip(
  { pen, d, murals }: Site,
  surface: Paint,
  from: number,
  to: number,
  y0: number,
  y1: number,
  holes: readonly PlacedHole[] = [],
): void {
  let cursor = from;
  const draw = (end: number, seed: number): void => {
    if (end - cursor > 0.005) {
      const a = cursor;
      use(pen, surface, 1, seed);
      const inside = holes.filter(({ s }) => s > a && s < end);
      pen.pierced(a, end, y0, y1, inside);
    }
    cursor = Math.max(cursor, end);
  };
  pen.base = d.lot.y;
  for (const mural of murals) {
    if (mural.to <= cursor || mural.from >= to) continue;
    draw(mural.from, GROUNDED + d.seed);
    pen.left = (mural.from + mural.to) / 2;
    draw(Math.min(to, mural.to), mural.code);
    pen.left = 0;
  }
  draw(to, GROUNDED + d.seed);
  pen.base = 0;
}

/** One skin for the whole height. Enough where floors can't be told apart. */
function drawSkin(site: Site): void {
  const { d, path } = site;
  drawStrip(site, d.wall, 0, path.length, d.lot.y, d.top);
}

/** Uneven positions from 0 to 1 that are the same on every level of detail. */
const wobble = (seed: number, i: number): number => {
  const t = Math.sin(seed * 917.3 + i * 78.233) * 43758.5453;
  return t - Math.floor(t);
};

interface Openings {
  holes: PlacedHole[];
  styles: WindowStyle[];
}

function drawOpenings(site: Site, { holes, styles }: Openings, salt: number): void {
  const { pen, d, lod } = site;
  holes.forEach((hole, i) => {
    drawWindow(pen, hole, styles[i]!, wobble(d.seed + salt, i), lod);
  });
}

/** Holes need fewer segments the farther away they are, and the higher they are above the street. */
function cut(lod: number, width: number, height: number, kind: ArchKind, high = 0): Hole {
  if (lod > 0) return makeHole(width, height, kind, lod === 1 && high < 2 ? 6 : 4);
  if (kind === 'cell') return makeHole(width, height, kind, high < 1 ? 8 : 6);
  return makeHole(width, height, kind, high < 0 ? 16 : high < 1 ? 12 : 8);
}

/** Shell with deep rounded openings. */
function drawCells(site: Site, [z0, z1]: Pair): void {
  const { pen, d, lod, path } = site;
  const { lot } = d;
  const bay = (z1 - z0) / d.bays;
  const style: WindowStyle = {
    reveal: d.wall.name === 'ceramic' ? d.wall : d.shell,
    frame: d.frame,
    glazing: d.glazing,
    depth: 0.3,
    flare: d.loose ? 0.17 : 0.12,
    lip: d.wall.name !== 'timber',
  };
  const end = path.length;
  if (lod >= 2) drawFarGallery(site);
  for (let f = 0; f < lot.floors; f++) {
    const y0 = lot.y + f * FLOOR;
    const last = f === lot.floors - 1;
    const y1 = last ? d.top : y0 + FLOOR;
    const openings: Openings = { holes: [], styles: [] };
    const extra: (() => void)[] = [];
    for (let b = 0; b < d.bays; b++) {
      const s = z0 + bay * (b + 0.5);
      if (f === 0) {
        drawEntry(site, s, bay, b === d.door, openings, extra, style);
        continue;
      }
      if (b === d.pod) {
        if (f === 1) {
          const half = Math.min(bay * 0.46, 1.6);
          const floors = Math.max(1, lot.floors - 1 - (lot.floors > 3 ? 1 : 0));
          extra.push(() => {
            drawPod(
              pen,
              s - half,
              s + half,
              y0 + 0.34,
              floors,
              FLOOR,
              1.02,
              { shell: d.shell, soffit: d.soffit, frame: d.frame, roof: d.roof },
              d.seed,
              lod,
            );
          });
        }
        if (!(lot.floors > 3 && last)) continue;
      }
      const door =
        lod < 3 &&
        (d.balconies === 'column'
          ? b === (d.door + 1) % d.bays
          : d.balconies === 'stagger'
            ? (b + f) % (lot.floors > 4 ? 3 : 2) === 0
            : d.balconies === 'row' && f === 1);
      const r1 = wobble(d.seed, b * 7 + f * 31);
      const r2 = wobble(d.seed, b * 13 + f * 5 + 3);
      let width = Math.min(bay - 0.5, bay * d.open);
      let height = 2.25;
      let y = y0 + 0.62;
      let shift = 0;
      let kind = d.opening;
      if (d.loose) {
        width = Math.min(bay - 0.42, bay * (0.48 + 0.4 * r1));
        height = 1.75 + 0.75 * r2;
        y = y0 + 0.5 + (2.3 - height) * wobble(d.seed, b + f * 3);
        shift = (bay - 0.42 - width) * (r2 - 0.5) * 0.9;
      }
      if (door) {
        height = 2.62;
        y = y0 + 0.06;
        if (kind === 'disc') kind = 'cell';
        width = Math.max(width, Math.min(1.5, bay - 0.4));
      } else if (kind === 'disc') {
        height = Math.min(width, 2.3);
        width = height;
      } else if (last && lot.roof !== 'terrace' && kind === 'cell') {
        height = Math.min(height, 2.2);
      }
      openings.holes.push({ hole: cut(lod, width, height, kind, f - 1), s: s + shift, y });
      openings.styles.push(f > 1 ? { ...style, lip: f === 2 && style.lip, plain: true } : style);
      if (door) {
        const half = Math.min(bay * 0.5 - 0.08 - Math.abs(shift), width / 2 + 0.55);
        extra.push(() => {
          drawBalcony(
            pen,
            s + shift - half,
            s + shift + half,
            y0 + 0.02,
            1.05,
            {
              shell: d.shell,
              soffit: d.soffit,
              floor: d.deck,
              metal: d.metal,
              railing: d.railing,
            },
            lod,
            r1,
            f > 2,
          );
          plant(site, s + shift, y0 + 0.3, 0.95, half * 1.3, 'trail');
        });
      }
    }
    if (lod < 2) {
      drawWalls(site, 0, f, y0, y1, lod === 0 ? withSides(site, f, openings) : []);
    } else if (f === 0) drawSkin(site);
    drawOpenings(site, openings, f);
    for (const draw of extra) draw();
    if (f === 1 && lod === 0) {
      const flat = d.trellis < 0 ? [z0 - 0.02, end] : [0, d.trellis > 0 ? z1 + 0.02 : end];
      use(pen, d.shell, 0.95, d.seed);
      let start = flat[0]!;
      for (const { from, to } of [...site.murals, { from: flat[1]!, to: end }]) {
        if (from - start > 0.05) {
          pen.moulding(SHAPES.thin, start, from, y0 - 0.08, { caps: false, scale: 1.3 });
        }
        start = Math.max(start, to);
      }
      if (d.glow) {
        use(pen, LIGHT, 1, 0.5);
        pen.wall(z0, z1, y0 - 0.22, y0 - 0.19, 0.012);
      }
    }
  }
}

/** The glazed part of the back, or nothing where the hill covers it. */
function galleryZone({ d, marks, path, ground }: Site, f: number): Pair | undefined {
  if (!d.gallery) return undefined;
  const zone: Pair = [marks.back0 + 0.1, marks.back1 - 0.1];
  const y = d.lot.y + f * FLOOR + 0.35;
  for (const t of [0.05, 0.35, 0.65, 0.95]) {
    path.locate(lerp(zone[0], zone[1], t));
    if (ground(path.px + path.ax * 0.8, path.pz + path.az * 0.8) > y) return undefined;
  }
  return zone;
}

const RECESS = 0.45;

const LEDGE = profile(
  [
    [-RECESS - 0.02, -0.3],
    [0.08, -0.27],
    [0.2, -0.08],
    [0.2, 0.12],
    [0.12, 0.25],
    [0.02, 0.2],
  ],
  1.3,
);
const LEDGE_PLANTS = profile(
  [
    [0.1, 0.2],
    [-0.14, 0.36],
    [-0.36, 0.2],
  ],
  1.4,
);
const LEDGE_FLAT = profile([
  [-RECESS - 0.02, -0.3],
  [0.1, -0.28],
  [0.15, 0.2],
  [-RECESS, 0.22],
]);

/** Walls of one floor with all openings, and the gallery at the back. */
function drawWalls(
  site: Site,
  from: number,
  f: number,
  y0: number,
  y1: number,
  holes: readonly PlacedHole[],
): void {
  const { pen, d, lod, path } = site;
  const zone = galleryZone(site, f);
  const wall = f === 0 ? d.ground : d.wall;
  if (!zone) {
    drawStrip(site, wall, from, path.length, y0, y1, holes);
    return;
  }
  const [a, b] = zone;
  drawStrip(site, wall, from, a, y0, y1, holes);
  drawStrip(site, wall, b, path.length, y0, y1, holes);
  if (f === d.lot.floors - 1) drawStrip(site, wall, a, b, y1 - 0.29, y1);
  drawGlassFloor(site, zone, f, Math.max(2, Math.round((b - a) / 2.3)));
  if (f === 0) {
    use(pen, paint('paving', [1, 0.97, 0.9], 0.4), 0.6);
    pen.moulding(GROUND_STRIP, a, b, y0 + 0.03, { caps: false });
    return;
  }
  use(pen, d.shell, 0.95, d.seed);
  if (lod > 0) {
    pen.moulding(LEDGE_FLAT, a, b, y0, { caps: false });
    return;
  }
  pen.moulding(LEDGE, a - 0.05, b + 0.05, y0);
  use(pen, paint('planter'), 0.9);
  pen.moulding(LEDGE_PLANTS, a, b, y0, { caps: false });
}

/** Side and back windows sit in the same wall strips as the front. */
function withSides(site: Site, floor: number, front: Openings): PlacedHole[] {
  const more = sideOpenings(site, floor);
  return [...front.holes, ...more.holes].toSorted((a, b) => a.s - b.s);
}

/** Ground floor bay: the front door, a workshop or a wide window. */
function drawEntry(
  site: Site,
  s: number,
  bay: number,
  door: boolean,
  openings: Openings,
  extra: (() => void)[],
  style: WindowStyle,
): void {
  const { pen, d, lod } = site;
  const { y } = d.lot;
  const wide = Math.min(bay - 0.45, 3.4);
  if (door) {
    const width = Math.min(1.7, wide);
    const hole = cut(lod, width, 2.8, 'round', -1);
    openings.holes.push({ hole, s, y: y + 0.05 });
    openings.styles.push({ ...style, frame: d.frame, glazing: 'plain', heavy: true, lit: true });
    extra.push(() => {
      drawDoor(pen, s, y + 0.05, width / 2 - style.flare - 0.1, d.accent, lod);
      use(pen, paint('limestone', [1, 0.97, 0.9], 0.6), 0.85, d.seed);
      pen.block(
        s - width / 2 - 0.25,
        s + width / 2 + 0.25,
        y - 0.5,
        y + 0.05,
        0,
        0.33,
        FRONT | TOP | LEFT | RIGHT,
        0.03,
      );
      if (lod < 2) {
        drawCanopy(
          pen,
          s,
          y + 3.02,
          Math.min(width / 2 + 0.45, bay / 2 - 0.03),
          1.05,
          d.metal,
          paint('solar'),
          lod,
        );
      }
      if (lod === 0) {
        drawLamp(pen, s + (width / 2 + 0.24) * (d.trellis > 0 ? -1 : 1), y + 1.95);
      }
    });
    return;
  }
  const shop = d.lot.district !== 'wetlands' && d.lot.district !== 'terraces';
  const base = shop ? 0.35 : 0.6;
  const height = shop ? 2.55 : 2.2;
  openings.holes.push({ hole: cut(lod, wide, height, d.groundOpening, -1), s, y: y + base });
  openings.styles.push({
    ...style,
    glazing: wide > 2.2 ? 'grid' : style.glazing,
    heavy: shop,
  });
  if (d.awnings && shop) {
    const colors = d.awnings;
    extra.push(() =>
      drawAwning(pen, s - wide / 2 - 0.1, s + wide / 2 + 0.1, y + 3.0, 1.05, colors, lod),
    );
  } else if (lod === 0 && wobble(d.seed, s) < 0.6) {
    extra.push(() => {
      use(pen, d.accent, 0.8, d.seed);
      pen.block(
        s - wide * 0.42,
        s + wide * 0.42,
        y,
        y + 0.36,
        0,
        0.32,
        FRONT | TOP | LEFT | RIGHT,
        0.03,
      );
      use(pen, paint('planter'), 0.9);
      pen.grid(2, 5, (i, j): Spot => {
        const b = Math.sin((Math.PI * i) / 2);
        return [
          s + wide * (0.8 * (j / 5) - 0.4),
          y + 0.35 + b * (0.14 + 0.07 * Math.sin(j * 2.1 + s)),
          0.29 - 0.14 * i,
        ];
      });
    });
  }
}

/** Door leaf in timber with a tall oval light and a long handle. */
function drawDoor(pen: Pen, s: number, y: number, half: number, wood: Paint, lod: number): void {
  if (lod > 1) return;
  const o = lod === 0 ? -0.24 : 0.04;
  use(pen, paint('timber', wood.name === 'timber' ? wood.color : [1.1, 0.9, 0.7], 0.25), 0.75, 0.3);
  pen.block(
    s - half,
    s - 0.012,
    y,
    y + 2.1,
    -0.3,
    o,
    FRONT | TOP | RIGHT | LEFT,
    lod === 0 ? 0.015 : 0,
  );
  pen.block(
    s + 0.012,
    s + half,
    y,
    y + 2.1,
    -0.3,
    o,
    FRONT | TOP | RIGHT | LEFT,
    lod === 0 ? 0.015 : 0,
  );
  if (lod > 0) return;
  use(pen, paint('window'), 0.8, 0.77);
  for (const hand of [-1, 1]) {
    const hole = makeHole(half * 0.42, 1.25, 'disc', 6);
    pen.pane({ hole, s: s + hand * half * 0.52, y: y + 0.6 }, o + 0.004);
  }
  use(pen, paint('brass', [1, 1, 1], 0.2), 0.9, 0.3);
  for (const hand of [-1, 1]) {
    const line = [0, 0.33, 0.66, 1].map((t): Spot => [
      s + hand * 0.07,
      y + 0.85 + 0.6 * t,
      o + 0.02 + 0.06 * Math.sin(Math.PI * t),
    ]);
    pen.tube(line, 0.012, 4);
  }
}

function plant(
  site: Site,
  s: number,
  y: number,
  o: number,
  length: number,
  kind: PlantAnchor['kind'],
): void {
  if (!site.anchors) return;
  const { path } = site.pen;
  path.locate(s);
  const { px, pz, ax, az } = path;
  site.anchors.push({ x: px + ax * o, y, z: pz + az * o, nx: ax, nz: az, length, kind });
}

/** Tall arches over several floors between slender ribs. */
function drawRibs(site: Site, [z0, z1]: Pair): void {
  const { pen, d, lod } = site;
  const { lot } = d;
  const bay = (z1 - z0) / d.bays;
  const holes: PlacedHole[] = [];
  const full = d.top - lot.y;
  for (let b = 0; b < d.bays; b++) {
    const s = z0 + bay * (b + 0.5);
    const swing = 0.5 + 0.5 * Math.sin(b * d.waves[3] + d.waves[2]);
    const height = full - 0.75 - (lot.floors > 2 ? swing * 1.5 : swing * 0.5);
    holes.push({
      hole: makeHole(bay - 0.34, height, 'parabola', lod === 0 ? 18 : 8),
      s,
      y: lot.y + 0.05,
    });
  }
  if (lod === 0) {
    // The front is one tall strip. The other sides keep their floors.
    drawStrip(site, d.wall, z0 - 0.02, z1 + 0.02, lot.y, d.top, holes);
    for (let f = 0; f < lot.floors; f++) {
      const y0 = lot.y + f * FLOOR;
      const y1 = f === lot.floors - 1 ? d.top : y0 + FLOOR;
      if (z0 > 0.02) drawStrip(site, d.wall, 0, z0 - 0.02, y0, y1);
      drawWalls(site, z1 + 0.02, f, y0, y1, sideOpenings(site, f).holes);
    }
  } else if (lod === 1) {
    for (let f = 0; f < lot.floors; f++) {
      const y0 = lot.y + f * FLOOR;
      drawWalls(site, 0, f, y0, f === lot.floors - 1 ? d.top : y0 + FLOOR, []);
    }
  } else {
    drawSkin(site);
    drawFarGallery(site);
  }
  const depth = 0.42;
  const recess = profile(
    [
      [-0.2, -depth],
      [-0.13, -0.2],
      [-0.03, -0.03],
      [0.05, 0.05],
      [0.17, 0.1],
    ],
    1.4,
  );
  holes.forEach((placed, b) => {
    const { hole, s, y } = placed;
    const r = hole.width / 2 - 0.2;
    if (lod > 0) {
      for (let f = 0; f < lot.floors; f++) {
        const from = f * FLOOR + (f ? 0.3 : 0.1);
        const k = f === lot.floors - 1 ? 0.62 : 0.9;
        const to = Math.min(hole.height - 0.4, (f + 1) * FLOOR - 0.35);
        if (to < from + 0.4) continue;
        use(pen, paint('window'), 0.8, paneSeed(f, wobble(d.seed + f, b)));
        paneWall(pen, s - r * k, s + r * k, y + from, y + to, 0.03);
      }
      if (lod === 1) {
        use(pen, d.shell, 0.9, d.seed);
        pen.ribbon(
          hole.outline,
          s,
          y,
          profile([
            [-0.1, 0.05],
            [0.12, 0.05],
          ]),
        );
      }
      return;
    }
    use(pen, d.shell, 0.95, d.seed);
    pen.ribbon(hole.outline, s, y, recess, 0, undefined, undefined, 0.5);
    if (d.glow && b % 2 === d.door % 2) {
      use(pen, LIGHT, 1, 0.5);
      pen.ribbon(
        hole.outline,
        s,
        y,
        profile([
          [-0.17, -0.3],
          [-0.14, -0.27],
        ]),
      );
    }
    for (let f = 0; f < lot.floors; f++) {
      const low = f * FLOOR;
      const arch = widthAt(hole, low + 0.3) - 0.2;
      if (arch < 0.25) break;
      const from = low + (f ? 0.42 : 0);
      const to = Math.min(hole.height, low + FLOOR - 0.12);
      use(pen, paint('window'), 0.72, paneSeed(f, wobble(d.seed + f, b)));
      // The shell hides the corners of the pane.
      paneWall(pen, s - r - 0.02, s + r + 0.02, y + from, y + to, -depth + 0.02);
      if (f > 0) {
        // Floor edge with a slim planter between the ribs.
        use(pen, d.accent, 0.8, d.seed);
        pen.block(
          s - r,
          s + r,
          y + low - 0.12,
          y + low + 0.42,
          -depth,
          -depth + 0.16,
          FRONT | TOP | BOTTOM,
          0.03,
        );
      }
      use(pen, d.frame, 0.75, d.seed);
      const mullions = hole.width > 2.2 ? [-0.34, 0.34] : [0];
      for (const t of mullions) {
        const x = t * r;
        const high = Math.min(low + FLOOR - 0.1, topAt(hole, x * 1.1));
        if (high > from + 0.2) {
          pen.block(
            s + x - 0.025,
            s + x + 0.025,
            y + from,
            y + high,
            -depth,
            -depth + 0.09,
            FRONT | LEFT | RIGHT,
          );
        }
      }
      if (f === 0) {
        if (b === d.door) {
          pen.block(s - r, s + r, y + 2.2, y + 2.27, -depth, -depth + 0.1, FRONT | TOP | BOTTOM);
          drawDoor(pen, s, y, Math.min(0.72, r), d.accent, lod);
          drawCanopy(pen, s, y + 2.95, hole.width / 2 + 0.05, 1.1, d.metal, paint('solar'), lod);
          use(pen, paint('limestone', [1, 0.97, 0.9], 0.6), 0.85, d.seed);
          pen.block(
            s - r - 0.3,
            s + r + 0.3,
            y - 0.5,
            y,
            0,
            0.33,
            FRONT | TOP | LEFT | RIGHT,
            0.03,
          );
        } else {
          use(pen, d.accent, 0.75, d.seed);
          pen.block(s - r, s + r, y, y + 0.5, -depth, -depth + 0.18, FRONT | TOP, 0.03);
        }
        use(pen, d.ground, 0.6, d.seed);
        pen.quad(
          [s - r - 0.2, y, 0],
          [s + r + 0.2, y, 0],
          [s + r + 0.2, y, -depth],
          [s - r - 0.2, y, -depth],
        );
      }
    }
    if (d.awnings && b !== d.door) {
      drawAwning(
        pen,
        s - hole.width / 2 + 0.1,
        s + hole.width / 2 - 0.1,
        y + 2.95,
        1,
        d.awnings,
        lod,
      );
    } else if (b !== d.door && lot.floors > 1 && wobble(d.seed, b + 50) < 0.42) {
      const f = 1 + Math.floor(wobble(d.seed, b + 9) * Math.max(1, lot.floors - 2));
      const half = Math.max(0.7, widthAt(hole, f * FLOOR) - 0.05);
      drawBalcony(
        pen,
        s - half,
        s + half,
        lot.y + f * FLOOR + 0.02,
        0.95,
        { shell: d.shell, soffit: d.soffit, floor: d.deck, metal: d.metal, railing: d.railing },
        lod,
        wobble(d.seed, b),
        f > 2,
      );
      plant(site, s, lot.y + f * FLOOR + 0.3, 0.85, half * 1.3, 'trail');
    }
  });
}

/** Half the width of an opening at one height. */
function widthAt(hole: Hole, y: number): number {
  let best = 0;
  hole.top.forEach((top, i) => {
    if (top >= y) best = Math.max(best, Math.abs(hole.xs[i]!));
  });
  return best;
}

function topAt(hole: Hole, x: number): number {
  for (let i = 0; i < hole.xs.length - 1; i++) {
    if (x > hole.xs[i + 1]!) continue;
    const t = (x - hole.xs[i]!) / (hole.xs[i + 1]! - hole.xs[i]! || 1);
    return lerp(hole.top[i]!, hole.top[i + 1]!, Math.min(1, Math.max(0, t)));
  }
  return hole.top.at(-1)!;
}

/** Glass front of one floor, set back behind the edge of the building. */
function drawGlassFloor(site: Site, [z0, z1]: Pair, f: number, bays: number): void {
  const { pen, d, lod } = site;
  const y0 = d.lot.y + f * FLOOR + 0.03;
  const last = f === d.lot.floors - 1;
  const y1 = last ? d.top - 0.28 : d.lot.y + (f + 1) * FLOOR - 0.28;
  const o = lod < 2 ? -RECESS : 0;
  if (lod >= 2) {
    use(pen, paint('window'), 0.8, paneSeed(f, wobble(d.seed, f)));
    paneWall(pen, z0, z1, y0 + 0.3, y1, 0.03);
    return;
  }
  const bay = (z1 - z0) / bays;
  for (let b = 0; b < bays; b++) {
    const a = z0 + bay * b;
    const e = a + bay;
    const solid = wobble(d.seed, b * 3 + f * 17) < (f === 0 ? 0.14 : 0.24) && b > 0 && b < bays - 1;
    const isDoor =
      f === 0 && b === Math.min(bays - 2, Math.max(1, Math.round((d.door / d.bays) * bays)));
    if (solid && !isDoor) {
      use(pen, d.accent, 0.72, d.seed);
      pen.wall(a, e, y0, y1, o + 0.06);
    } else {
      use(pen, paint('window'), 0.72, paneSeed(f, wobble(d.seed + f, b)));
      paneWall(pen, a, e, y0 + (f === 0 && !isDoor ? 0.1 : 0.05), y1, o);
      if (lod === 0) {
        use(pen, d.frame, 0.7, d.seed);
        pen.moulding(SILL_BAR, a, e, y0, { o, caps: false });
        if (isDoor) {
          const s = (a + e) / 2;
          pen.on(pen.path, () => {
            drawDoorAt(site, s, y0, Math.min(0.75, bay / 2 - 0.05), o + 0.09);
          });
        }
      }
    }
    if (lod === 0 && b > 0) {
      use(pen, d.frame, 0.75, d.seed);
      pen.block(a - 0.03, a + 0.03, y0, y1, o, o + 0.14, FRONT | LEFT | RIGHT);
    }
  }
  if (last || d.kind === 'lattice') {
    use(pen, d.soffit, 0.45, d.seed);
    pen.moulding(CEILING, z0, z1, y1 + 0.01, { caps: false });
  }
  for (const [s, hand] of [
    [z0, 1],
    [z1, -1],
  ] as const) {
    use(pen, d.wall, 0.65, d.seed);
    if (hand > 0) pen.quad([s, y0, 0], [s, y0, o], [s, y1, o], [s, y1, 0]);
    else pen.quad([s, y0, o], [s, y0, 0], [s, y1, 0], [s, y1, o]);
  }
}

const CEILING = profile([
  [-RECESS - 0.01, 0],
  [0.01, 0],
]);

const SILL_BAR = profile([
  [0, 0],
  [0.07, 0],
  [0.07, 0.09],
  [0, 0.09],
]);

function drawDoorAt(site: Site, s: number, y: number, half: number, o: number): void {
  const { pen, d } = site;
  use(pen, d.accent.name === 'timber' ? d.accent : paint('timber', [1.1, 0.95, 0.8]), 0.75, 0.3);
  pen.block(s - half, s - 0.012, y, y + 2.3, o - 0.09, o, FRONT | TOP | LEFT | RIGHT, 0.015);
  pen.block(s + 0.012, s + half, y, y + 2.3, o - 0.09, o, FRONT | TOP | LEFT | RIGHT, 0.015);
  use(pen, paint('window'), 0.8, 0.77);
  for (const hand of [-1, 1]) {
    const hole = makeHole(half * 0.45, 1.5, 'disc', 6);
    pen.pane({ hole, s: s + hand * half * 0.52, y: y + 0.5 }, o + 0.004);
  }
  use(pen, paint('brass', [1, 1, 1], 0.2), 0.9, 0.3);
  for (const hand of [-1, 1]) {
    pen.tube(
      [0, 0.5, 1].map((t): Spot => [
        s + hand * 0.07,
        y + 0.85 + 0.7 * t,
        o + 0.02 + 0.06 * Math.sin(Math.PI * t),
      ]),
      0.012,
      4,
    );
  }
}

/** Section through a planted band: distance to its front edge and height. */
const BAND: readonly Pair[] = [
  [-0.36, -0.3],
  [-0.12, -0.26],
  [-0.01, -0.1],
  [0.02, 0.1],
  [-0.02, 0.24],
  [-0.09, 0.29],
  [-0.17, 0.22],
];

const BAND_HIGH: readonly Pair[] = [BAND[0]!, BAND[1]!, BAND[3]!, BAND[5]!, BAND[6]!];

/** A band that swings in and out along the facade and carries plants along its edge. */
function drawBand(
  site: Site,
  s0: number,
  s1: number,
  y: number,
  reach: (s: number) => number,
  shell: Paint,
  isRoof: boolean,
  step = [0.55, 1.9, 5],
): void {
  const { pen, d, lod } = site;
  const length = s1 - s0;
  const high = y - d.lot.y > 6;
  const columns = Math.max(2, Math.ceil(length / (step[lod]! * (high ? 1.3 : 1))));
  const at = (j: number): number => s0 + (length * j) / columns;
  const outer = Array.from({ length: columns + 1 }, (_, j) => reach(at(j)));
  const section =
    lod === 0
      ? high
        ? BAND_HIGH
        : BAND
      : lod === 1
        ? [BAND[0]!, BAND[2]!, BAND[4]!]
        : [BAND[1]!, BAND[4]!];
  use(pen, shell, 1, d.seed);
  pen.grid(
    section.length - 1,
    columns,
    (i, j): Spot => [at(j), y + section[i]![1], outer[j]! + section[i]![0]],
    (i) => (i === 0 ? 0.55 : i === 1 && lod === 0 ? 0.75 : 1),
  );
  if (lod >= 2) {
    use(pen, paint('planter'), 0.9);
    pen.grid(1, columns, (i, j): Spot => [
      at(j),
      y + 0.22,
      i === 0 ? outer[j]! - 0.02 : Math.min(-0.1, outer[j]! - 0.3),
    ]);
    return;
  }
  const back = -RECESS - 0.02;
  // Beside the glass the wall hides everything behind the shell.
  const [z0, z1] = frontZone(site);
  let first = 0;
  let final = columns;
  while (first < final - 1 && at(first + 1) < z0) first++;
  while (final > first + 1 && at(final - 1) > z1) final--;
  const count = final - first;
  use(pen, d.soffit, 0.42, d.seed);
  pen.grid(1, count, (i, k): Spot => {
    const j = first + k;
    return [at(j), y - 0.295, i === 0 ? back : outer[j]! - 0.34];
  });
  const inner = (j: number): number =>
    Math.max(back, outer[j]! - 0.62 - 0.1 * Math.sin(at(j) * 1.7 + d.seed * 9));
  use(pen, paint('planter'), 0.92);
  pen.grid(lod === 0 ? 2 : 1, count, (i, k): Spot => {
    const j = first + k;
    const front = outer[j]! - 0.15;
    const t = lod === 0 ? i / 2 : i;
    const mound =
      lod === 0 && i === 1
        ? 0.1 + 0.1 * (isRoof ? 0.4 : 1) * (1 + Math.sin(j * 2.3 + d.seed * 20))
        : 0;
    return [at(j), y + (isRoof ? 0.14 : 0.2) + mound, lerp(front, inner(j), t)];
  });
  if (lod === 1) return;
  if (!isRoof) {
    use(pen, d.deck, 0.62, d.seed);
    pen.grid(1, count, (i, k): Spot => {
      const j = first + k;
      return [at(j), y + 0.03, i === 0 ? inner(j) : back];
    });
    use(pen, d.soffit, 0.6, d.seed);
    pen.grid(1, count, (i, k): Spot => {
      const j = final - k;
      return [at(j), y + 0.03 + 0.2 * i, inner(j)];
    });
  }
  if (d.glow) {
    use(pen, LIGHT, 1, 0.5);
    pen.grid(1, columns, (i, j): Spot => [
      at(j),
      y - 0.215 + 0.028 * i,
      outer[j]! - 0.085 + 0.018 * i,
    ]);
  }
  // A rail where the band is deep enough to stand on.
  if (isRoof) return;
  let run: Spot[] = [];
  const flush = (): void => {
    if (run.length > 2) {
      use(pen, paint('brass', [1, 1, 1], 0.25), 0.95);
      pen.tube(run, 0.022, 3);
      use(pen, d.metal, 0.85);
      run.forEach(([s, , o], i) => {
        if (i % 2 === 0) drawPost(pen, s, y + 0.2, y + 1, o, 0.013);
      });
    }
    run = [];
  };
  for (let j = 0; j <= columns; j++) {
    const o = outer[j]!;
    if (o > 0.4) run.push([at(j), y + 1, o - 0.2]);
    else flush();
    if (j % 4 === 2) plant(site, at(j), y + 0.26, o - 0.1, (length / columns) * 4, 'trail');
  }
  flush();
}

function reachOf(site: Site, [z0, z1]: Pair, f: number): (s: number) => number {
  const { d, marks } = site;
  const [amplitude, frequency, phase, shift] = d.waves;
  const steady = d.kind === 'lattice';
  // Around the corner the neighbour is close.
  const side = d.trellis > 0 ? z1 : marks.front1 + d.corners[1] * 0.6;
  const left = d.trellis < 0 ? z0 : marks.front0 - d.corners[0] * 0.6;
  return (s) => {
    const swing = 0.5 + 0.5 * Math.sin(s * frequency + phase + f * shift);
    const wide = steady ? 0.42 : 0.24 + amplitude * smoothstep(0.05, 0.95, swing);
    const edge =
      smoothstep(left - 0.1, left + 1.5, s) * (1 - smoothstep(side - 1.5, side + 0.1, s));
    return lerp(0.08, Math.min(1.06, wide), edge);
  };
}

/** Floors of glass behind swinging planted bands. */
function drawWaves(site: Site, zone: Pair): void {
  const { pen, d, lod, path } = site;
  const { lot } = d;
  const [z0, z1] = zone;
  const bays = Math.max(3, Math.round((z1 - z0) / 1.75));
  for (let f = 0; f < lot.floors; f++) {
    const y0 = lot.y + f * FLOOR;
    const y1 = f === lot.floors - 1 ? d.top : y0 + FLOOR;
    drawGlassFloor(site, zone, f, bays);
    drawPlainWalls(site, zone, f, y0, y1);
    if (f > 0) drawBand(site, 0, sideEnd(site, zone), y0, reachOf(site, zone, f), d.shell, false);
  }
  if (lod < 2) {
    use(pen, paint('paving', [1, 0.97, 0.9], 0.4), 0.6);
    pen.moulding(GROUND_STRIP, z0, z1, lot.y + 0.03, { caps: false });
    const gap = (z1 - z0) / Math.max(2, Math.round((z1 - z0) / 3.6));
    for (let s = z0 + gap / 2; s < Math.min(z1, path.length); s += gap) {
      drawTree(pen, s, -0.12, lot.y, () => lot.y + FLOOR - 0.28, [1.05, 0.22], d.shell, lod);
    }
  }
}

const GROUND_STRIP = profile([
  [0.02, 0],
  [-RECESS - 0.02, 0],
]);

/** The band thins out along the side of the building. */
const sideEnd = ({ marks, path, d }: Site, zone: Pair): number =>
  d.trellis > 0
    ? Math.min(path.length, marks.right0 + 0.3)
    : Math.max(zone[1] + 0.05, marks.right0 + 0.3);

/** Walls beside a recessed glass front. */
function drawPlainWalls(site: Site, [z0, z1]: Pair, f: number, y0: number, y1: number): void {
  const { d, lod } = site;
  const wall = f === 0 ? d.ground : d.wall;
  if (lod >= 2) {
    if (f === 0) {
      drawSkin(site);
      drawFarGallery(site);
    }
    return;
  }
  if (z0 > 0.02) drawStrip(site, wall, 0, z0, y0, y1);
  // Edge of the floor behind the band.
  drawStrip(site, wall, z0, z1, y1 - 0.29, y1);
  drawWalls(site, z1, f, y0, y1, lod === 0 ? sideOpenings(site, f).holes : []);
}

/** The gallery at the back as plain strips. */
function drawFarGallery(site: Site): void {
  const { pen, d } = site;
  for (let f = 0; f < d.lot.floors; f++) {
    const zone = galleryZone(site, f);
    if (!zone) continue;
    const y = d.lot.y + f * FLOOR;
    use(pen, paint('window'), 0.8, wobble(d.seed + f, 3));
    paneWall(
      pen,
      zone[0],
      zone[1],
      y + 0.35,
      f === d.lot.floors - 1 ? d.top - 0.3 : y + FLOOR - 0.3,
      0.03,
    );
  }
}

/** Crossing timber arches in front of glass floors. */
function drawLattice(site: Site, zone: Pair): void {
  const { pen, d, lod } = site;
  const { lot } = d;
  const [z0, z1] = zone;
  const bays = Math.max(3, Math.round((z1 - z0) / 1.8));
  for (let f = 0; f < lot.floors; f++) {
    const y0 = lot.y + f * FLOOR;
    const y1 = f === lot.floors - 1 ? d.top : y0 + FLOOR;
    drawGlassFloor(site, zone, f, bays);
    drawPlainWalls(site, zone, f, y0, y1);
    if (f > 0 && lod < 2) {
      drawBand(site, z0, z1, y0, () => -0.02, d.shell, false, [1.1, 2.8, 6]);
    }
  }
  if (lod < 2) {
    use(pen, paint('paving', [1, 0.97, 0.9], 0.4), 0.6);
    pen.moulding(GROUND_STRIP, z0, z1, lot.y + 0.03, { caps: false });
  }
  const height = d.top - lot.y - 0.25;
  const count = Math.max(2, Math.round((z1 - z0) / 2.9));
  const pitch = (z1 - z0) / count;
  const beam = profile([
    [-0.09, 0],
    [-0.09, 0.2],
    [-0.06, 0.23],
    [0.06, 0.23],
    [0.09, 0.2],
    [0.09, 0],
  ]);
  const slim = profile([
    [-0.1, 0.2],
    [0.1, 0.2],
  ]);
  const steps = lod === 0 ? 12 : lod === 1 ? 6 : 3;
  const wood = d.shell.name === 'timber' ? paint('beam', d.shell.color, 0.3) : paint('beam');
  use(pen, wood, 0.95, d.seed);
  // Each arch spans two fields, so that neighbours cross in the middle.
  for (let i = -1; i < count; i++) {
    const from = z0 + pitch * i;
    const points: Pair[] = [];
    for (let j = 0; j <= steps * 2; j++) {
      const t = j / (steps * 2);
      const s = from + pitch * 2 * t;
      if (s < z0 + 0.05 || s > z1 - 0.05) continue;
      points.push([s, height * (1 - Math.abs(2 * t - 1) ** 2.1)]);
    }
    if (points.length > 1) pen.ribbon(outline(points), 0, lot.y, lod === 0 ? beam : slim);
  }
  for (const s of [z0 + 0.07, z1 - 0.07]) {
    pen.block(
      s - 0.1,
      s + 0.1,
      lot.y,
      d.top - 0.25,
      -0.05,
      0.22,
      FRONT | LEFT | RIGHT,
      lod === 0 ? 0.03 : 0,
    );
  }
}

/** Positions of the windows at the sides and the back. */
function sideOpenings(site: Site, f: number): Openings {
  const { d, marks, path, lod, ground } = site;
  const { lot } = d;
  const result: Openings = { holes: [], styles: [] };
  const style: WindowStyle = {
    reveal: d.wall,
    frame: d.frame,
    glazing: d.gallery ? 'split' : 'tee',
    depth: 0.2,
    flare: 0.05,
    lip: false,
    coarse: true,
  };
  const modern = d.gallery;
  const add = (from: number, to: number, gap: number, width: number, panel = -1): void => {
    const count = Math.max(1, Math.round((to - from) / gap));
    for (let i = 0; i < count; i++) {
      if (i === panel) continue;
      const s = from + ((to - from) * (i + 0.5)) / count;
      if (site.murals.some((mural) => s > mural.from && s < mural.to)) continue;
      const y = lot.y + f * FLOOR + (modern ? 0.95 : 0.75);
      path.locate(s);
      if (ground(path.px + path.ax, path.pz + path.az) > y - 0.15) continue;
      const kind = modern ? 'cell' : d.opening === 'disc' ? 'round' : d.opening;
      const hole = cut(lod, modern ? width * 1.7 : width, modern ? 1.55 : 2.05, kind, f + 1);
      result.holes.push({ hole, s, y });
      result.styles.push({ ...style, plain: true });
    }
  };
  const [right, left] = sideWalls(site);
  const both = !d.attached || f > 0;
  if (both && right) add(right.from, right.to, right.gap, 1.2, right.panel);
  if (!galleryZone(site, f)) add(marks.back0 + 0.2, marks.back1 - 0.2, 3.1, 1.45);
  if (both && left) add(left.from, left.to, left.gap, 1.2, left.panel);
  return result;
}

const PANEL_RIM = profile(
  [
    [-0.02, 0],
    [0.01, 0.05],
    [0.07, 0.06],
    [0.12, 0],
  ],
  1.4,
);

interface SideWall {
  from: number;
  to: number;
  /** Distance between two windows. */
  gap: number;
  /** Column that carries plants or solar glass instead of windows, or -1. */
  panel: number;
  /** Stretch without windows for a large painting. */
  mural: Pair | undefined;
}

/** Share of the side walls that carry a mural. */
const MURALS: Record<Lot['district'], number> = {
  centre: 0.42,
  canals: 0.42,
  terraces: 0.32,
  market: 0.55,
  energy: 0.4,
  wetlands: 0.3,
};

/** Whether the right and the left wall of a house carry a painting that plants should not cover. */
export function paintedWalls(lot: Lot): { right: boolean; left: boolean } {
  if (lot.floors === 0 || lot.roof === 'tower') return { right: false, left: false };
  const d = designBuilding(lot);
  const [right, left] = sideWalls({ d, marks: trace(d, 0).marks });
  return { right: right?.mural !== undefined, left: left?.mural !== undefined };
}

/** Packs the size and the motif of a painting into one number for the shader. */
function planMurals(site: Site): Mural[] {
  const { d } = site;
  return sideWalls(site).flatMap((side, i): Mural[] => {
    if (!side?.mural) return [];
    const [from, to] = side.mural;
    const motif = Math.floor(wobble(d.seed, 141 + i) * 4);
    const colours = Math.floor(wobble(d.seed, 151 + i) * 4);
    const half = Math.min(63, Math.round(((to - from) / 2) * 4));
    const height = Math.min(127, Math.round((d.top - d.lot.y) * 4));
    return [{ from, to, code: MURAL + motif + colours * 4 + half * 16 + height * 1024 + 0.5 }];
  });
}

/** The free parts of the right and left wall. */
function sideWalls({ d, marks }: Pick<Site, 'd' | 'marks'>): (SideWall | undefined)[] {
  const wide = d.kind === 'waves' || d.kind === 'lattice';
  const start = marks.right0 + (wide && d.trellis <= 0 && d.corners[1] > 0.6 ? 2.6 : 0.4);
  const gap = d.attached ? 4.4 : 3.4;
  return [
    [start, marks.right1],
    [marks.left0 + 0.2, marks.left1 - 0.2],
  ].map((range, i): SideWall | undefined => {
    const [from, to] = range as [number, number];
    if (to - from < 2) return undefined;
    const count = Math.max(1, Math.round((to - from) / gap));
    if (d.lot.floors > 1 && to - from > 5 && wobble(d.seed, 131 + i) < MURALS[d.lot.district]) {
      // The column that is farthest from the street keeps its windows.
      const rest = count > 2 ? (to - from) / count : 0;
      return { from, to, gap, panel: -1, mural: i === 0 ? [from, to - rest] : [from + rest, to] };
    }
    const usable = count > 1 && d.lot.floors > (d.attached ? 2 : 1);
    const panel = usable ? Math.floor(wobble(d.seed, 71 + i) * count) : -1;
    return { from, to, gap, panel, mural: undefined };
  });
}

/** Middle and half width of the panel. */
function panelSpan({ from, to, gap, panel }: SideWall): Pair {
  const count = Math.max(1, Math.round((to - from) / gap));
  const bay = (to - from) / count;
  return [from + bay * (panel + 0.5), Math.min(1.15, bay * 0.36)];
}

/** A tall field of plants or solar glass on a side wall. */
function drawPanel(site: Site, side: SideWall, salt: number): void {
  const { pen, d, lod, path, ground } = site;
  const [s, half] = panelSpan(side);
  path.locate(s);
  const base = d.lot.y + (d.attached ? FLOOR - 0.35 : 0);
  const low = Math.max(base, ground(path.px + path.ax, path.pz + path.az)) + 0.7;
  const height = d.top - 0.85 - low;
  if (height < 3) return;
  const green = wobble(d.seed, 80 + salt) < 0.68;
  const cover = green ? paint('planter', [1, 1, 1], 0.5) : paint('solar', [1, 1, 1], 0.2);
  if (lod > 0) {
    use(pen, cover, 0.9, 0.5);
    paneWall(pen, s - half * 0.96, s + half * 0.96, low + 0.15, low + height - 0.15, 0.06);
    return;
  }
  const hole = makeHole(half * 2, height, 'cell', 10);
  const placed = { hole, s, y: low };
  use(pen, cover, 0.85, 0.5);
  pen.pane(placed, 0.03);
  use(pen, d.shell, 0.98, d.seed);
  pen.ribbon(hole.outline, s, low, PANEL_RIM);
  if (green) {
    use(pen, cover, 0.95, 0.5);
    const rows = Math.max(5, Math.round(height / 0.75));
    pen.grid(rows, 5, (i, j): Spot => {
      const v = i / rows;
      const u = j / 5;
      const rim = Math.min(1, 3 * Math.sin(Math.PI * v)) * Math.sin(Math.PI * u) ** 0.6;
      const puff = 0.15 + 0.07 * Math.sin(i * 2.3 + j * 1.9 + d.seed * 40);
      const bend = 0.05 * Math.sin(i * 1.7 + salt);
      return [
        s +
          (2 * u - 1) * (half - 0.12) * (0.8 + 0.2 * Math.min(1, 4 * Math.sin(Math.PI * v))) +
          bend * rim,
        low + 0.12 + (height - 0.24) * v,
        0.02 + puff * rim,
      ];
    });
    return;
  }
  use(pen, d.shell, 0.95, d.seed);
  const bars = Math.round(height / 1.7);
  for (let i = 1; i < bars; i++) {
    const y = low + (height * i) / bars;
    pen.block(
      s - half + 0.03,
      s + half - 0.03,
      y - 0.03,
      y + 0.03,
      0.03,
      0.08,
      FRONT | TOP | BOTTOM,
    );
  }
}

function drawSides(site: Site, [z0, z1]: Pair): void {
  const { pen, d, lod, path } = site;
  for (let f = 0; f < d.lot.floors; f++) drawOpenings(site, sideOpenings(site, f), f + 40);
  const panels = sideWalls(site).filter((side) => side && side.panel >= 0) as SideWall[];
  panels.forEach((side, i) => {
    drawPanel(site, side, i);
  });
  if (lod > 0 || d.kind === 'cells') return;
  use(pen, d.shell, 0.95, d.seed);
  const from = d.kind === 'waves' ? sideEnd(site, [z0, z1]) - 0.1 : z1 + 0.02;
  for (let f = 1; f < d.lot.floors; f++) {
    const y = d.lot.y + f * FLOOR - 0.05;
    // The lines between the floors stop at the panels and murals.
    let start = from;
    const stops = (d.attached && f === 1 ? [] : panels)
      .map((side): Pair => {
        const [s, half] = panelSpan(side);
        return [s - half - 0.08, s + half + 0.08];
      })
      .concat(site.murals.map((mural): Pair => [mural.from, mural.to]))
      .toSorted((a, b) => a[0] - b[0]);
    for (const [a, b] of stops) {
      if (a > start) pen.moulding(SHAPES.thin, start, a, y, { scale: 1.2, caps: false });
      start = Math.max(start, b);
    }
    pen.moulding(SHAPES.thin, start, path.length, y, { scale: 1.2, caps: false });
  }
}

/** The strip beside the front that carries the climbing plants. */
function drawTrellisWall(site: Site, [z0, z1]: Pair): void {
  const { pen, d, lod, marks } = site;
  if (lod > 0) return;
  const middle = d.trellis < 0 ? (marks.front0 + z0) / 2 - 0.04 : (marks.front1 + z1) / 2 + 0.04;
  const height = d.top - d.lot.y - 1.5;
  const hole = makeHole(1.16, height, 'cell', 10);
  const placed = { hole, s: middle, y: d.lot.y + 0.55 };
  use(pen, d.accent, 0.85, d.seed);
  pen.pane(placed, 0.012);
  use(pen, d.shell, 0.98, d.seed);
  pen.ribbon(hole.outline, middle, placed.y, PANEL_RIM);
}

const LIP_FLAT = squeeze(SHAPES.plainLip, 0.1);
const EDGE_FLAT = squeeze(SHAPES.edge, 0.1);

/** The upper end of the walls. */
function drawEdge(site: Site, zone: Pair): void {
  const { pen, d, lod, path } = site;
  const [z0, z1] = zone;
  const end = path.length;
  if (d.lot.roof !== 'terrace') {
    use(pen, d.shell, 0.98, d.seed);
    if (lod === 0) pen.moulding(SHAPES.eaves, 0, end, d.top, { caps: false });
    else pen.wall(0, end, d.top - 0.25, d.top + 0.1, 0.2);
    return;
  }
  if (lod >= 2) {
    if (d.kind === 'waves') {
      drawBand(site, z0, z1, d.top, reachOf(site, zone, d.lot.floors), d.shell, true);
    }
    use(pen, d.shell, 0.98, d.seed);
    pen.wall(0, end, d.top - 0.25, d.top + 0.27, 0.05);
    return;
  }
  if (d.kind === 'waves') {
    const stop = sideEnd(site, zone);
    drawBand(site, 0, stop, d.top, reachOf(site, zone, d.lot.floors), d.shell, true);
    use(pen, d.shell, 0.98, d.seed);
    pen.moulding(LIP_FLAT, stop - 0.05, end, d.top, { caps: false });
    return;
  }
  const soft = d.kind !== 'lattice' && d.shell.name !== 'timber';
  const front = soft ? SHAPES.lip : SHAPES.edge;
  const flat = soft ? LIP_FLAT : EDGE_FLAT;
  use(pen, d.shell, 0.98, d.seed);
  const draw = (shape: Profile, a: number, b: number): void => {
    if (lod === 0) pen.moulding(shape, a, b, d.top);
    else pen.moulding(LIP_COARSE, a, b, d.top, { caps: false, o: shape === flat ? -0.1 : 0.05 });
  };
  // Only the strip with the trellis needs a flat edge.
  const { front1, left1 } = site.marks;
  if (d.trellis < 0) {
    draw(flat, 0, z0 - 0.05);
    draw(front, z0 - 0.05, left1);
    draw(flat, left1, end);
  } else {
    draw(front, 0, z1 + 0.05);
    draw(flat, z1 + 0.05, front1 + 0.05);
    draw(front, front1 + 0.05, end);
  }
  if (lod > 0) return;
  if (d.glow) {
    use(pen, LIGHT, 1, 0.5);
    pen.wall(z0, z1, d.top - 0.66, d.top - 0.63, 0.012);
  }
}

const PIPES: readonly Paint[] = [
  paint('copper', [1, 1, 1], 0.7),
  paint('brass', [0.9, 0.9, 0.9], 0.5),
  paint('ceramic', [0.95, 0.94, 0.9], 0.3),
];
const GLAZES: readonly (readonly [Vec3, Vec3])[] = [
  [
    [0.16, 0.5, 0.5],
    [1.1, 0.72, 0.28],
  ],
  [
    [0.95, 0.42, 0.26],
    [1.1, 0.98, 0.8],
  ],
  [
    [0.32, 0.5, 0.24],
    [1.1, 0.82, 0.4],
  ],
  [
    [0.2, 0.36, 0.56],
    [1.05, 1, 0.9],
  ],
];

/** Small things on the walls near the street, so that no long stretch of wall stays empty. */
function drawDetails(site: Site, [z0, z1]: Pair): void {
  const { pen, d, path, marks, ground } = site;
  const { lot, seed } = d;
  const { y } = lot;
  /** The hill doesn't cover this part of the wall. */
  const clear = (s: number): boolean => {
    path.locate(s);
    return ground(path.px + path.ax * 0.5, path.pz + path.az * 0.5) < y + 0.6;
  };
  const sides = sideWalls(site);
  const pipe = PIPES[Math.floor(wobble(seed, 161) * PIPES.length)]!;
  const stone = paint('limestone', [0.96, 0.92, 0.84], 0.7);

  // A soft foot of stone around the sides and the back.
  const first = sides[0]?.from ?? marks.right1;
  const zone = galleryZone(site, 0);
  use(pen, stone, 0.8, seed);
  for (const [a, b] of zone
    ? [
        [first - 0.1, zone[0]],
        [zone[1], marks.left1],
      ]
    : [[first - 0.1, marks.left1]]) {
    if (b! - a! > 0.3) pen.moulding(SHAPES.foot, a!, b!, y);
  }

  sides.forEach((side, i) => {
    if (!side) return;
    const { from, to, gap, mural } = side;
    const corner = i === 0 ? from - 0.22 : to + 0.1;
    if (clear(corner)) drawPipe(pen, corner, y, d.top - 0.5, FLOOR, pipe);
    const length = to - from;
    const columns = Math.max(1, Math.round(length / gap));
    // Free walls have windows on the ground floor and leave less room between them.
    const free = !d.attached;
    const count = free ? columns - 1 : Math.max(1, Math.round(length / 2.9));
    const room = free ? Math.min(0.6, length / columns / 2 - (d.gallery ? 1.1 : 0.68)) : 0.85;
    for (let k = 0; k < (room > 0.3 ? count : 0); k++) {
      const s = free ? from + (length * (k + 1)) / columns : from + (length * (k + 0.5)) / count;
      if (!clear(s) || (mural && s > mural[0] - 0.9 && s < mural[1] + 0.9)) continue;
      drawItem(site, s, room, Math.floor(wobble(seed, 171 + i * 13 + k) * 5), k + i * 7);
    }
  });

  drawSideShades(site);
  if (d.kind === 'waves' || d.kind === 'lattice') return;
  const bay = (z1 - z0) / d.bays;
  for (let b = 1; b < d.bays; b++) {
    const s = z0 + bay * b;
    const beside = b === d.door || b === d.door + 1;
    if (b === (d.door === 0 ? 1 : d.door) && !d.awnings && d.kind === 'cells') {
      const [glaze] = GLAZES[Math.floor(wobble(seed, 181) * GLAZES.length)]!;
      if (lot.district !== 'wetlands') {
        drawSign(pen, s, y + 2.9, d.metal, paint('ceramic', glaze, 0.2));
      }
    } else if (!beside && (b + d.door) % 2 === 0) {
      drawSconce(pen, s, y + 1.95, d.metal, d.kind === 'ribs' ? 0.05 : 0);
    }
  }
}

/** One thing of about the size of a person on the wall of the ground floor. */
function drawItem(site: Site, s: number, room: number, kind: number, salt: number): void {
  const { pen, d } = site;
  const { y } = d.lot;
  const pick = wobble(d.seed, 191 + salt);
  const [glaze, second] = GLAZES[Math.floor(pick * GLAZES.length)]!;
  const wood = d.soffit;
  if (kind === 0) {
    const size = Math.min(0.78, room * 0.95);
    const [a, b] = [paint('ceramic', glaze, 0.2), paint('ceramic', second, 0.2)];
    drawRelief(pen, s, y + 1.35, size, a, b, pick);
  } else if (kind === 1) {
    const half = Math.min(0.75, room);
    drawEspalier(pen, s, y + 0.4, half, 2.1, wood);
    drawTrough(pen, s - half, s + half, y, 0.42, 0, 0.32, d.accent, pick);
    plant(site, s, y + 2.45, 0.12, half * 1.7, 'trail');
    plant(site, s, y + 0.44, 0.17, half * 1.7, 'bed');
  } else if (kind === 2) {
    const half = Math.min(0.42, room);
    drawVent(pen, s, y + 0.62, half, 0.55, paint('ceramic', [1, 0.97, 0.9], 0.3), d.metal);
    drawSconce(pen, s, y + 1.9, d.metal);
  } else if (kind === 3) {
    const half = Math.min(0.8, room);
    drawTrough(pen, s - half, s + half, y + 0.95, 0.28, 0, 0.3, wood, pick);
    plant(site, s, y + 1.2, 0.16, half * 1.7, 'bed');
    drawSconce(pen, s, y + 2.05, d.metal);
  } else {
    const hole = makeHole(room * 1.7, 1.75, 'cell', 8);
    const tiles = pick < 0.5 ? paint('terracotta', [1, 0.95, 0.9], 0.2) : paint('mosaic');
    use(pen, tiles, 0.9, pick);
    pen.pane({ hole, s, y: y + 0.72 }, 0.014);
    use(pen, paint('ceramic', [1, 0.97, 0.9], 0.2), 0.98, pick);
    pen.ribbon(hole.outline, s, y + 0.72, PANEL_RIM);
  }
}

/** Shutters, solar fins or flower boxes at the windows of the upper floors beside the street. */
function drawSideShades(site: Site): void {
  const { pen, d, marks } = site;
  const kind = Math.floor(wobble(d.seed, 201) * 3.6);
  if (kind > 2) return;
  const solar = paint('solar', [1, 1, 1], 0.1);
  const field = wobble(d.seed, 202) < 0.5 ? solar : paint('timber', [0.8, 0.72, 0.62], 0.4);
  for (let f = 1; f < Math.min(4, d.lot.floors); f++) {
    for (const { hole, s, y } of sideOpenings(site, f).holes) {
      if (s > marks.back0 && s < marks.back1) continue;
      const r = hole.width / 2;
      if (kind === 0) {
        // Shutters slide to one side of wide windows.
        const width = Math.min(0.62, r * 0.9);
        for (const hand of r > 0.9 ? [1] : [-1, 1]) {
          const a = s + hand * (r + 0.05);
          const b = a + hand * width;
          drawShutter(pen, Math.min(a, b), Math.max(a, b), y, y + hole.height, d.accent, field);
        }
      } else if (kind === 1) {
        drawLouvres(pen, s - r - 0.05, s + r + 0.05, y + hole.height + 0.14, d.metal);
      } else {
        const box = wobble(d.seed, 203) < 0.5 ? d.accent : d.shell;
        drawTrough(pen, s - r * 0.9, s + r * 0.9, y - 0.3, 0.26, 0, 0.27, box, wobble(d.seed, s));
        plant(site, s, y - 0.06, 0.14, r * 1.6, 'bed');
      }
    }
  }
}

const LIP_COARSE = profile([
  [0.05, -0.3],
  [0.2, 0.05],
  [0.1, 0.27],
  [-0.2, 0.25],
]);

/** Four walls, a roof and rows of windows for the far distance. */
function drawFar(site: Site): void {
  const { pen, d } = site;
  const { lot, hw, hd } = d;
  const sides = [
    straight(lot, [-hw, hd], [hw, hd]),
    straight(lot, [hw, hd], [hw, -hd]),
    straight(lot, [hw, -hd], [-hw, -hd]),
    straight(lot, [-hw, -hd], [-hw, hd]),
  ];
  const glassy = d.kind === 'waves' || d.kind === 'lattice' ? 0.62 : d.kind === 'ribs' ? 0.5 : 0.34;
  sides.forEach((side, i) => {
    pen.on(side, () => {
      use(pen, d.wall, 0.92, d.seed);
      pen.wall(0, side.length, lot.y - 3, d.top + 0.2);
      if (i % 2 === 1) return;
      const share = i === 0 ? glassy : d.gallery ? 0.62 : 0.3;
      for (let f = 0; f < lot.floors; f++) {
        use(pen, paint('window'), 0.8, wobble(d.seed, f + i));
        const y = lot.y + f * FLOOR + 0.9;
        paneWall(pen, side.length * 0.08, side.length * 0.92, y, y + 2.2 * (share + 0.18), 0.05);
      }
    });
  });
  drawRoof(site);
}
