import { CONFIG } from '../config.ts';
import { clamp, lerp } from '../world/random.ts';
import type { Intent } from './input.ts';
import { BODY, type Physics } from './physics.ts';

export type Mode = 'walk' | 'ride' | 'glide' | 'climb' | 'lift';

export interface PlayerEvents {
  jump(): void;
  land(speed: number): void;
  step(): void;
  splash(): void;
  gust(): void;
  mode(mode: Mode): void;
}

const { walk, ride, glide } = CONFIG;
const WATER_DEPTH = -0.75;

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
  mode: Mode = 'walk';
  private route: readonly { x: number; y: number; z: number }[] = [];
  private routeTime = 0;
  private sinceBoost = Infinity;
  /** One gust per jump. It is ready again after touching the ground. */
  private gustReady = true;
  private gustTime = 0;
  private routeDuration = 1;
  grounded = false;
  /** Sideways tilt from cycling or gliding, for the camera and the bicycle. */
  lean = 0;
  heading = 0;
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
  private stride = 0;
  private safeTimer = 0;
  private speed = 0;
  private climb = { time: 0, x: 0, y: 0, z: 0, fromX: 0, fromY: 0, fromZ: 0 };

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
    this.gustReady = true;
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

  private isClimbing(): boolean {
    return this.mode === 'climb';
  }

  private setMode(mode: Mode): void {
    if (this.mode === mode) return;
    this.mode = mode;
    this.events.mode?.(mode);
  }

  step(delta: number, intent: Intent, yaw: number, pitch: number): void {
    const { position, previous } = this;
    previous.x = position.x;
    previous.y = position.y;
    previous.z = position.z;
    this.sinceJump = intent.jump ? 0 : this.sinceJump + delta;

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
    else this.stepWalk(delta, intent, yaw);
    // Reaching the top of a trellis starts a climb in the middle of the step.
    if (this.isClimbing()) return;

    this.physics.setSnap(this.velocity.y <= 0 && this.mode !== 'glide');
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

    this.updateGround(delta, fall);
    if (this.mode === 'walk' && !this.grounded && intent.moveZ > 0.3) this.tryClimb(yaw);
    this.keepSafe(delta);
    this.physics.surround(position.x, position.z);
  }

  private updateGround(delta: number, fall: number): void {
    const wasGrounded = this.grounded;
    this.grounded = this.physics.grounded && fall <= 0.01;
    if (this.grounded) {
      if (!wasGrounded && this.airTime > 0.12) this.events.land?.(-fall);
      if (this.mode === 'glide') this.setMode('walk');
      this.sinceGround = 0;
      this.airTime = 0;
      this.gustReady = true;
      this.stride += this.groundSpeed * delta;
      if (this.mode === 'walk' && this.stride > 2.1 + this.groundSpeed * 0.08) {
        this.stride = 0;
        this.events.step?.();
      }
    } else {
      this.sinceGround += delta;
      this.airTime += delta;
    }
  }

  private jump(speed: number): boolean {
    if (this.sinceJump > walk.buffer || this.sinceGround > walk.coyote) return false;
    this.velocity.y = speed;
    this.sinceJump = Infinity;
    this.sinceGround = Infinity;
    this.grounded = false;
    this.events.jump?.();
    return true;
  }

  private stepWalk(delta: number, intent: Intent, yaw: number): void {
    const { velocity } = this;
    const speed = intent.sprint ? walk.sprint : walk.speed;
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
    if (intent.moveZ !== 0 && this.ladder(x, y, z, yaw) && !(this.grounded && intent.moveZ < 0)) {
      velocity.y = intent.moveZ * (intent.sprint ? 4.6 : 3.4);
      velocity.x *= 0.4;
      velocity.z *= 0.4;
      this.sinceGround = 0;
      if (this.jump(walk.jump)) return;
      if (intent.moveZ > 0) this.tryClimb(yaw);
      return;
    }
    if (this.jump(walk.jump)) return;
    if (intent.jump && this.airTime > 0.16) {
      this.startGlide(yaw);
      return;
    }
    // Releasing the button early gives a shorter jump.
    const gravity = velocity.y > 0 && !intent.jumpHeld ? walk.gravity * 1.9 : walk.gravity;
    velocity.y = Math.max(-50, velocity.y - gravity * delta);
  }

  private startGlide(yaw: number): void {
    const { velocity } = this;
    this.heading = yaw;
    this.speed = clamp(Math.max(this.groundSpeed, glide.launch), glide.min, glide.max);
    velocity.y = Math.max(velocity.y, -3);
    this.sinceJump = Infinity;
    this.gustTime = 0;
    if (this.gustReady && this.awake(this.position.x, this.position.z) > 0.35) {
      this.gustTime = glide.gust.time;
      this.speed = Math.max(this.speed, glide.gust.speed);
      this.events.gust?.();
    }
    this.gustReady = false;
    this.setMode('glide');
  }

  private stepGlide(delta: number, intent: Intent, yaw: number, pitch: number): void {
    if (intent.jump) {
      this.sinceJump = Infinity;
      this.setMode('walk');
      return;
    }
    const { velocity, position } = this;
    const dive = clamp(pitch + 0.06, -1.05, 0.62);
    const turn = Math.atan2(Math.sin(yaw - this.heading), Math.cos(yaw - this.heading));
    const rate = clamp(turn * 3.2, -glide.turn, glide.turn);
    this.heading += rate * delta;
    this.lean = lerp(this.lean, rate * 0.24, 1 - Math.exp(-5 * delta));
    this.speed -= Math.sin(dive) * glide.lift * delta;
    this.speed -= this.speed * this.speed * glide.drag * delta;
    if (intent.moveZ > 0) this.speed += 1.4 * delta * intent.moveZ;
    if (intent.moveZ < 0) this.speed += 7 * delta * intent.moveZ;
    this.sinceBoost += delta;
    const top = glide.max * (this.sinceBoost < 2 ? 1.15 : 1);
    this.speed = clamp(this.speed, glide.min * 0.6, top);
    const air = this.updraft(position.x, position.y, position.z);
    // Rising air keeps the wing flying, so that nobody falls out of it by looking up.
    const carried = clamp(air / 3, 0, 1);
    if (this.speed < glide.launch) this.speed += (glide.launch - this.speed) * carried * 2 * delta;
    // Too little speed means that the wing no longer carries.
    const stall = clamp((glide.min + 2 - this.speed) / 4, 0, 1) * (1 - carried);
    const flat = Math.cos(dive) * this.speed;
    const rise = Math.sin(dive) * this.speed * (1 - stall) - glide.sink - stall * 6 + air;
    const response = 1 - Math.exp(-6 * delta);
    velocity.x = lerp(velocity.x, -Math.sin(this.heading) * flat, response);
    velocity.z = lerp(velocity.z, -Math.cos(this.heading) * flat, response);
    this.gustTime = Math.max(0, this.gustTime - delta);
    velocity.y = lerp(velocity.y, this.gustTime > 0 ? glide.gust.rise : rise, response);
  }

  private toggleBicycle(yaw: number): void {
    if (this.mode === 'ride') {
      this.setMode('walk');
    } else if (this.mode === 'walk' && this.grounded) {
      this.heading = yaw;
      this.speed = this.groundSpeed;
      this.setMode('ride');
    }
  }

  private stepRide(delta: number, intent: Intent, yaw: number): void {
    const { velocity } = this;
    const top = intent.sprint ? ride.sprint : ride.speed;
    if (intent.moveZ > 0 && this.speed < top) {
      this.speed += ride.acceleration * intent.moveZ * (1 - (this.speed / top) ** 2 * 0.8) * delta;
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
    const grip = clamp(Math.abs(this.speed) / 1.5, 0, 1);
    this.heading += rate * grip * delta;
    this.lean = lerp(
      this.lean,
      clamp(rate * this.speed * 0.028, -0.5, 0.5),
      1 - Math.exp(-7 * delta),
    );
    velocity.x = -Math.sin(this.heading) * this.speed;
    velocity.z = -Math.cos(this.heading) * this.speed;
    if (this.jump(ride.hop)) return;
    if (intent.jump && this.airTime > 0.2) {
      this.startGlide(yaw);
      return;
    }
    velocity.y = Math.max(-50, velocity.y - walk.gravity * delta);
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
    const down = this.physics.ray(x + dx * ahead, top, z + dz * ahead, 0, -1, 0, walk.climb);
    if (down === null) return;
    const ledge = top - down;
    if (ledge - y < 0.5 || ledge - y > walk.climb) return;
    this.climb = {
      time: 0,
      x: x + dx * ahead,
      y: ledge + 0.04,
      z: z + dz * ahead,
      fromX: x,
      fromY: y,
      fromZ: z,
    };
    this.setMode('climb');
  }

  private stepClimb(delta: number): void {
    const { climb, position, velocity } = this;
    climb.time += delta;
    const t = Math.min(1, climb.time / walk.climbTime);
    const up = 1 - (1 - Math.min(1, t * 1.5)) ** 2;
    const over = clamp((t - 0.45) / 0.55, 0, 1);
    position.x = lerp(climb.fromX, climb.x, over);
    position.y = lerp(climb.fromY, climb.y, up);
    position.z = lerp(climb.fromZ, climb.z, over);
    this.physics.place(position.x, position.y, position.z);
    if (t < 1) return;
    velocity.x *= 0.5;
    velocity.y = 0;
    velocity.z *= 0.5;
    this.airTime = 0;
    this.sinceGround = 0;
    this.setMode('walk');
  }

  /** Remembers dry ground and returns there from deep water or from below the world. */
  private keepSafe(delta: number): void {
    const { position, safe } = this;
    this.safeTimer += delta;
    if (this.grounded && !this.riding && position.y > 0.4 && this.safeTimer > 0.5) {
      this.safeTimer = 0;
      safe.x = position.x;
      safe.y = position.y;
      safe.z = position.z;
    }
    const lost = !Number.isFinite(position.x + position.y + position.z) || position.y < -40;
    if (lost || position.y < WATER_DEPTH) {
      const { x, y, z } = safe;
      this.events.splash?.();
      this.teleport(x, y + 0.1, z);
    }
  }
}
