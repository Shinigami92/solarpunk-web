import { LIGHT_GARDENS, type GardenId, type LightGardenSpec } from '../world/plan/layout.ts';
import { LIFT } from '../world/sites/common.ts';
import { SPACING } from '../world/sites/light.ts';
import { LIGHT_LEVELS, MAIN_LEVELS, parse } from './gardens.ts';
import { MORE_LEVELS } from './more-levels.ts';
import {
  analyse,
  LightRiddle,
  type Level,
  type Piece,
  type PieceOf,
  type Traced,
} from './light.ts';

/** Seconds in which a solved level can be admired before the garden rearranges itself. */
const REST = 4.5;
/** Nobody can stand closer to the middle of a piece. */
export const POST = 0.34;
const REACH = 2.1;
/** Seconds or turns after which the garden offers its help, and how long it shows a mirror. */
const PATIENCE = { seconds: 75, turns: 10 };
const HELP_TIME = 9;

export interface GardenSave {
  solved: number;
  turns: number[];
}

/** One light garden with the level that is being played. */
export class Garden {
  readonly spec: LightGardenSpec;
  readonly y: number;
  readonly levels: readonly (Level & { hint?: string })[];
  /** Levels that are done. */
  solved = 0;
  riddle: LightRiddle;
  traced: Traced;
  /** Seconds until the next level appears. */
  rest = 0;
  /** What the player has tried in this level. */
  private seconds = 0;
  private turned = 0;
  /** The mirror that the garden shows on request. */
  private shown: { mirror: number; left: number } | undefined;
  /** Grows with every change, so that views know when to look again. */
  version = 0;

  constructor(spec: LightGardenSpec, y: number) {
    this.spec = spec;
    this.y = y;
    this.levels = [
      ...LIGHT_LEVELS.find(({ id }) => id === spec.id)!.levels,
      ...MORE_LEVELS[spec.id].map(parse),
    ];
    this.riddle = new LightRiddle(this.levels[0]!);
    this.traced = this.riddle.trace();
  }

  get id(): GardenId {
    return this.spec.id;
  }

  /** All levels that give crystals are done. The garden shines, and harder ones follow. */
  get done(): boolean {
    return this.solved >= MAIN_LEVELS;
  }

  /** Not a single level is left. */
  get over(): boolean {
    return this.solved === this.levels.length;
  }

  get crystals(): number {
    return Math.min(this.solved, MAIN_LEVELS);
  }

  /** Levels beyond the crystals. Each one has given a seed. */
  get extra(): number {
    return this.solved - this.crystals;
  }

  /** Whether the player may ask for help. Thinking comes first. */
  get helps(): boolean {
    const { seconds, turned, over, rest } = this;
    return !over && rest <= 0 && (seconds > PATIENCE.seconds || turned >= PATIENCE.turns);
  }

  /** The mirror that is shown at the moment. */
  get hinted(): number | undefined {
    return this.shown?.mirror;
  }

  /** Shows one mirror that has to turn. Returns false while there is no help. */
  help(): boolean {
    if (!this.helps) return false;
    const [solution] = analyse(this.riddle.level).solutions;
    const mirror = this.riddle.turns.findIndex((turn, i) => turn !== solution![i]);
    if (mirror < 0) return false;
    this.shown = { mirror, left: HELP_TIME };
    // The next help needs new patience, but not as much.
    this.seconds = PATIENCE.seconds * 0.5;
    this.turned = 0;
    return true;
  }

  /** Counts the time that the player spends in the garden. */
  think(delta: number): void {
    this.seconds += delta;
    if (this.shown && (this.shown.left -= delta) <= 0) this.shown = undefined;
  }

  /** Index of the level that can be seen. */
  get level(): number {
    const shown = this.rest > 0 ? this.solved - 1 : this.solved;
    return Math.min(shown, this.levels.length - 1);
  }

  place({ x, z }: { x: number; z: number }): { x: number; z: number } {
    const middle = (this.riddle.level.size - 1) / 2;
    return { x: this.spec.x + (x - middle) * SPACING, z: this.spec.z + (z - middle) * SPACING };
  }

  open(solved: number, turns?: readonly number[]): void {
    this.solved = Math.max(0, Math.min(this.levels.length, solved));
    this.rest = this.seconds = this.turned = 0;
    this.shown = undefined;
    this.riddle = new LightRiddle(this.levels[this.level]!, turns);
    this.traced = this.riddle.trace();
    this.version++;
  }

