import type { Mixer, Place, Shot } from './mixer.ts';

export type WishSound =
  | 'giggle'
  | 'found'
  | 'count'
  | 'go'
  | 'spill'
  | 'glint'
  | 'pick'
  | 'bell'
  | 'wrong'
  | 'right'
  | 'begin'
  | 'granted';

/** Bells of Noor, from low to high, in the key of the music. */
const BELLS = [62, 66, 69, 71, 74] as const;

/** Sounds that belong to the wishes of the neighbours. */
export function playWish(mixer: Mixer, kind: WishSound, place: Place | undefined, value = 0): void {
  const { now, random } = mixer;
  const tone = (name: string, midi: number, gain: number, at = 0, more?: Partial<Shot>): void =>
    mixer.play({ name, midi, gain, at: now + at, bus: 'cues', hall: 0.4, priority: 4, ...more });
  switch (kind) {
    case 'giggle': {
      const rate = random.range(0.94, 1.12);
      mixer.play({ name: 'giggle', bus: 'effects', gain: 0.5, rate, place, near: 9, hrtf: true });
      break;
    }
    case 'found': {
      mixer.play({ name: 'giggle', bus: 'effects', gain: 0.55, rate: 1.16, place, near: 6 });
      [0, 1, 2].forEach((i) => tone('glass', [69, 74, 78][i]! + value - 1, 0.16, i * 0.08));
      break;
    }
    case 'count': {
      tone('marimba', 62, 0.3);
      break;
    }
    case 'go': {
      [62, 69, 74].forEach((midi) => tone('marimba', midi, 0.26));
      tone('chime', 74, 0.2);
      break;
    }
    case 'spill': {
      mixer.play({ name: 'splash', bus: 'effects', gain: 0.16, rate: random.range(1.7, 2) });
      break;
    }
    case 'glint': {
      mixer.play({ name: 'tick', bus: 'effects', gain: 0.24, rate: 1.4, place, near: 6 });
      mixer.play({
        name: 'tick',
        bus: 'effects',
        gain: 0.17,
        rate: 1.2,
        at: now + 0.5,
        place,
        near: 6,
      });
      break;
    }
    case 'pick': {
      [74, 78, 81].forEach((midi, i) => tone('glass', midi, 0.17, i * 0.09));
      break;
    }
    case 'bell': {
      const midi = BELLS[value]!;
      const more = { place, near: 9, hall: 0.6 };
      tone('glass', midi, 0.5, 0, more);
      tone('chime', midi, 0.2, 0, more);
      tone('glass', midi + 12, 0.12, 0.02, more);
      break;
    }
    case 'wrong': {
      tone('marimba', 50, 0.2, 0.12, { lowpass: 700 });
      tone('marimba', 49, 0.16, 0.24, { lowpass: 600 });
      break;
    }
    case 'right': {
      [74, 78, 81, 86]
        .slice(0, 2 + value)
        .forEach((midi, i) => tone('chime', midi, 0.13, 0.35 + i * 0.09));
      break;
    }
    case 'begin': {
      [69, 74].forEach((midi, i) => tone('pluck', midi, 0.2, i * 0.11));
      break;
    }
    case 'granted': {
      [62, 66, 69, 74, 78, 81].forEach((midi, i) => {
        tone('pluck', midi, 0.2, i * 0.08, { pan: i * 0.12 - 0.3 });
        tone('glass', midi + 12, 0.08, 0.1 + i * 0.08);
      });
      [50, 62, 66, 69].forEach((midi) =>
        tone('pad', midi, 0.14, 0.2, { attack: 0.4, hold: 1.6, release: 2, hall: 0.6 }),
      );
    }
  }
}
