import type { Actors } from '../../world/life/actors.ts';
import { clip } from '../../world/life/poses.ts';
import { FOLK, type Person } from '../../world/harbour/folk.ts';

const WAVE = clip('wave');
const NEAR = 75;
const wrap = (angle: number): number => Math.atan2(Math.sin(angle), Math.cos(angle));

/** The people of the island or of the garden in the sky. They stay where they are. */
export class Folk {
  private readonly slots = new Map<Person, number>();
  private readonly actors: Actors;
  private readonly list: readonly Person[];
  private readonly at: { x: number; y: number; z: number };
  private time = 0;

  constructor(actors: Actors, place: Person['place'], at: { x: number; y: number; z: number }) {
    this.actors = actors;
    this.at = at;
    this.list = FOLK.filter((person) => person.place === place);
  }

  update(delta: number, player: { x: number; y: number; z: number }, shown: boolean): void {
    this.time += delta;
    const { actors, at, slots, time } = this;
    this.list.forEach((person, i) => {
      const [x, y, z] = [at.x + person.x, at.y + person.y, at.z + person.z];
      const dx = player.x - x;
      const dz = player.z - z;
      const distance = Math.hypot(dx, player.y - y, dz);
      let slot = slots.get(person) ?? -1;
      if (!shown || distance > NEAR) {
        if (slot >= 0) actors.remove(slot);
        slots.delete(person);
        return;
      }
      if (slot < 0) {
        slot = actors.add(person.look);
        if (slot < 0) return;
        slots.set(person, slot);
      }
      actors.place(slot, x, y, z, person.yaw);
      const phase = time * (person.clip === 'tend' ? 0.13 : 0.09) + i * 0.37;
      const pose = person.clip === 'wave' ? clip('idle') : clip(person.clip);
      actors.animate(slot, pose, phase, pose, phase, 0);
      // They look at the player who comes near.
      const turn = wrap(Math.atan2(dx, dz) - person.yaw);
      const close = distance < 5 && Math.abs(turn) < 1.9 ? 1 : 0;
      const glance = Math.sin(time * 0.17 + i * 11) * 0.4;
      const head = close ? Math.max(-1, Math.min(1, turn)) * 0.8 : glance;
      const greets = person.clip === 'wave' && distance < 26 && distance > 4 ? 1 : 0;
      actors.gesture(slot, head, WAVE, greets, 0);
    });
  }

  clear(): void {
    for (const slot of this.slots.values()) this.actors.remove(slot);
    this.slots.clear();
  }
}
