import { describe, expect, it } from 'vitest';
import { LETTERS, readingTime, type StoryState } from '../src/gameplay/story.ts';

describe('letters', () => {
  const nothing: StoryState = {
    hearts: 0,
    heartTotal: 60,
    gear: new Set(),
    sites: new Set(),
    riddles: {},
    cistern: false,
    elevator: false,
    finale: false,
  };

  it('are all found by the end and none at the start', () => {
    const everything: StoryState = {
      hearts: 60,
      heartTotal: 60,
      gear: new Set(['bicycle', 'glider']),
      sites: new Set(['solar', 'wind', 'garden', 'water', 'tram']),
      riddles: { mirrors: 1, colours: 1, gates: 1 },
      cistern: true,
      elevator: true,
      finale: true,
    };
    expect(LETTERS.filter((letter) => letter.found(nothing))).toEqual([]);
    expect(LETTERS.filter((letter) => !letter.found(everything))).toEqual([]);
    expect(LETTERS.filter((letter) => letter.found({ ...nothing, hearts: 1 }))).toHaveLength(1);
  });

  it('have names of their own and are short enough to read on the way', () => {
    expect(new Set(LETTERS.map(({ id }) => id)).size).toBe(LETTERS.length);
    for (const letter of LETTERS) {
      expect(letter.text.split(' ').length).toBeLessThan(50);
      expect(readingTime(letter)).toBeLessThan(27);
    }
  });
});
