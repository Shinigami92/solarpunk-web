import type { Director } from '../gameplay/director.ts';
import { MAIN_LEVELS } from '../gameplay/gardens.ts';
import { raysOf } from '../gameplay/light.ts';
import { signOf } from '../gameplay/riddles.ts';
import { SPACING } from '../world/sites/light.ts';
import type { RiddlePlan } from './bridge.ts';

/** The light garden around the player as the interface shows it. */
export function riddlePlan(director: Director, yaw: number): RiddlePlan | undefined {
  const { x, y, z } = director.player.position;
  const garden = director.gardens.at(x, z, 1.5);
  if (!garden || Math.abs(y - garden.y) > 9) return undefined;
  const { riddle, traced, spec, levels, level, crystals, extra } = garden;
  const { size, pieces, hint } = { ...riddle.level, ...levels[level]! };
  const round = (value: number, steps: number): number => Math.round(value * steps) / steps;
  const cell = (place: number, middle: number): number =>
    round((place - middle) / SPACING + (size - 1) / 2, 10);
  const { target } = director;
  let mirror = 0;
  return {
    name: spec.name,
    level: crystals,
    levels: MAIN_LEVELS,
    extra: garden.done && !(garden.rest > 0 && extra === 0) ? level - MAIN_LEVELS + 1 : 0,
    extras: levels.length - MAIN_LEVELS,
    hint: hint ?? 'There is one solution, and it needs every mirror.',
    helps: garden.helps,
    solved: garden.rest > 0 || garden.over,
    size,
    pieces: pieces.map((piece, i) => {
      const index = piece.kind === 'mirror' ? mirror++ : -1;
      const light = traced.light[i]!;
      const lit =
        piece.kind === 'gate'
          ? traced.open.has(piece.gate)
          : piece.kind === 'flower'
            ? light === piece.color
            : light > 0;
      return {
        kind: piece.kind,
        x: piece.x,
        z: piece.z,
        turn: index >= 0 ? riddle.turns[index]! : 'turn' in piece ? piece.turn : 0,
        color: 'color' in piece ? piece.color : 0,
        way: 'way' in piece ? piece.way : 0,
        sign: signOf(piece) ?? -1,
        lit,
        hinted: index >= 0 && garden.hinted === index,
        target:
          index >= 0 &&
          target !== undefined &&
          'site' in target &&
          target.id === `riddle-${garden.id}-${index}`,
      };
    }),
    rays: raysOf(traced, size),
    player: { x: cell(x, spec.x), z: cell(z, spec.z), yaw: round(yaw, 20) },
  };
}
