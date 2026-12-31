import { CONFIG } from '../config.ts';
import type { Gear } from '../gameplay/lessons.ts';
import type { SkillId } from '../gameplay/skills.ts';
import { clamp, lerp, smoothstep } from '../world/random.ts';
import type { Intent } from './input.ts';
import { findEdge, MOVES, PetalWhirl, throwSpeed, VineRide, type Move } from './moves.ts';
import { BODY, type Physics } from './physics.ts';

/** Something that moves the player while they are inside of it, for example a tram. */
export interface Cabin {
  readonly inside: boolean;
  /** One step of the simulation. True if it has moved the player, so that nothing else may. */
  step(delta: number, intent: Intent, yaw: number): boolean;
}

export type Mode = 'walk' | 'ride' | 'glide' | 'climb' | 'lift' | 'swim';

export interface PlayerEvents {
  jump(): void;
  land(speed: number): void;
  step(): void;
  /** Falls into the water. */
  splash(): void;
  stroke(): void;
  /** The head goes below the surface or comes up again. */
  dive(down: boolean): void;
  /** Is put back, after falling out of the world. */
  rescue(): void;
  gust(): void;
  mode(mode: Mode): void;
  /** The player wants to use something that they don't have yet. */
  missing(gear: Gear): void;
  /** One of the moves that the skill tree teaches. */
  move(move: Move, place: Place): void;
  /** The player asks for a vine, but there is no edge for it. */
  noEdge(): void;
}

interface Place {
  x: number;
  y: number;
  z: number;
}

const { walk, ride, glide, swim } = CONFIG;
/** The ground ends here. */
const EDGE = 1272;

const distance3 = (
  a: { x: number; y: number; z: number },
  b: { x: number; y: number; z: number },
): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** Movement of the player: walking, climbing edges, cycling and gliding. */
export class Player {
  /** Feet position after the last and the previous simulation step. */
  readonly position = { x: 0, y: 0, z: 0 };
  readonly previous = { x: 0, y: 0, z: 0 };
  readonly velocity = { x: 0, y: 0, z: 0 };
  readonly safe = { x: 0, y: 0, z: 0 };
  /** True on the back of something that moves. That is no place to return to. */
  riding = false;
  /** Metres that something else has carried the player upwards so far. */
  lifted = 0;
  /** A lift moves the player in this step, so the eyes have to follow exactly. */
  hoisted = false;
  mode: Mode = 'walk';
  private route: readonly { x: number; y: number; z: number }[] = [];
  private routeTime = 0;
  private sinceBoost = Infinity;
  /** Seconds since the glider left rising air. */
  private sinceWarm = Infinity;
  /** One gust per jump. It is ready again after touching the ground. */
  private gustReady = true;
  private gustTime = 0;
  private gustRise: number = glide.gust.rise;
  /** The wing is folded for a dive. */
  folded = false;
  private foldedTime = 0;
  /** The key for running does nothing in the air until it was up once. */
  private foldReady = false;
  /** Seconds that the speed of a dive still lasts. */
  private swing = 0;
  /** One whirl of petals per flight, and a new one from every ring. */
  petalsReady = true;
  readonly whirls: PetalWhirl[] = [];
  /** How far the leap of the bicycle is wound up, from 0 to 1. */
  windUp = 0;
  /** Lily pads carry the player over the water. */
  floating = false;
  private lilyWay = 0;
  /** Thrown into the air. Until the highest point, no key makes the way shorter. */
  private flung = false;
  /** The vine that pulls the player up to an edge. */
  rope: VineRide | undefined;
  private routeDuration = 1;
  grounded = false;
  /** Sideways tilt from cycling or gliding, for the camera and the bicycle. */
  lean = 0;
  heading = 0;
  cabin: Cabin | undefined;
  /** Gifts of the light gardens. */
  skills: ReadonlySet<SkillId> = new Set();
  gear: ReadonlySet<Gear> = new Set<Gear>(['bicycle', 'glider']);
  /** Jumps so far. */
  jumps = 0;
  /** How strongly rising air carries the glider, 0 to 1. */
  carried = 0;
  /** Metres climbed in the rising air of this place. */
  climbed = 0;
  /** Rising air at the current place, in metres per second. */
  updraft: (x: number, y: number, z: number) => number = () => 0;
  /** How awake the city is here, 0 to 1. Awake ground gives the glider a gust at the start. */
  awake: (x: number, z: number) => number = () => 0;
  /** True where a trellis or an overgrown wall can be climbed. */
  ladder: (x: number, y: number, z: number, yaw: number) => boolean = () => false;

  private readonly physics: Physics;
  private readonly events: Partial<PlayerEvents>;
  private sinceGround = 0;
  private sinceJump = Infinity;
  private airTime = 0;
  /** Seconds since the wing has opened. */
  private opened = 0;
  private stride = 0;
  private safeTimer = 0;
  private swimTime = 0;
  /** True from the moment the head goes below the surface until it is above again. */
  diving = false;
  /** True in the water and while climbing out of it. */
  private dripping = false;
  private speed = 0;
  private climb = {
    time: 0,
    duration: 1,
    x: 0,
    y: 0,
    z: 0,
    fromX: 0,
    fromY: 0,
    fromZ: 0,
    /** Way back from the wall at first, to get around an edge that sticks out. */
    backX: 0,
    backZ: 0,
  };

