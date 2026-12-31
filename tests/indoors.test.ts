import { describe, expect, it } from 'vitest';
import {
  indoors,
  insideOf,
  NEAR,
  openHousesOf,
  placeIn,
  type House,
} from '../src/gameplay/indoors.ts';
import { START } from '../src/world/plan/layout.ts';
import { createPlan } from '../src/world/plan/plan.ts';
import { OPEN_HOUSES } from '../src/world/rooms/houses.ts';
import { describeTower } from '../src/world/towers/design.ts';
import { lobbyPeople } from '../src/world/towers/lobby-build.ts';
import { lobbyOf, OPEN_LOBBIES } from '../src/world/towers/lobby-list.ts';
import { measureHall } from '../src/world/towers/lobby.ts';

const { lots } = createPlan();
const houses = openHousesOf(lots);
/** A place in the frame of a room: along the way through its door, beside it, and above the floor. */
const at = ({ space }: House, ahead: number, beside = 0, up = 0) =>
  placeIn(space, space.x1 + ahead, space.door + beside, up);
const each = houses.map((house) => [house.kind, Math.round(house.doorway.x), house] as const);

describe('indoors', () => {
  it('knows every open house', () => {
    expect(houses.map(({ kind }) => kind).toSorted()).toEqual(
      [...OPEN_HOUSES, ...OPEN_LOBBIES].map(({ kind }) => kind).toSorted(),
    );
    expect(houses.filter(({ hall }) => hall)).toHaveLength(OPEN_LOBBIES.length);
  });

  it.each(each)('finds the room of the %s at %d', (kind, _x, house) => {
    const { space, heart } = house;
    const middle = at(house, (space.x0 - space.x1) / 2);
    const near = indoors(houses, middle)!;
    expect(near.house.kind).toBe(kind);
    expect(near.inside).toBe(1);
    expect(near.open).toBe(1);
    expect(near.door).toBeGreaterThan(3);
    expect(insideOf(space, heart)).toBeGreaterThan(0.5);
    // Also in the farthest corners
    for (const [side, z] of space.sides(space.x0 + 0.4).entries()) {
      const corner = placeIn(space, space.x0 + 0.4, z + (side ? -0.4 : 0.4), 0);
      expect(indoors(houses, corner)?.inside).toBe(1);
    }
  });

  it.each(each)('hears the open door of the %s at %d from the street only', (_kind, _x, house) => {
    const front = indoors(houses, at(house, 4))!;
    expect(front.house).toBe(house);
    expect(front.inside).toBe(0);
    expect(front.open).toBe(1);
    expect(front.door).toBeGreaterThan(3);
    expect(front.door).toBeLessThan(4.5);
    // Behind the house, beside it, on the floor above and below the ground
    const { x0, x1, height, door } = house.space;
    const [, z1] = house.space.sides(x1 - 2);
    expect(indoors(houses, at(house, x0 - x1 - 3))?.open ?? 0).toBe(0);
    expect(indoors(houses, at(house, -2, z1 - door + 1))?.inside ?? 0).toBe(0);
    expect(indoors(houses, at(house, -2, 0, height + 0.4))?.inside ?? 0).toBe(0);
    expect(indoors(houses, at(house, -2, 0, -3))?.inside ?? 0).toBe(0);
    expect(indoors(houses, at(house, NEAR + 1))).toBeUndefined();
  });

  it.each(each)('changes smoothly on the way into the %s at %d', (_kind, _x, house) => {
    let last = indoors(houses, at(house, 5))!;
    for (let ahead = 5; ahead > -4; ahead -= 0.1) {
      const next = indoors(houses, at(house, ahead))!;
      expect(next.inside).toBeGreaterThanOrEqual(last.inside);
      expect(next.inside - last.inside).toBeLessThan(0.12);
      expect(Math.abs(next.door - last.door)).toBeLessThan(0.11);
      expect(Math.abs(next.open - last.open)).toBeLessThan(0.12);
      last = next;
    }
    expect(last.inside).toBe(1);
  });

  it.each(lots.filter(lobbyOf).map((lot) => [lobbyOf(lot)!, lot] as const))(
    'knows the shape and the people of the hall of the %s',
    (kind, lot) => {
      const house = houses.find((one) => one.kind === kind)!;
      const hall = measureHall(describeTower(lot));
      expect(lobbyPeople(lot).every((person) => house.contains(person))).toBe(true);
      expect(house.floor).toBe('stone');
      // The glass turns around the corners, so somebody beside it still walks on the street.
      const { corner } = hall.glass;
      const beside = placeIn(house.space, hall.x1 - 0.4, hall.half - 0.4, 0);
      expect(corner).toBeGreaterThan(2);
      expect(house.contains(beside)).toBe(false);
      expect(house.contains(placeIn(house.space, hall.x1 - corner, hall.half - 0.4, 0))).toBe(true);
    },
  );

  it('keeps out of the way everywhere else', () => {
    expect(indoors(houses, { x: START.x, y: 60, z: START.z })).toBeUndefined();
    expect(indoors(houses, { x: 0, y: 0, z: 0 })).toBeUndefined();
    expect(indoors([], houses[0]!.doorway)).toBeUndefined();
  });
});
