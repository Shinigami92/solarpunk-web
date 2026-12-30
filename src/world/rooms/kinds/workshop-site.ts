import type { Vec3 } from '../../surface.ts';
import type { Person, Piece, Room, RoomPlan } from '../room.ts';
import { lamp } from './workshop-things.ts';

export const LEFT = Math.PI / 2;

export type Plan = Omit<RoomPlan, 'finish'>;

/** What a plan needs to find its places. All of them grow from the door. */
export class Site {
  readonly pieces: Piece[] = [];
  readonly people: Person[] = [];
  readonly room: Room;
  /** Points away from the hinges of the door. The long table has this side. */
  readonly side: -1 | 1;
  /** The walls behind the table and at the other end, with the turns of things there. */
  readonly far: number;
  readonly near: number;
  readonly farTurn: number;
  readonly nearTurn: number;
  private readonly shade: Vec3;

  constructor(room: Room, shade: Vec3) {
    this.room = room;
    this.shade = shade;
    this.side = -room.door.hand as -1 | 1;
    const { side } = this;
    this.far = side > 0 ? room.z1 : room.z0;
    this.near = side > 0 ? room.z0 : room.z1;
    this.farTurn = -side * LEFT;
    this.nearTurn = side * LEFT;
  }

  plan(): Plan {
    return { pieces: this.pieces, people: this.people };
  }

  /** Distance from the middle of the door along the front. */
  at(k: number): number {
    return this.room.door.z + this.side * k;
  }

  add(...pieces: Piece[]): void {
    this.pieces.push(...pieces);
  }

  light(x: number, z: number, low: number, power = 2, tint = this.shade, r = 0.19): void {
    this.add(lamp(this.room, x, z, low, tint, power, r));
  }
}