  constructor(physics: Physics, events: Partial<PlayerEvents> = {}) {
    this.physics = physics;
    this.events = events;
  }

  teleport(x: number, y: number, z: number): void {
    this.physics.surround(x, z);
    this.physics.place(x, y, z);
    for (const point of [this.position, this.previous, this.safe]) {
      point.x = x;
      point.y = y;
      point.z = z;
    }
    this.velocity.x = this.velocity.y = this.velocity.z = 0;
    this.speed = 0;
    this.airTime = 0;
    this.gustTime = 0;
    this.gustReady = this.petalsReady = true;
    this.swing = this.windUp = 0;
    this.dripping = this.floating = this.flung = false;
    this.rope = undefined;
    this.setMode('walk');
  }

  /** A push for the glider. It may exceed the normal top speed for a moment. */
  boost(speed: number): void {
    this.speed = Math.min(glide.max * 1.15, this.speed + speed);
    this.sinceBoost = 0;
  }

  /** Carries the player along a path, for example in a glass lift. */
  carry(path: readonly { x: number; y: number; z: number }[], duration: number): void {
    this.route = path;
    this.routeTime = 0;
    this.routeDuration = duration;
    this.velocity.x = this.velocity.y = this.velocity.z = 0;
    this.speed = 0;
    this.lean = 0;
    this.grounded = false;
    this.setMode('lift');
  }

  /** Starts softly, runs fast in the middle and arrives softly. */
  private stepLift(delta: number): void {
    this.routeTime = Math.min(this.routeDuration, this.routeTime + delta);
    const t = this.routeTime / this.routeDuration;
    const eased = t * t * t * (t * (t * 6 - 15) + 10);
    const { route, position } = this;
    let total = 0;
    for (let i = 1; i < route.length; i++) total += distance3(route[i - 1]!, route[i]!);
    let rest = eased * total;
    for (let i = 1; i < route.length; i++) {
      const from = route[i - 1]!;
      const to = route[i]!;
      const length = distance3(from, to);
      if (rest > length && i < route.length - 1) {
        rest -= length;
        continue;
      }
      const share = clamp(rest / (length || 1), 0, 1);
      position.x = lerp(from.x, to.x, share);
      position.y = lerp(from.y, to.y, share);
      position.z = lerp(from.z, to.z, share);
      break;
    }
    if (t < 1) return;
    this.teleport(position.x, position.y, position.z);
  }

  /** Moves the player along with a tram or an airship. */
  shift(x: number, y: number, z: number): void {
    this.lifted += y;
    for (const point of [this.position, this.previous]) {
      point.x += x;
      point.y += y;
      point.z += z;
    }
    const { position } = this;
    this.physics.place(position.x, position.y, position.z);
  }

  get groundSpeed(): number {
    return Math.hypot(this.velocity.x, this.velocity.z);
  }

  /** Multiplies a value once the player has a skill. */
  private gift(skill: SkillId, factor: number): number {
    return this.skills.has(skill) ? factor : 1;
  }

  private isClimbing(): boolean {
    return this.mode === 'climb';
  }

  private setMode(mode: Mode): void {
    if (this.mode === mode) return;
    this.mode = mode;
    if (mode !== 'swim') this.diving = false;
    if (mode !== 'ride') this.windUp = 0;
    if (mode !== 'glide') this.folded = false;
    this.events.mode?.(mode);
  }

  step(delta: number, intent: Intent, yaw: number, pitch: number): void {
    const { position, previous } = this;
    previous.x = position.x;
    previous.y = position.y;
    previous.z = position.z;
    this.hoisted = this.mode === 'lift';
    this.sinceJump = intent.jump ? 0 : this.sinceJump + delta;
    if (this.mode !== 'glide') this.carried = this.climbed = 0;
    if (this.cabin?.step(delta, intent, yaw)) return;

    for (const whirl of this.whirls) whirl.age += delta;
    if (this.whirls[0] && this.whirls[0].age > MOVES.petals.life) this.whirls.shift();
    if (intent.reach) this.reach(yaw, pitch);
    if (this.rope) {
      this.stepRope(delta, intent, this.rope);
      return;
    }
    if (this.mode === 'climb') {
      this.stepClimb(delta);
      return;
    }
    if (this.mode === 'lift') {
      this.stepLift(delta);
      return;
    }
    if (intent.bicycle) this.toggleBicycle(yaw);
    if (this.mode === 'ride') this.stepRide(delta, intent, yaw);
    else if (this.mode === 'glide') this.stepGlide(delta, intent, yaw, pitch);
    else if (this.mode === 'swim') this.stepSwim(delta, intent, yaw, pitch);
    else this.stepWalk(delta, intent, yaw);
    // Reaching the top of a trellis starts a climb in the middle of the step.
    if (this.isClimbing()) return;

    this.physics.setSnap(this.velocity.y <= 0 && this.mode !== 'glide' && this.mode !== 'swim');
    const { velocity } = this;
    // Pressing down hard would keep the body from getting over low edges.
    if (this.grounded && this.mode !== 'glide') velocity.y = Math.max(velocity.y, -0.5);
    const fall = velocity.y;
    this.physics.move(velocity.x * delta, velocity.y * delta, velocity.z * delta);
    const { movement } = this.physics;
    position.x += movement.x;
    position.y += movement.y;
    position.z += movement.z;
    this.physics.place(position.x, position.y, position.z);

    // Keep the real speed after collisions, so that walls stop the player instead of storing force.
    const blockedX = movement.x / delta;
    const blockedZ = movement.z / delta;
    if (Math.hypot(blockedX, blockedZ) < this.groundSpeed * 0.9) {
      velocity.x = blockedX;
      velocity.z = blockedZ;
      this.speed = Math.min(this.speed, Math.hypot(blockedX, blockedZ) + 1);
    }
    if (movement.y > fall * delta + 1e-4 && fall < 0) velocity.y = Math.max(fall, -2);
    if (fall > 0 && movement.y < fall * delta * 0.5) velocity.y = 0;

    this.floating = this.floats(intent);
    if (this.floating) this.stepLilies(delta);
    this.updateGround(delta, fall);
    if (this.mode === 'walk' && !this.grounded && intent.moveZ > 0.3) this.tryClimb(yaw);
    this.keepSafe(delta);
    this.physics.surround(position.x, position.z);
  }

