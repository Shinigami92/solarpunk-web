import { describe, expect, it } from 'vitest';
import { LIGHT_LEVELS, parse } from '../src/gameplay/gardens.ts';
import { analyse, BLUE, GREEN, LightRiddle, RED, trace, WHITE } from '../src/gameplay/light.ts';
import { MORE_LEVELS } from '../src/gameplay/more-levels.ts';
import { BRANCHES, costOf, offer, type SkillId } from '../src/gameplay/skills.ts';

describe('light', () => {
  it('is reflected by both sides of a mirror', () => {
    const level = parse([String.raw`>W . /  .`, '.  .  .  .', '>W .  *W .', '.  .  ^R .']);
    // The mirror at the top sends the light away from the flower, until it turns.
    const riddle = new LightRiddle(level);
    expect(riddle.trace().beams.some(({ to }) => to.z < 0)).toBe(true);
    riddle.turn(0);
    expect(riddle.trace().beams.some(({ from, to }) => from.z === 0 && to.z === 2)).toBe(true);
  });

  it('is split by crystals and prisms, filtered by glass and mixed in flowers', () => {
    const crystal = parse(['.  *W .', String.raw`>W x/ *W`, '.  .  .']);
    expect(trace(crystal, []).solved).toBe(true);
    const prism = parse(['.  *R .', '>W P  *G', '.  *B .']);
    expect(trace(prism, []).solved).toBe(true);
    const glass = parse(['>W =M *M']);
    expect(trace({ ...glass, size: 3 }, []).solved).toBe(true);
    const mix = parse(['>R *M <B', '.  .  .', '.  .  .']);
    expect(trace(mix, []).solved).toBe(true);
    expect(trace(parse(['>W *M <B', '.  .  .', '.  .  .']), []).solved).toBe(false);
    expect(RED | GREEN | BLUE).toBe(WHITE);
  });

  it('opens a gate only while its bud has light', () => {
    const gate = parse(['>W #0 *W', '>W b0 . ', '.  .  .']);
    expect(trace(gate, []).solved).toBe(true);
    expect(trace(parse(['>W #0 *W', '.  b0 . ', '.  .  .']), []).solved).toBe(false);
  });

  it('comes to an end in a loop of mirrors', () => {
    const loop = parse([String.raw`/  \ .`, String.raw`\  / .`, '.  .  .']);
    expect(trace(loop, []).beams).toEqual([]);
    const lit = parse([String.raw`/  x\ <W`, String.raw`\  /  .`, '.  .  .']);
    expect(trace(lit, []).beams.length).toBeLessThan(12);
  });
});

describe('light gardens', () => {
  it('have exactly one solution, need every piece and set a trap', () => {
    for (const { levels } of LIGHT_LEVELS) {
      expect(levels.length).toBe(4);
      for (const level of levels) {
        const { solutions, distance, tight, trap } = analyse(level);
        expect({ solutions: solutions.length, tight, trap }).toEqual({
          solutions: 1,
          tight: true,
          trap: true,
        });
        expect(distance).toBeGreaterThan(1);
        expect(new LightRiddle(level).trace().solved).toBe(false);
        expect(new LightRiddle(level, solutions[0]).trace().solved).toBe(true);
        expect(level.hint.length).toBeLessThan(140);
      }
    }
  });

  it('go on with harder levels of the same kind', () => {
    for (const { id } of LIGHT_LEVELS) {
      const drawings = new Set<string>();
      for (const rows of MORE_LEVELS[id]) {
        const level = parse(rows);
        const { solutions, distance, tight, trap } = analyse(level);
        expect({ solutions: solutions.length, tight, trap }).toEqual({
          solutions: 1,
          tight: true,
          trap: true,
        });
        expect(distance).toBeGreaterThan(2);
        expect(level.size).toBe(7);
        drawings.add(rows.join());
      }
      expect(drawings.size).toBe(8);
    }
  });

  it('give enough crystals for every skill, and skills follow each other', () => {
    const crystals = LIGHT_LEVELS.reduce((sum, { levels }) => sum + levels.length, 0);
    const all = BRANCHES.flatMap(({ skills }) => skills.map(({ id }) => id));
    expect(costOf(all)).toBe(crystals);
    const none = new Set<SkillId>();
    expect(offer('wings', none, 1)).toBe('free');
    expect(offer('wings', none, 0)).toBe('costly');
    expect(offer('gust', none, 9)).toBe('locked');
    expect(offer('turns', new Set<SkillId>(['wings']), 1)).toBe('free');
    expect(offer('wings', new Set<SkillId>(['wings']), 1)).toBe('taken');
  });
});
