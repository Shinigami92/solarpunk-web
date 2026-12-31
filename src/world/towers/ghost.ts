import { SurfaceBuilder } from '../surface.ts';
import { Draft } from './draft.ts';
import type { Volume } from './volumes.ts';

/** Takes no geometry. */
class NoSurface extends SurfaceBuilder {
  override vertex(): number {
    return 0;
  }
  override triangle(): void {}
  /** Small things never stop anybody. */
  override detail(): void {}
}

/** Where a drawing stands: its origin and its turn. */
type Place = readonly [x: number, y: number, z: number, angle: number];

/** Runs through a drawing without a result and only notes where things stand. */
class GhostDraft extends Draft {
  private readonly found: Volume[];
  private readonly place: Place;

  constructor(out: SurfaceBuilder, found: Volume[], place: Place) {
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

/** The boxes that a drawing marks as solid. So the walls for the player agree with the picture. */
export function solidsOf(place: Place, draw: (d: Draft) => void): Volume[] {
  const found: Volume[] = [];
  const out = new NoSurface();
  out.plants = [];
  draw(new GhostDraft(out, found, place));
  return found;
}