  private updateGround(delta: number, fall: number): void {
    if (this.mode === 'swim') {
      this.grounded = false;
      this.airTime = 0;
      this.sinceGround = Infinity;
      this.stride += this.groundSpeed * delta;
      if (this.stride > 2.6) {
        this.stride = 0;
        this.events.stroke?.();
      }
      // The bed rises towards a flat shore.
      if (this.diving) return;
      if (!this.physics.grounded || (this.position.y < swim.end && !this.rises())) return;
      this.setMode('walk');
    } else if (
      this.position.y < swim.start &&
      this.velocity.y <= 0 &&
      !(this.physics.grounded && this.mode === 'walk' && this.rises())
    ) {
      this.startSwim();
    }
    if (this.mode === 'swim') return;
    const wasGrounded = this.grounded;
    this.grounded = (this.physics.grounded || this.floating) && fall <= 0.01;
    if (this.grounded) {
      this.petalsReady = true;
      this.flung = false;
      if (!wasGrounded && this.airTime > 0.12) this.events.land?.(-fall);
      if (this.mode === 'glide') this.setMode('walk');
      this.sinceGround = 0;
      this.airTime = 0;
      this.gustReady = true;
      // Whoever stands in the water may climb out as well.
      this.dripping = this.position.y < 0.1;
      this.stride += this.groundSpeed * delta;
      if (this.mode === 'walk' && this.stride > 2.1 + this.groundSpeed * 0.08) {
        this.stride = 0;
        // Pads have a sound of their own.
        if (!this.floating) this.events.step?.();
      }
    } else {
      this.sinceGround += delta;
      this.airTime += delta;
    }
  }

  /** Throws the player straight up from a stone flower. */
  launch(height: number, flower: Place = this.position): void {
    const { velocity } = this;
    velocity.y = throwSpeed(height, walk.gravity);
    velocity.x *= 0.3;
    velocity.z *= 0.3;
    this.fly();
    this.events.move?.('catapult', flower);
  }

  /** Free metres above the head, up to a limit. */
  headroom(limit: number): number {
    const { x, y, z } = this.position;
    return this.physics.ray(x, y + BODY.height, z, 0, 1, 0, limit) ?? limit;
  }

  /** In the air at once. The next press of the key for jumping opens the wing. */
  private fly(): void {
    this.flung = true;
    this.grounded = this.floating = this.dripping = false;
    this.sinceGround = this.sinceJump = Infinity;
    this.airTime = 0.2;
    this.setMode('walk');
  }

  /** The edge that a vine would catch now. */
  edge(yaw: number, pitch: number): Place | undefined {
    const free = this.mode === 'walk' || this.mode === 'glide' || this.mode === 'ride';
    if (!free || this.rope || !this.skills.has('vine') || this.cabin?.inside) return undefined;
    return findEdge(this.physics, this.position, yaw, pitch);
  }

  private reach(yaw: number, pitch: number): void {
    if (this.rope || !this.skills.has('vine')) return;
    const edge = this.edge(yaw, pitch);
    if (!edge) {
      this.events.noEdge?.();
      return;
    }
    this.rope = new VineRide(this.position, edge);
    this.speed = 0;
    this.lean = 0;
    this.grounded = false;
    this.setMode('climb');
    this.events.move?.('vine', edge);
  }

  private stepRope(delta: number, intent: Intent, rope: VineRide): void {
    const { position, previous, velocity } = this;
    const arrived = rope.step(delta, position);
    this.physics.place(position.x, position.y, position.z);
    this.physics.surround(position.x, position.z);
    velocity.x = (position.x - previous.x) / delta;
    velocity.y = (position.y - previous.y) / delta;
    velocity.z = (position.z - previous.z) / delta;
    const hanging = rope.time > MOVES.vine.throw;
    if (!arrived && !(hanging && intent.jump)) return;
    this.rope = undefined;
    this.events.move?.('release', position);
    this.fly();
    if (!arrived) {
      // Whoever lets go keeps the swing, and a little more.
      velocity.y = Math.max(velocity.y, 4) + 3;
      return;
    }
    velocity.x *= 0.3;
    velocity.z *= 0.3;
    velocity.y = 0;
    this.airTime = 0;
  }

