import { clamp, Random, smoothstep } from '../world/random.ts';

/** `dry` lasts long. The others follow each other and make one shower. */
export type WeatherPhase = 'dry' | 'clouds' | 'rain' | 'sun' | 'drying';

export const WEATHER_PHASES: readonly WeatherPhase[] = ['dry', 'clouds', 'rain', 'sun', 'drying'];

/** Seconds of play before the first shower, and between the end of one and the next. */
const FIRST = 8 * 60;
const PAUSE = [10 * 60, 15 * 60] as const;
/** Seconds that a good moment has to last already, so that no shower waits behind a riddle. */
const SETTLED = 12;
/** Seconds in which the clouds arrive, leave with the wind, and turn back to the sea. */
const ARRIVE = 40;
const LEAVE = 84;
const RETREAT = 44;
const RAIN = [70, 100] as const;
/** Seconds with sun, last drops and the rainbow. */
const SUN = 82;
/** Seconds in which stone gets wet and dry, and in which puddles fill and vanish. */
const SOAK = 14;
const DRY = 120;
const FILL = 48;
const EVAPORATE = 250;

export interface WeatherMoment {
  /** A shower may begin now, and clouds that arrive may go on. */
  open: boolean;
  /** Somebody takes a picture, so the sky waits. */
  hold: boolean;
}

/**
 * The clock of the summer showers. All numbers go from 0 to 1 and never jump, whatever happens,
 * except after `jump`.
 */
export class Weather {
  phase: WeatherPhase = 'dry';
  /** Seconds in this phase. */
  time = 0;
  /** Share of the sky below grey clouds. */
  overcast = 0;
  /** The clouds leave with the wind and don't turn back to the sea. */
  leaving = false;
  /** Share of the sunlight that the clouds take away. */
  shade = 0;
  rain = 0;
  /** Water on stone, and in puddles. */
  wet = 0;
  puddles = 0;
  rainbow = 0;
  /** The air is washed and all green is fresh. */
  fresh = 0;
  /** Showers may come at all. */
  enabled = true;
  /** The sky stays as it is, for pictures. */
  still = false;
  private next = FIRST;
  private calm = 0;
  private quiet = 0;
  private length = 0;
  private readonly random: Random;

  constructor(seed: number) {
    this.random = new Random(seed);
  }

  /** Nothing of the last shower is left. */
  get clear(): boolean {
    return this.phase === 'dry' && this.overcast + this.wet + this.puddles + this.fresh === 0;
  }

  /** Something great happens for some seconds. Clouds leave, and no new ones come. */
  rest(seconds: number): void {
    this.quiet = seconds;
  }

  /** Call once per frame while the game runs. */
  update(delta: number, { open, hold }: WeatherMoment): void {
    if (this.still || (hold && this.phase !== 'dry')) return;
    this.quiet = Math.max(0, this.quiet - delta);
    const allowed = open && this.enabled && this.quiet === 0;
    this.calm = allowed ? this.calm + delta : 0;
    this.next = Math.max(0, this.next - delta);
    this.time += delta;
    this.follow(allowed);
    this.move(delta);
  }

  /** Decides what comes next. */
  private follow(allowed: boolean): void {
    const { phase, time } = this;
    if (phase === 'dry') {
      if (this.next === 0 && this.calm > SETTLED && this.clear) this.begin('clouds');
    } else if (phase === 'clouds') {
      // Without a drop they turn back to the sea.
      if (!allowed) this.end();
      else if (this.overcast === 1) {
        this.length = this.random.range(...RAIN);
        this.begin('rain');
      }
    } else if (phase === 'rain') {
      if (time > this.length || !allowed) this.begin('sun');
    } else if (phase === 'sun') {
      if (time > SUN) this.begin('drying');
    } else if (this.puddles === 0) this.end();
  }

  private begin(phase: WeatherPhase): void {
    this.phase = phase;
    this.time = 0;
    if (phase === 'clouds') this.leaving = false;
    if (phase === 'sun') this.leaving = true;
  }

  private end(): void {
    this.begin('dry');
    this.next = this.random.range(...PAUSE);
  }

  /** Moves all numbers a little towards the ones of the phase. */
  private move(delta: number): void {
    const { phase, time } = this;
    const toward = (value: number, goal: number, up: number, down: number): number =>
      value + clamp(goal - value, -delta / down, delta / up);
    const covered = phase === 'clouds' || phase === 'rain';
    this.overcast = toward(this.overcast, covered ? 1 : 0, ARRIVE, this.leaving ? LEAVE : RETREAT);
    // The sun stands in the west, where the clouds arrive late and leave first.
    this.shade = this.leaving
      ? smoothstep(0.76, 0.98, this.overcast)
      : smoothstep(0.35, 0.95, this.overcast);
    const falls =
      phase === 'rain' ? 1 : phase === 'clouds' ? 0.12 * smoothstep(0.86, 1, this.overcast) : 0;
    const last = phase === 'sun' && time < 26 ? 0.3 : falls;
    this.rain = toward(this.rain, last, 12, phase === 'sun' ? 16 : 7);
    this.wet = toward(this.wet, this.rain > 0.02 ? 1 : 0, SOAK / Math.max(0.1, this.rain), DRY);
    this.puddles = toward(
      this.puddles,
      this.rain > 0.2 ? 1 : 0,
      FILL / Math.max(0.2, this.rain),
      EVAPORATE,
    );
    const shines = phase === 'sun' && time > 9 && time < SUN - 12;
    this.rainbow = toward(this.rainbow, shines ? 1 : 0, 9, 14);
    this.fresh = toward(this.fresh, phase === 'rain' || phase === 'sun' ? 1 : 0, 30, 200);
  }

  /** For tests and pictures: the middle of a phase, at once. */
  jump(phase: WeatherPhase): void {
    this.begin(phase);
    const after = phase === 'sun' || phase === 'drying';
    this.leaving = after;
    this.overcast = { dry: 0, clouds: 0.5, rain: 1, sun: 0.7, drying: 0 }[phase];
    this.rain = { dry: 0, clouds: 0, rain: 1, sun: 0.3, drying: 0 }[phase];
    this.wet = { dry: 0, clouds: 0, rain: 1, sun: 1, drying: 0.6 }[phase];
    this.puddles = { dry: 0, clouds: 0, rain: 0.9, sun: 1, drying: 0.85 }[phase];
    this.rainbow = phase === 'sun' ? 1 : 0;
    this.fresh = after || phase === 'rain' ? 1 : 0;
    if (phase === 'rain') this.length = RAIN[1];
    if (phase === 'sun') this.time = 14;
    if (phase === 'dry') this.next = this.random.range(...PAUSE);
    this.move(0);
  }

  /** A new game begins below a clear sky. */
  reset(): void {
    this.jump('dry');
    this.next = FIRST;
    this.calm = this.quiet = 0;
    this.still = false;
  }
}
