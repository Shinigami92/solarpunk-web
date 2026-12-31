import type { Mode } from '../../player/player.ts';

export interface Spot {
  x: number;
  y: number;
  z: number;
}

/** What a wish sees of the player. `y` is the height of the feet. */
export interface Body extends Spot {
  vx: number;
  vy: number;
  vz: number;
  mode: Mode;
  grounded: boolean;
  /** Direction of the view, as in the input. */
  yaw: number;
}

export type Cue =
  | 'giggle'
  | 'found'
  | 'count'
  | 'go'
  | 'spill'
  | 'glint'
  | 'pick'
  | 'bell'
  | 'wrong'
  | 'right';

/** Things to see and to hear, for whoever shows them. */
export interface Stage {
  cue(kind: Cue, place: Spot, value?: number): void;
  say(title: string, text: string): void;
}

export type Result = 'going' | 'done' | 'failed';

/** A wish that the player is about to fulfil. */
export interface Task {
  readonly title: string;
  readonly text: string;
  /** A short state next to the title, such as a time. */
  readonly state?: string;
  /** Where to go, if that is no secret. */
  readonly goal?: Spot | undefined;
  /** What the key would do here. */
  readonly prompt?: string;
  step(delta: number, body: Body): Result;
  /** The key was pressed. Returns whether that was meant for this wish. */
  use?(): boolean;
  help?(body: Body): void;
  /** Help makes no sense at the moment. */
  readonly silent?: boolean;
}

export const far = (a: { x: number; z: number }, b: { x: number; z: number }): number =>
  Math.hypot(a.x - b.x, a.z - b.z);