  /** Whether lily pads carry the player at this moment. */
  private floats(intent: Intent): boolean {
    const { position, velocity, mode } = this;
    const { height, sink, run, ride: wheels } = MOVES.lilies;
    if (!this.skills.has('lilies') || !intent.sprint || velocity.y > 0) return false;
    if (mode !== 'walk' && mode !== 'ride') return false;
    if (this.groundSpeed < (mode === 'ride' ? wheels : run)) return false;
    if (Math.max(Math.abs(position.x), Math.abs(position.z)) > swim.limit) return false;
    // Nothing but water lies this low. Where the bed comes up, the feet walk on it.
    return position.y <= height && position.y > height - sink && !this.physics.grounded;
  }

  private stepLilies(delta: number): void {
    const { position, velocity } = this;
    velocity.y = 0;
    position.y = MOVES.lilies.height;
    this.physics.place(position.x, position.y, position.z);
    this.lilyWay += this.groundSpeed * delta;
    if (this.grounded && this.lilyWay < MOVES.lilies.gap) return;
    this.lilyWay = 0;
    const { x, z } = position;
    this.events.move?.('lily', { x: x + velocity.x * 0.09, y: 0, z: z + velocity.z * 0.09 });
  }

  /** Calls a whirl of petals below the wing. False if there is none left in this flight. */
  callPetals(): boolean {
    if (this.mode !== 'glide' || !this.petalsReady || !this.skills.has('petals')) return false;
    const { petals } = MOVES;
    const { position, velocity } = this;
    this.petalsReady = false;
    this.gustTime = petals.time;
    this.gustRise = petals.rise;
    this.speed = Math.max(this.speed, petals.speed);
    const ahead = { x: position.x + velocity.x, y: position.y, z: position.z + velocity.z };
    this.whirls.push(new PetalWhirl(ahead));
    this.events.move?.('petals', ahead);
    return true;
  }

  /** Rising air at a place, from the city or from petals. */
  private airAt(x: number, y: number, z: number): number {
    return this.whirls.reduce(
      (most, whirl) => Math.max(most, whirl.at(x, y, z)),
      this.updraft(x, y, z),
    );
  }

  private jump(speed: number): boolean {
    if (this.sinceJump > walk.buffer || this.sinceGround > walk.coyote) return false;
    this.velocity.y = speed;
    this.sinceJump = Infinity;
    this.sinceGround = Infinity;
    this.grounded = false;
    this.jumps++;
    this.events.jump?.();
    return true;
  }

  private stepWalk(delta: number, intent: Intent, yaw: number): void {
    const { velocity } = this;
    // Wading is slower the deeper the water is.
    const wade = 1 - 0.5 * clamp(-this.position.y / 1.1, 0, 1);
    const speed = (intent.sprint ? walk.sprint : walk.speed) * wade;
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const wantX = (intent.moveX * cos - intent.moveZ * sin) * speed;
    const wantZ = (-intent.moveX * sin - intent.moveZ * cos) * speed;
    const rate = (this.grounded ? walk.groundAcceleration : walk.airAcceleration) * delta;
    const dx = wantX - velocity.x;
    const dz = wantZ - velocity.z;
    const distance = Math.hypot(dx, dz);
    const share = distance > rate ? rate / distance : 1;
    // Keep the momentum of a glide or a ride while the player is still in the air.
    if (this.grounded || intent.moveX !== 0 || intent.moveZ !== 0) {
      velocity.x += dx * share;
      velocity.z += dz * share;
    }
    this.lean = lerp(this.lean, 0, 1 - Math.exp(-8 * delta));
    this.heading = yaw;
    const { x, y, z } = this.position;
    const rising = this.updraft(x, y, z);
    if (rising > 6) {
      // Water lifts and strong warm air carry the player even without the glider.
      velocity.y = lerp(velocity.y, rising, 1 - Math.exp(-3 * delta));
      this.sinceGround = 0;
      return;
    }
    const wet = this.dripping && intent.moveZ > 0 && this.bank(yaw);
    if (this.dripping && intent.moveZ > 0 && this.leaves(yaw)) return;
    if (
      wet ||
      (intent.moveZ !== 0 && this.ladder(x, y, z, yaw) && !(this.grounded && intent.moveZ < 0))
    ) {
      velocity.y = intent.moveZ * (intent.sprint ? 4.6 : 3.4) * this.gift('strokes', 1.45);
      velocity.x *= 0.4;
      velocity.z *= 0.4;
      this.sinceGround = 0;
      if (this.jump(walk.jump * this.gift('spring', 1.25))) return;
      if (intent.moveZ > 0) this.tryClimb(yaw);
      return;
    }
    if (this.jump(walk.jump * this.gift('spring', 1.25))) return;
    if (intent.jump && this.airTime > 0.16) {
      this.startGlide(yaw);
      return;
    }
    // Releasing the button early gives a shorter jump.
    if (velocity.y <= 0) this.flung = false;
    const short = velocity.y > 0 && !intent.jumpHeld && !this.flung;
    const gravity = short ? walk.gravity * 1.9 : walk.gravity;
    velocity.y = Math.max(-50, velocity.y - gravity * delta);
  }

