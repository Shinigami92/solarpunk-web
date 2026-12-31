import type { Object3D } from 'three/webgpu';
import type { WishSound } from '../audio/wishes.ts';
import type { Progress } from '../gameplay/state.ts';
import { Hide } from '../gameplay/wishes/hide.ts';
import { WISHES, Wishes, type Body, type Spot } from '../gameplay/wishes/index.ts';
import { Race } from '../gameplay/wishes/race.ts';
import { Tune } from '../gameplay/wishes/tune.ts';
import { Watch } from '../gameplay/wishes/watch.ts';
import type { Motion } from '../rendering/motion.ts';
import { BELL_COLORS, WishView } from '../rendering/wishes.ts';
import type { MapWishes } from './map.ts';
import type { Couriers } from '../world/life/couriers.ts';
import type { Crowd, Resident } from '../world/life/crowd.ts';
import type { Player } from '../player/player.ts';
import type { FreeSpace } from '../world/life/places.ts';
import type { CityPlan } from '../world/plan/plan.ts';
import { lerp, smoothstep } from '../world/random.ts';

/** Height of the racing drone while it waits next to Jun. */
const HOVER = 1.95;

interface Parts {
  plan: CityPlan;
  free: FreeSpace;
  crowd: Crowd;
  couriers: Couriers;
  progress: Progress;
  motion: Motion;
  play(kind: WishSound, place?: Spot, value?: number): void;
  toast(title: string, text?: string, big?: boolean): void;
  /** Somebody is happy and a seed was given. */
  granted(place: Spot, all: boolean): void;
}

export const bodyOf = ({ position, velocity, mode, grounded }: Player, yaw: number): Body => ({
  x: position.x,
  y: position.y,
  z: position.z,
  vx: velocity.x,
  vy: velocity.y,
  vz: velocity.z,
  mode,
  grounded,
  yaw,
});

/** Metres from which the compass shows somebody with a wish. */
const NEAR = 170;

/** Connects the wishes of the neighbours with people, things, sounds and messages. */
export class Neighbourhood {
  readonly wishes: Wishes;
  readonly things: Object3D;
  private readonly view: WishView;
  private readonly parts: Parts;
  /** Where the drone was when the race began. */
  private from: Spot | undefined;
  private hide: Hide | undefined;
  private leaves = 0;
  /** Neighbours whom the player has come close to. */
  private readonly seen = new Set<string>();
  private body = { x: 0, z: 0 };

  constructor(parts: Parts) {
    this.parts = parts;
    const { plan, free, crowd, couriers, progress, motion, play, toast } = parts;
    const wishes = new Wishes(
      plan,
      free,
      crowd.neighbours,
      progress,
      (from, to) => couriers.wayTo({ ...from, y: from.y + HOVER }, to),
      {
        cue: (kind, place, value = 0) => {
          play(kind, place, value);
          const { x, y, z } = place;
          if (kind === 'giggle') motion.spark(x, y + 0.9, z, 0xffd27a, 0.45);
          if (kind === 'found') this.found();
          if (kind === 'bell') motion.spark(x, y + 1.3, z, BELL_COLORS[value]!, 0.6);
          if (kind === 'glint') motion.spark(x, y + 0.3, z, 0xffd27a, 0.7);
          if (kind === 'pick') toast('The watch', 'It still ticks. Bring it back to Ada.');
          if (kind === 'wrong') toast('Not quite', 'Noor smiles and plays it once more.');
        },
        say: (title, text) => toast(title, text),
        begun: (_, { name }, line) => {
          play('begin');
          toast(name, line);
        },
        granted: (_, who, line, first) => {
          play('granted');
          motion.spark(who.x, who.y + 1.6, who.z, 0xff9a8a, 1.8);
          crowd.celebrate(who.x, who.z, 30, 25);
          toast(who.name, first ? `${line} Here, this is a seed for you.` : line);
          if (first) parts.granted(who, progress.wishes.size === WISHES.length);
        },
      },
    );
    this.wishes = wishes;
    this.view = new WishView(crowd.neighbours, wishes.bells, wishes.sun, plan.height);
    this.things = this.view.group;
    Object.assign(couriers.racer, this.resting());
  }

  private found(): void {
    const { hide } = this;
    hide?.hiders.forEach((hider, i) => {
      if (hider.found) this.parts.crowd.discover(i, this.body);
    });
  }

