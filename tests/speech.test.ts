import { describe, expect, it } from 'vitest';
import { syllablesOf, throatOf } from '../src/audio/speech.ts';
import { Chatter } from '../src/gameplay/chatter.ts';
import type { Resident } from '../src/world/life/crowd.ts';
import { Random } from '../src/world/random.ts';

const woman = throatOf('slim', false, 5);

describe('voices of the residents', () => {
  it('follow the text, and stay the same for the same person', () => {
    const list = syllablesOf('Did you see the flowers this morning?', woman, 5);
    expect(list).toEqual(syllablesOf('Did you see the flowers this morning?', woman, 5));
    expect(list.map(({ vowel }) => vowel).join('')).toBe('ioeeoeioi');
    expect(list.at(-1)!.to).toBeGreaterThan(list.at(-1)!.from);
    const calm = syllablesOf('I have seen the flowers this morning.', woman, 5);
    expect(calm.at(-1)!.to).toBeLessThan(calm.at(-1)!.from);
  });

  it('are short, in order and in the key of the music', () => {
    const texts = [
      'What a day. I think I will stay out until the lamps light up.',
      'The airships land at the Sky Port, north of the towers, and there is always one about to come.',
      'Hm.',
      '',
    ];
    for (const body of ['slim', 'broad', 'child'] as const)
      for (const text of texts) {
        const throat = throatOf(body, false, 9);
        const list = syllablesOf(text, throat, 9);
        list.forEach(({ at, from, to }, i) => {
          const before = list[i - 1] ?? { at: 0, length: 0 };
          expect(at).toBeGreaterThanOrEqual(before.at + before.length - 1e-9);
          for (const midi of [from, to]) expect([2, 4, 6, 9, 11]).toContain(midi % 12);
        });
        const last = list.at(-1);
        expect(last ? last.at + last.length : 0).toBeLessThan(4);
      }
  });

  it('are high for children and low for men', () => {
    expect(throatOf('child', false, 3).midi).toBeGreaterThan(throatOf('curvy', false, 3).midi);
    expect(throatOf('curvy', false, 3).midi).toBeGreaterThan(throatOf('broad', false, 3).midi);
  });
});

describe('talks between residents', () => {
  const person = (x: number): Resident =>
    ({ x, y: 0, z: 0, still: 1, talk: 0, slot: 1 }) as Resident;
  const said = (people: Resident[], busy = false): Resident[] => {
    const list: Resident[] = [];
    const chatter = new Chatter(new Random(1));
    for (let t = 0; t < 60; t += 0.1)
      chatter.step(0.1, { x: 0, y: 0, z: 0 }, people, busy, (who) => list.push(who));
    return list;
  };

  it('need two who stand together, not too close and not too far', () => {
    const pair = [person(8), person(9)];
    const list = said(pair);
    expect(list.length).toBeGreaterThan(5);
    expect(new Set(list)).toEqual(new Set(pair));
    expect(said([person(8), person(14)])).toEqual([]);
    expect(said([person(30), person(31)])).toEqual([]);
    expect(said(pair, true)).toEqual([]);
  });
});