  private startSwim(): void {
    const { velocity } = this;
    if (velocity.y < -2.5) this.events.splash?.();
    // The water stops a fall at once, so that the view stays above it.
    velocity.y = Math.max(velocity.y, -4);
    this.swimTime = this.stride = this.speed = 0;
    this.dripping = this.diving = false;
    this.setMode('swim');
  }

  private stepSwim(delta: number, intent: Intent, yaw: number, pitch: number): void {
    const { velocity, position } = this;
    this.sinceJump = Infinity;
    this.heading = yaw;
    this.lean = lerp(this.lean, 0, 1 - Math.exp(-5 * delta));
    if (!this.diving && intent.moveZ > 0 && pitch < swim.dive.pitch && this.deep()) {
      this.diving = true;
      this.events.dive?.(true);
    }
    const leave = !this.diving && intent.moveZ > 0 && this.bank(yaw);
    if (!this.diving && intent.moveZ > 0 && this.leaves(yaw)) return;
    if (leave || this.updraft(position.x, position.y, position.z) > 6) {
      this.dripping = leave;
      velocity.y = swim.climb;
      this.setMode('walk');
      return;
    }
    this.swimTime += delta;
    const dolphin = this.diving && intent.sprint && this.skills.has('dolphin');
    const speed =
      (intent.sprint ? swim.sprint : swim.speed) *
      this.gift('strokes', 1.45) *
      (dolphin ? MOVES.dolphin.speed : 1);
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const level = this.diving ? Math.cos(pitch) : 1;
    let wantX = (intent.moveX * cos - intent.moveZ * sin * level) * speed;
    let wantZ = (-intent.moveX * sin - intent.moveZ * cos * level) * speed;
    const out = Math.max(Math.abs(position.x), Math.abs(position.z)) - swim.limit;
    if (out > 0) {
      const push = (clamp(out / 25, 0, 1) * 6) / Math.hypot(position.x, position.z);
      wantX -= position.x * push;
      wantZ -= position.z * push;
    }
    const dx = wantX - velocity.x;
    const dz = wantZ - velocity.z;
    const share = Math.min(1, (swim.acceleration * delta) / (Math.hypot(dx, dz) || 1));
    velocity.x += dx * share;
    velocity.z += dz * share;
    const surface = swim.float + Math.sin(this.swimTime * 1.7) * 0.04;
    if (this.diving) {
      let rise = intent.moveZ * Math.sin(pitch) * speed;
      if (intent.jumpHeld) rise = swim.dive.up;
      else if (intent.moveZ === 0) rise = swim.dive.drift;
      velocity.y = lerp(velocity.y, rise, 1 - Math.exp(-4 * delta));
      if (position.y < surface || velocity.y <= 0) return;
      this.diving = false;
      if (dolphin && velocity.y > MOVES.dolphin.enough) {
        this.leaveWater(yaw);
        return;
      }
      this.events.dive?.(false);
    }
    if (intent.jump && intent.sprint && intent.moveZ > 0 && this.skills.has('lilies')) {
      this.leaveWater(yaw, MOVES.lilies.hop);
      return;
    }
    const rise = clamp((surface - position.y) * 4, -2, 2.4);
    velocity.y = lerp(velocity.y, rise, 1 - Math.exp(-10 * delta));
  }

  /** Leaps out of the water like a dolphin, or hops onto the first lily pad. */
  private leaveWater(yaw: number, jump: number = MOVES.dolphin.jump): void {
    const { velocity } = this;
    const { onward } = MOVES.dolphin;
    const speed = Math.max(this.groundSpeed, onward);
    velocity.x = -Math.sin(yaw) * speed;
    velocity.z = -Math.cos(yaw) * speed;
    velocity.y = jump;
    this.fly();
    this.events.move?.('dolphin', this.position);
  }

  /** Whether there is room to dive here. */
  private deep(): boolean {
    const { x, y, z } = this.position;
    return this.physics.ray(x, y + 0.3, z, 0, -1, 0, 0.55) === null;
  }

  /** Whether the bed gets higher in the direction of the view. */
  private rises(): boolean {
    const { x, y, z } = this.position;
    const dx = -Math.sin(this.heading);
    const dz = -Math.cos(this.heading);
    return this.physics.ray(x, y + 0.3, z, dx, 0, dz, BODY.radius + 0.7) !== null;
  }

  /** Leaves the water when a wall is ahead, or a shore below an edge that is in the way. */
  private leaves(yaw: number): boolean {
    const { x, y, z } = this.position;
    const covered = (): boolean =>
      this.rises() && this.physics.ray(x, y + 1, z, 0, 1, 0, 1.2) !== null;
    return (this.bank(yaw) || covered()) && this.tryLeave(yaw);
  }