  /** Where the drone waits for the next race, next to Jun and not above the head. */
  private resting(): Spot & { yaw: number; pitch: number } {
    const { x, y, z, yaw } = this.wishes.of('jun');
    const [side, front] = [0.9, 0.35];
    return {
      x: x + Math.cos(yaw) * side + Math.sin(yaw) * front,
      y: y + HOVER,
      z: z - Math.sin(yaw) * side + Math.cos(yaw) * front,
      yaw,
      pitch: 0,
    };
  }

  /** The waiting drone floats around Jun, so that it never hides the face from the player. */
  private beside(delta: number, jun: Spot, eye: Spot): void {
    const { racer } = this.parts.couriers;
    const [x, z] = [eye.x - jun.x, eye.z - jun.z];
    const far = Math.hypot(x, z);
    if (far < 0.5) return;
    // To the left or to the right, whichever is nearer.
    const side = (racer.x - jun.x) * -z + (racer.z - jun.z) * x < 0 ? -1 : 1;
    const t = 1 - Math.exp(-2.5 * delta);
    racer.x = lerp(racer.x, jun.x - (z / far) * side, t);
    racer.y = lerp(racer.y, jun.y + HOVER, t);
    racer.z = lerp(racer.z, jun.z + (x / far) * side, t);
  }

  /** What a resident answers, or undefined for somebody without a wish. */
  talk({ neighbour }: Resident): { name: string; line: string } | undefined {
    const who = this.wishes.people.find(({ id }) => id === neighbour);
    const line = who && this.wishes.talk(who);
    return who && line !== undefined ? { name: who.name, line } : undefined;
  }

  /** The nearest neighbour who would be happy about some help, for the compass. */
  near({
    x,
    z,
  }: {
    x: number;
    z: number;
  }): { kind: string; x: number; z: number; distance: number }[] {
    const close = this.wishes.waiting
      .map((who) => ({ who, distance: Math.hypot(who.x - x, who.z - z) }))
      .filter(({ distance }) => distance < NEAR)
      .toSorted((a, b) => a.distance - b.distance);
    for (const { who } of close) this.seen.add(who.id);
    const [first] = close;
    if (!first || this.wishes.shown({ x, z }, false)) return [];
    return [{ kind: 'wish', x: first.who.x, z: first.who.z, distance: first.distance }];
  }

  get forMap(): MapWishes {
    const { waiting } = this.wishes;
    const task = this.wishes.shown(this.body, false);
    return {
      friends: waiting.filter(({ id }) => this.seen.has(id)),
      active: task !== undefined,
      goal: task?.goal,
    };
  }

  step(delta: number, body: Body): void {
    this.body = body;
    this.wishes.step(delta, body);
    const { task } = this.wishes;
    if (task instanceof Hide && task !== this.hide) {
      this.hide = task;
      this.leaves = 25;
      this.parts.crowd.hide(task.hiders, this.wishes.of('tilda'));
    } else if (this.hide && task !== this.hide && (this.leaves -= delta) < 0) {
      // They play on for a while before they go home.
      this.hide = undefined;
      this.parts.crowd.hide([]);
    }
  }

  update(delta: number, eye: Spot, quiet: boolean): void {
    const { wishes, parts, view } = this;
    const { task } = wishes;
    const { racer } = parts.couriers;
    if (task instanceof Race && task.running > 0) {
      const { x, y, z, yaw, speed } = task.racer;
      const from = (this.from ??= { x: racer.x, y: racer.y, z: racer.z });
      const t = smoothstep(0, 1.6, task.running);
      racer.x = lerp(from.x, x, t);
      racer.y = lerp(from.y, y, t) + Math.sin(task.running * 2.1) * 0.07;
      racer.z = lerp(from.z, z, t);
      racer.yaw = yaw;
      racer.pitch = Math.min(0.4, speed * 0.035);
    } else {
      this.from = undefined;
      const jun = wishes.of('jun');
      if (Math.hypot(racer.x - jun.x, racer.z - jun.z) < 3) this.beside(delta, jun, eye);
      else if (Math.hypot(racer.x - eye.x, racer.z - eye.z) > 60)
        Object.assign(racer, this.resting());
    }
    view.update(
      delta,
      eye,
      quiet ? [] : wishes.waiting,
      task instanceof Tune ? task.glow : undefined,
      task instanceof Watch ? task.lost : undefined,
    );
  }
}
