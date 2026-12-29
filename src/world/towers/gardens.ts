import { terracePlaces } from '../../gameplay/towers.ts';
import type { Lot } from '../plan/buildings.ts';
import { Random } from '../random.ts';
import { SurfaceBuilder } from '../surface.ts';
import { describeTower, type Design } from './design.ts';
import { Draft } from './draft.ts';
import { garden } from './garden.ts';
import { heartOf, type Heart, type HeartKind } from './hearts.ts';
import { planOf } from './skins.ts';
import type { Volume } from './volumes.ts';

/** Places in the frame of the lot where visitors arrive with the lift, and where goals float. */
function landingsOf(lot: Lot): { x: number; y: number; z: number }[] {
  const [cos, sin] = [Math.cos(lot.facing), Math.sin(lot.facing)];
  return terracePlaces(lot).map(({ x, y, z }) => {
    const [dx, dz] = [x - lot.x, z - lot.z];
    return { x: dx * cos + dz * sin, y: y - lot.y, z: dz * cos - dx * sin };
  });
}

/** What stands in the middle of each garden, in the frame of the lot. */
export function heartsOf(
  lot: Lot,
  design: Design = describeTower(lot),
  landings = landingsOf(lot),
): (Heart | undefined)[] {
  // The terraces are not sorted by height, but the order never changes.
  let below: HeartKind | undefined;
  return design.terraces.map(({ y }, i) => {
    const here = landings.filter((place) => Math.abs(place.y - y) < 0.5);
    const heart = heartOf(design, i, here, below);
    if (heart) below = heart.kind;
    return heart;
  });
}

/** Draws all gardens of a tower. */
export function gardens(d: Draft, design: Design, lot: Lot): void {
  const landings = d.lod < 3 ? landingsOf(lot) : [];
  const hearts = d.lod < 3 ? heartsOf(lot, design, landings) : [];
  design.terraces.forEach((terrace, i) => {
    // Every garden has its own random numbers, so that levels of detail plant the same beds.
    const rng = new Random((lot.seed ^ (i * 7919 + 13)) >>> 0);
    const outline =
      terrace.slab === 0
        ? planOf(
            design.bodies.find((b) => Math.abs(b.y1 - terrace.y) < 0.01)!,
            terrace.y,
          )
        : terrace.outline;
    garden(
      d,
      design,
      { ...terrace, outline },
      rng,
      landings.filter(({ y }) => Math.abs(y - terrace.y) < 0.5),
      hearts[i],
    );
  });
}

/** Takes no geometry. */
class NoSurface extends SurfaceBuilder {
  override vertex(): number {
    return 0;
  }
  override triangle(): void {}
  /** Small things never stop anybody. */
  override detail(): void {}
}

/**
 * Runs through a drawing without a result and only notes where things stand. So the walls for the
 * player always agree with the picture.
 */
class GhostDraft extends Draft {
  private readonly found: Volume[];
  private readonly place: readonly [x: number, y: number, z: number, angle: number];

  constructor(
    out: SurfaceBuilder,
    found: Volume[],
    place: readonly [x: number, y: number, z: number, angle: number],
  ) {
    super(out, 0, ...place);
    this.found = found;
    this.place = place;
  }

  override at(x: number, y: number, z: number, turn: number): Draft {
    const [px, py, pz, angle] = this.place;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    return new GhostDraft(this.out, this.found, [
      px + x * c - z * s,
      py + y,
      pz + x * s + z * c,
      angle + turn,
    ]);
  }

  override barrier(
    x: number,
    z: number,
    turn: number,
    hx: number,
    hz: number,
    bottom: number,
    top: number,
    walkable: boolean,
  ): void {
    const [px, py, pz, angle] = this.place;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    this.found.push({
      x: px + x * c - z * s,
      z: pz + x * s + z * c,
      angle: angle + turn,
      depth: hx * 2,
      width: hz * 2,
      bottom: py + bottom,
      top: py + top,
      walkable,
    });
  }

  override plant(): boolean {
    return true;
  }
  override grid(): void {}
  override quad(): void {}
  override cap(): void {}
  override ledge(): void {}
  override tube(): void {}
  override sheet(): void {}
}

/** Furniture, trees and hearts of the sky gardens as walls, only for the player. */
export function gardenVolumes(lot: Lot): Volume[] {
  const found: Volume[] = [];
  const out = new NoSurface();
  out.plants = [];
  gardens(new GhostDraft(out, found, [lot.x, lot.y, lot.z, lot.facing]), describeTower(lot), lot);
  return found;
}