  /** Pulls the player out of the water onto the quay or the bank. */
  private tryLeave(yaw: number): boolean {
    const { x, y, z } = this.position;
    const { physics } = this;
    const dx = -Math.sin(yaw);
    const dz = -Math.cos(yaw);
    const top = y + swim.highest + 0.5;
    const level = (ahead: number): number | null => {
      const down = physics.ray(x + dx * ahead, top, z + dz * ahead, 0, -1, 0, swim.highest);
      return down === null ? null : top - down;
    };
    // Edges of quays stick out a little.
    const backX = -dx * 0.6;
    const backZ = -dz * 0.6;
    for (let ahead = 0.5; ahead < 3.2; ahead += 0.3) {
      const ledge = level(ahead);
      const behind = level(ahead + 0.35);
      if (ledge === null || behind === null || ledge - y < 0.5) continue;
      if (Math.abs(behind - ledge) > 0.3) continue;
      const free = ledge - y + BODY.height;
      if (physics.ray(x + backX, y + 1, z + backZ, 0, 1, 0, free) !== null) return false;
      this.climb = {
        time: 0,
        duration: walk.climbTime + (ledge - y) * 0.16,
        x: x + dx * ahead,
        y: ledge + 0.04,
        z: z + dz * ahead,
        fromX: x,
        fromY: y,
        fromZ: z,
        backX,
        backZ,
      };
      this.setMode('climb');
      return true;
    }
    return false;
  }

  /** Whether a steep bank or a wall is right ahead. */
  private bank(yaw: number): boolean {
    const { x, y, z } = this.position;
    const dx = -Math.sin(yaw);
    const dz = -Math.cos(yaw);
    const reach = BODY.radius + 0.4;
    const ahead = (up: number, far: number): number | null =>
      this.physics.ray(x, y + up, z, dx, 0, dz, far);
    if (ahead(1.1, reach) !== null) return true;
    const low = ahead(0.3, reach);
    if (low === null) return false;
    // On a gentle slope the second ray would get much further.
    const above = ahead(0.5, reach + 0.3);
    return above !== null && above - low < 0.17;
  }

  private startGlide(yaw: number): void {
    if (!this.gear.has('glider')) {
      this.sinceJump = Infinity;
      this.events.missing?.('glider');
      return;
    }
    const { velocity } = this;
    this.heading = yaw;
    this.speed = clamp(Math.max(this.groundSpeed, glide.launch), glide.min, glide.max);
    velocity.y = Math.max(velocity.y, -3);
    this.sinceJump = Infinity;
    this.gustTime = this.swing = 0;
    this.foldReady = false;
    this.gustRise = glide.gust.rise * this.gift('gust', 1.4);
    if (this.gustReady && this.awake(this.position.x, this.position.z) > 0.35) {
      this.gustTime = glide.gust.time;
      this.speed = Math.max(this.speed, glide.gust.speed);
      this.events.gust?.();
    }
    this.gustReady = false;
    this.opened = 0;
    this.setMode('glide');
  }

  private stepGlide(delta: number, intent: Intent, yaw: number, pitch: number): void {
    this.opened += delta;
    // Whoever presses the key twice to be sure should not fold the wing again.
    if (intent.jump && this.opened > glide.sure) {
      this.sinceJump = Infinity;
      this.setMode('walk');
      return;
    }
    const { velocity, position } = this;
    this.fold(delta, intent);
    const { falcon } = MOVES;
    const aim = clamp(pitch + 0.06, -1.05, 0.62);
    const dive = this.folded ? Math.min(aim, falcon.dive) : aim;
    const drag = this.folded ? falcon.drag : this.swing > 0 ? falcon.swingDrag : 1;
    const turn = Math.atan2(Math.sin(yaw - this.heading), Math.cos(yaw - this.heading));
    const agile = this.gift('turns', 1.5);
    const rate = clamp(turn * 3.2 * agile, -glide.turn * agile, glide.turn * agile);
    this.heading += rate * delta;
    this.lean = lerp(this.lean, rate * 0.24, 1 - Math.exp(-5 * delta));
    this.speed -= Math.sin(dive) * (this.folded ? falcon.pull : glide.lift) * delta;
    this.speed -= this.speed * this.speed * glide.drag * this.gift('wings', 0.8) * drag * delta;
    if (intent.moveZ > 0) this.speed += 1.4 * delta * intent.moveZ;
    // Nobody who looks at the horizon should fall out of the sky. Only looking up costs speed.
    if (intent.moveZ >= 0 && this.speed < glide.cruise)
      this.speed += (glide.cruise - this.speed) * (1 - smoothstep(0.04, 0.2, pitch)) * delta;
    if (intent.moveZ < 0) this.speed += 7 * delta * intent.moveZ;
    this.sinceBoost += delta;
    const usual = glide.max * (this.sinceBoost < 2 ? 1.15 : 1);
    const fast = this.folded ? 1 : clamp(this.swing, 0, 1);
    const top = lerp(usual, Math.max(usual, falcon.top), fast);
    this.speed = clamp(this.speed, glide.min * 0.6, top);
    const air = this.airAt(position.x, position.y, position.z);
    // Rising air keeps the wing flying, so that nobody falls out of it by looking up.
    const carried = clamp(air / 3, 0, 1);
    if (this.speed < glide.launch) this.speed += (glide.launch - this.speed) * carried * 2 * delta;
    // Too little speed means that the wing no longer carries.
    const stall = clamp((glide.min + 2 - this.speed) / 4, 0, 1) * (1 - carried);
    const flat = Math.cos(dive) * this.speed;
    const rise =
      Math.sin(dive) * this.speed * (1 - stall) -
      glide.sink * this.gift('wings', 0.45) -
      stall * 6 +
      air;
    const response = 1 - Math.exp(-6 * delta);
    const [pullX, pullZ] = this.pull(air);
    velocity.x = lerp(velocity.x, -Math.sin(this.heading) * flat + pullX, response);
    velocity.z = lerp(velocity.z, -Math.cos(this.heading) * flat + pullZ, response);
    this.gustTime = Math.max(0, this.gustTime - delta);
    velocity.y = lerp(velocity.y, this.gustTime > 0 ? this.gustRise : rise, response);

    this.carried = lerp(this.carried, clamp(air / 7, 0, 1), 1 - Math.exp(-3 * delta));
    this.sinceWarm = air > 1 ? 0 : this.sinceWarm + delta;
    // A wide circle may leave the warm air for a moment.
    if (this.sinceWarm > 2) this.climbed = 0;
    else if (air > 1) this.climbed += Math.max(0, velocity.y) * delta;
  }

