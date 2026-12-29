import type { Mixer, Shot } from './mixer.ts';
import type { Music } from './music.ts';
import { chordTone } from './theory.ts';

/** Sounds of the moves from the skill tree, and of the tree itself. */
export type MoveSound =
  | 'fold'
  | 'unfold'
  | 'petals'
  | 'leap'
  | 'dolphin'
  | 'lily'
  | 'vine'
  | 'release'
  | 'catapult'
  | 'throw'
  | 'whistle'
  | 'thanks'
  | 'nothing'
  | 'crystal'
  | 'learn'
  | 'prune'
  | 'sparks';

/** Every sound fits the chord that the music plays at the moment. `step` counts repeated ones. */
export function playMove(mixer: Mixer, music: Music, kind: MoveSound, step = 0): void {
  const { now, random } = mixer;
  const tone = (name: string, midi: number, gain: number, at = 0, more?: Partial<Shot>): void =>
    mixer.play({ name, midi, gain, at: now + at, bus: 'cues', hall: 0.45, priority: 4, ...more });
  const noise = (name: string, gain: number, rate = 1, more?: Partial<Shot>): void =>
    mixer.play({ name, gain, rate, bus: 'effects', room: 0.2, priority: 3, ...more });
  const note = (from: number, up: number): number => chordTone(music.chord, from, up);
  /** Notes that run up or down, the later the faster. */
  const run = (
    name: string,
    from: number,
    count: number,
    gain: number,
    gap: number,
    down = false,
  ) => {
    for (let i = 0; i < count; i++) {
      const at = gap * count * (i / count) ** 0.86;
      const pan = Math.sin(i * 1.7) * 0.4;
      tone(name, note(from, down ? count - 1 - i : i), gain * (0.7 + (0.3 * i) / count), at, {
        pan,
      });
    }
  };
  const air = (gain: number, rate: number, seconds: number, lowpass: number): void =>
    noise('cloth-open', gain, rate, { lowpass, release: seconds });

  switch (kind) {
    case 'sparks': {
      // Many small bells, as if somebody strokes over the model
      run('glass', 74, 11, 0.12, 0.085);
      tone('pluck', note(50, 0), 0.14, 0, { lowpass: 2200 });
      break;
    }
    case 'fold': {
      noise('cloth-close', 0.34, 0.8);
      air(0.2, 0.5, 0.8, 1400);
      tone('pluck', note(50, 2), 0.12, 0, { lowpass: 1800 });
      tone('pluck', note(50, 0), 0.13, 0.09, { lowpass: 1500 });
      break;
    }
    case 'unfold': {
      noise('cloth-open', 0.4, 0.82);
      tone('drum', 0, 0.16, 0.02, { variant: 0, hall: 0.3 });
      run('pluck', 57, 6, 0.13, 0.05);
      break;
    }
    case 'petals': {
      noise('growth', 0.24, 1.35, { bus: 'cues' });
      noise('cloth-open', 0.22, 0.7, { lowpass: 3500 });
      run('pluck', 57, 10, 0.13, 0.065);
      run('glass', 76, 5, 0.06, 0.14);
      break;
    }
    case 'leap': {
      noise('jump', 0.26, 0.85);
      noise('bicycle-bell', 0.05, 1.25);
      run('marimba', 57, 6, 0.15, 0.045);
      break;
    }
    case 'dolphin': {
      noise('splash', 0.36, 1.25, { room: 0.3 });
      run('glass', 69, 6, 0.08, 0.05);
      break;
    }
    case 'lily': {
      // The steps play a small melody up and down the chord.
      const place = step % 12;
      const midi = note(62, place < 7 ? place : 12 - place);
      tone('marimba', midi, 0.1, 0, { lowpass: 2600, hall: 0.35 });
      noise('splash', 0.045, random.range(1.7, 2.1), { priority: 1 });
      break;
    }
    case 'vine': {
      noise('vine', 0.42, 1.25);
      noise('cloth-close', 0.16, 1.5);
      run('pluck', 50, 7, 0.12, 0.06);
      break;
    }
    case 'release': {
      noise('vine', 0.14, 1.7);
      noise('step-grass', 0.12, 0.9);
      break;
    }
    case 'catapult': {
      tone('drum', 0, 0.34, 0, { variant: 1, hall: 0.35 });
      noise('growth', 0.34, 1.5, { bus: 'cues' });
      noise('cloth-open', 0.3, 0.6, { lowpass: 3000 });
      run('pluck', 45, 14, 0.17, 0.05);
      run('glass', 74, 6, 0.08, 0.12);
      break;
    }
    case 'throw': {
      noise('cloth-close', 0.24, 1.6);
      run('glass', 74, 4, 0.08, 0.09);
      break;
    }
    case 'whistle': {
      // Two fingers in the mouth: a short tone and a longer one that rises
      const shape = { attack: 0.03, hall: 0.3, vibrato: 18 };
      const [low, high] = [note(86, 0), note(86, 2)];
      tone('flute', low, 0.13, 0, { ...shape, hold: 0.09, release: 0.08 });
      tone('flute', high, 0.15, 0.2, { ...shape, hold: 0.34, release: 0.25 });
      break;
    }
    case 'thanks': {
      run('marimba', 62, 3, 0.13, 0.11);
      break;
    }
    case 'nothing': {
      tone('marimba', note(57, 1), 0.11, 0, { lowpass: 1600, hall: 0.2 });
      break;
    }
    case 'crystal': {
      run('glass', 74, 7, 0.13, 0.11);
      tone('chime', note(74, 2), 0.12, 0.8, { hall: 0.7 });
      break;
    }
    case 'learn': {
      noise('vine', 0.2, 1.1, { bus: 'cues' });
      run('pluck', 50, 9, 0.17, 0.08);
      run('glass', 74, 5, 0.11, 0.17);
      tone('chime', note(74, 1), 0.1, 0.85, { hall: 0.7 });
      break;
    }
    case 'prune': {
      noise('vine', 0.14, 0.85, { bus: 'cues' });
      run('marimba', 57, 4, 0.13, 0.1, true);
      break;
    }
  }
}