  /** Turns a mirror. Returns true when that solves the level. */
  turn(mirror: number): boolean {
    if (this.rest > 0 || this.over) return false;
    this.shown = undefined;
    this.turned++;
    this.riddle.turn(mirror);
    this.traced = this.riddle.trace();
    this.version++;
    if (!this.traced.solved) return false;
    this.solved++;
    this.rest = REST;
    return true;
  }

  /** Places that the player can't walk through. */
  posts(): { x: number; y: number; z: number }[] {
    return this.riddle.level.pieces.map((piece) => ({ ...this.place(piece), y: this.y + LIFT }));
  }

  /** The mirror that the player means, in front of them rather than behind them. */
  mirrorAt(x: number, z: number, yaw: number): number | undefined {
    let best: number | undefined;
    let least = REACH;
    this.riddle.mirrors.forEach((mirror, i) => {
      const place = this.place(mirror);
      const dx = place.x - x;
      const dz = place.z - z;
      const distance = Math.hypot(dx, dz);
      const ahead = (-Math.sin(yaw) * dx - Math.cos(yaw) * dz) / (distance || 1);
      const cost = distance * (1.25 - 0.4 * ahead);
      if (distance > REACH || cost >= least) return;
      least = cost;
      best = i;
    });
    return best;
  }

  save(): GardenSave {
    return { solved: this.solved, turns: this.rest > 0 ? [] : [...this.riddle.turns] };
  }
}

/** All light gardens of the city. */
export class LightGardens {
  readonly list: readonly Garden[];

  constructor(height: (x: number, z: number) => number) {
    this.list = LIGHT_GARDENS.map((spec) => new Garden(spec, height(spec.x, spec.z)));
  }

  /** Light crystals that were earned. */
  get crystals(): number {
    return this.list.reduce((sum, { crystals }) => sum + crystals, 0);
  }

  /** The garden that the player is in. */
  at(x: number, z: number, margin = 0): Garden | undefined {
    return this.list.find(({ spec }) => Math.hypot(spec.x - x, spec.z - z) < spec.radius + margin);
  }

  /** Returns the gardens that have rearranged themselves. */
  update(delta: number): Garden[] {
    return this.list.filter((garden) => {
      if (garden.rest <= 0) return false;
      garden.rest -= delta;
      if (garden.rest > 0 || garden.over) return false;
      garden.open(garden.solved);
      return true;
    });
  }

  reset(): void {
    for (const garden of this.list) garden.open(0);
  }

  save(): Partial<Record<GardenId, GardenSave>> {
    return Object.fromEntries(this.list.map((garden) => [garden.id, garden.save()]));
  }

  restore(saves: Partial<Record<GardenId, GardenSave>>): void {
    for (const garden of this.list) {
      const save = saves[garden.id];
      if (!save) continue;
      const level = garden.levels[Math.min(save.solved, garden.levels.length - 1)]!;
      const count = level.pieces.filter(({ kind }) => kind === 'mirror').length;
      garden.open(save.solved, save.turns.length === count ? save.turns : undefined);
      if (!garden.over) continue;
      // A finished garden keeps the light of its last level.
      const { riddle } = garden;
      if (save.turns.length === count && garden.traced.solved) continue;
      garden.riddle = solvedState(riddle);
      garden.traced = garden.riddle.trace();
    }
  }
}

/** Tries all positions of the few mirrors. That takes about a millisecond. */
function solvedState(riddle: LightRiddle): LightRiddle {
  const { level, mirrors } = riddle;
  for (let code = 0; code < 2 ** mirrors.length; code++) {
    const turns = mirrors.map((_, i) => (code >> i) & 1);
    const linked = mirrors.every(
      (mirror, i) =>
        mirror.link === undefined ||
        mirrors.every(
          (other, j) =>
            other.link !== mirror.link || (turns[i]! ^ mirror.turn) === (turns[j]! ^ other.turn),
        ),
    );
    const next = new LightRiddle(level, turns);
    if (linked && next.trace().solved) return next;
  }
  return riddle;
}

/** Colours of signs: the first three connect mirrors, the others a bud with its gate. */
export const SIGNS = [0xffb03a, 0xb78bff, 0x4fd8ff, 0x7dff9a, 0xff7a9a] as const;
const GATES = 3;

export const signOf = (piece: Piece): number | undefined => {
  if (piece.kind === 'mirror') return piece.link;
  return piece.kind === 'bud' || piece.kind === 'gate' ? GATES + piece.gate : undefined;
};

export type Flower = PieceOf<'flower'>;