  /** Folds the wing while the key for running is held, and opens it again. */
  private fold(delta: number, { sprint }: Intent): void {
    if (!sprint) this.foldReady = true;
    const folded = sprint && this.foldReady && this.skills.has('falcon');
    this.swing = Math.max(0, this.swing - delta);
    if (folded) this.foldedTime += delta;
    if (folded === this.folded) return;
    this.folded = folded;
    if (folded) {
      this.foldedTime = 0;
      this.gustTime = 0;
    } else this.swing = Math.min(MOVES.falcon.swing, this.foldedTime * 2.4);
    this.events.move?.(folded ? 'fold' : 'unfold', this.position);
  }

  /** Rising air draws the glider gently to its middle, where it is strongest. */
  private pull(air: number): readonly [x: number, z: number] {
    if (air <= 0) return [0, 0];
    const { x, y, z } = this.position;
    const { reach, strength } = glide.pull;
    const dx = this.airAt(x + reach, y, z) - this.airAt(x - reach, y, z);
    const dz = this.airAt(x, y, z + reach) - this.airAt(x, y, z - reach);
    const steep = Math.hypot(dx, dz);
    // Weaker in the middle, so that nobody is thrown from side to side.
    const share = steep > 0 ? (strength * Math.min(1, steep / 3)) / steep : 0;
    return [dx * share, dz * share];
  }

  private toggleBicycle(yaw: number): void {
    if (this.mode === 'ride') {
      this.setMode('walk');
    } else if (!this.gear.has('bicycle')) {
      this.events.missing?.('bicycle');
    } else if (this.mode === 'walk' && this.grounded) {
      this.heading = yaw;
      this.speed = this.groundSpeed;
      this.setMode('ride');
    }
  }

  private stepRide(delta: number, intent: Intent, yaw: number): void {
    const { velocity } = this;
    const top = (intent.sprint ? ride.sprint : ride.speed) * this.gift('wheels', 1.33);
    if (intent.moveZ > 0 && this.speed < top) {
      this.speed +=
        ride.acceleration *
        this.gift('wheels', 1.2) *
        intent.moveZ *
        (1 - (this.speed / top) ** 2 * 0.8) *
        delta;
    } else if (intent.moveZ < 0) {
      this.speed = Math.max(-2, this.speed + ride.brake * intent.moveZ * delta);
    } else {
      this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), 0.8 * delta);
    }
    if (this.grounded) {
      const slope = this.physics.movement.y / delta / Math.max(1, Math.abs(this.speed));
      this.speed -= clamp(slope, -0.4, 0.4) * 9.8 * delta;
      this.speed -= this.speed * ride.drag * delta * (this.speed > top ? 1.6 : 0.25);
    }
    const turn = Math.atan2(Math.sin(yaw - this.heading), Math.cos(yaw - this.heading));
    const agility = ride.turn / (1 + Math.abs(this.speed) * 0.05);
    const rate = clamp(turn * 5 - intent.moveX * 1.6, -agility, agility);
    // Whoever starts right at a wall can still turn away from it.
    const grip = clamp(Math.abs(this.speed) / 1.5, intent.moveZ === 0 ? 0 : 0.6, 1);
    this.heading += rate * grip * delta;
    this.lean = lerp(
      this.lean,
      clamp(rate * this.speed * 0.028, -0.5, 0.5),
      1 - Math.exp(-7 * delta),
    );
    velocity.x = -Math.sin(this.heading) * this.speed;
    velocity.z = -Math.cos(this.heading) * this.speed;
    this.clearWheel(delta, yaw);
    if (this.skills.has('leap') && this.wind(delta, intent)) return;
    if (this.jump(ride.hop * this.gift('spring', 1.2))) return;
    if (intent.jump && this.airTime > 0.2) {
      this.startGlide(yaw);
      return;
    }
    velocity.y = Math.max(-50, velocity.y - walk.gravity * delta);
  }

  /** Keeps the front of the bicycle out of walls. It still slips along them. */
  private clearWheel(delta: number, yaw: number): void {
    const { velocity, position } = this;
    // The bicycle is drawn in the direction of the view, which matters when it stands.
    const way = Math.abs(this.speed) < 1.5 ? yaw : this.heading;
    const [dx, dz] = [-Math.sin(way), -Math.cos(way)];
    const eye = { x: position.x, y: position.y + 1, z: position.z };
    const wall = this.physics.wall(eye, dx, dz, ride.length + 0.3 + Math.abs(this.speed) * delta);
    if (!wall || wall.facing < 0.1) return;
    // Measured at a right angle to the wall. Whoever rides along it needs less room.
    const room = (wall.far - ride.length) * wall.facing;
    const into = -(velocity.x * wall.nx + velocity.z * wall.nz);
    const most = Math.max(-1.6, room * 7);
    if (into <= most) return;
    velocity.x += wall.nx * (into - most);
    velocity.z += wall.nz * (into - most);
    // A wall right ahead stops the wheels, and one at the side only slows them down.
    this.speed *= Math.exp(-delta * (wall.facing > 0.8 ? 12 : 2.5 * wall.facing));
  }

  /** Winds the bicycle up while the key for jumping is held. True when it leaps. */
  private wind(delta: number, intent: Intent): boolean {
    const { leap } = MOVES;
    if (this.sinceGround > walk.coyote) {
      this.windUp = 0;
      return false;
    }
    if (intent.jumpHeld) {
      this.windUp = Math.min(1, this.windUp + delta / leap.windUp);
      this.sinceJump = Infinity;
      return false;
    }
    if (this.windUp === 0) return false;
    // A short press is still a small hop.
    const power = this.windUp ** 1.3;
    this.windUp = 0;
    this.velocity.y = lerp(ride.hop, leap.jump, power) * this.gift('spring', 1.12);
    this.sinceGround = Infinity;
    this.grounded = this.floating = false;
    this.jumps++;
    if (power > 0.3) this.events.move?.('leap', this.position);
    else this.events.jump?.();
    return true;
  }

  /** Pulls the player over an edge that is just too high to jump on. */
  private tryClimb(yaw: number): void {
    if (this.velocity.y > 5) return;
    const { x, y, z } = this.position;
    const dx = -Math.sin(yaw);
    const dz = -Math.cos(yaw);
    const reach = BODY.radius + 0.35;
    const wall = this.physics.ray(x, y + 0.9, z, dx, 0, dz, reach + 0.1);
    if (wall === null) return;
    const ahead = wall + 0.4;
    const top = y + walk.climb + 0.3;
    if (this.physics.ray(x, y + 1, z, 0, 1, 0, top - y - 1 + 0.4) !== null) return;
    if (this.physics.ray(x, top, z, dx, 0, dz, ahead + BODY.radius) !== null) return;
    const [climbX, climbZ] = [x + dx * ahead, z + dz * ahead];
    const down = this.physics.ray(climbX, top, climbZ, 0, -1, 0, walk.climb);
    if (down === null) return;
    const ledge = top - down;
    if (ledge - y < 0.5 || ledge - y > walk.climb) return;
    // Indoors the body wouldn't fit between a cupboard and the ceiling, and be stuck there.
    if (this.physics.ray(climbX, ledge + 0.1, climbZ, 0, 1, 0, BODY.height) !== null) return;
    this.climb = {
      time: 0,
      duration: walk.climbTime,
      backX: 0,
      backZ: 0,
      x: climbX,
      y: ledge + 0.04,
      z: climbZ,
      fromX: x,
      fromY: y,
      fromZ: z,
    };
    this.setMode('climb');
  }

  private stepClimb(delta: number): void {
    const { climb, position, velocity } = this;
    climb.time += delta;
    const t = Math.min(1, climb.time / climb.duration);
    const up = 1 - (1 - Math.min(1, t * 1.5)) ** 2;
    const over = clamp((t - 0.45) / 0.55, 0, 1);
    const back = Math.min(1, t * 5) * (1 - over);
    position.x = lerp(climb.fromX, climb.x, over) + climb.backX * back;
    position.y = lerp(climb.fromY, climb.y, up);
    position.z = lerp(climb.fromZ, climb.z, over) + climb.backZ * back;
    this.physics.place(position.x, position.y, position.z);
    if (t < 1) return;
    velocity.x *= 0.5;
    velocity.y = 0;
    velocity.z *= 0.5;
    this.airTime = 0;
    this.sinceGround = 0;
    this.setMode('walk');
  }

  /** Remembers dry ground and returns there from outside of the world. */
  private keepSafe(delta: number): void {
    const { position, safe } = this;
    this.safeTimer += delta;
    if (this.grounded && !this.riding && position.y > 0.4 && this.safeTimer > 0.5) {
      this.safeTimer = 0;
      safe.x = position.x;
      safe.y = position.y;
      safe.z = position.z;
    }
    const lost =
      !Number.isFinite(position.x + position.y + position.z) ||
      position.y < -40 ||
      (this.mode === 'swim' && Math.max(Math.abs(position.x), Math.abs(position.z)) > EDGE);
    if (lost) {
      const { x, y, z } = safe;
      this.events.rescue?.();
      this.teleport(x, y + 0.1, z);
    }
  }
}
