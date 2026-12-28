import { attribute, uniform } from 'three/tsl';
import {
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardNodeMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
  type BufferGeometry,
  type Material,
  type Node,
} from 'three/webgpu';
import { Shunting } from '../gameplay/puzzles.ts';
import type { Moving } from '../player/movers.ts';
import { clamp, smoothstep } from '../world/random.ts';
import { LIFT } from '../world/sites/common.ts';
import { DESKS, LEVER, PLAN, slotAt, TRACK, YARD } from '../world/sites/routes.ts';
import { BOARD } from '../world/sites/tram.ts';
import { NEAR_LAYER } from './layers.ts';
import {
  AXLES,
  boardGeometry,
  deskGeometry,
  pavingGeometry,
  REACH,
  tableGeometry,
  WHEEL,
  wagonGeometry,
  wagonMaterial,
  wheelGeometry,
} from './wagons.ts';

/** Height of the rails above the terrace. */
const RAILS = 0.061;
/** Radians per second of the turntable, and metres per second of a wagon. */
const TURN = 2.3;
const ROLL = 5;
/** Beyond these distances, wagons lose their details and then disappear. */
const FINE = 48;
const FAR = 340;
const ENGINE = Shunting.NAMES.length;
/** Half a turn makes no difference for the turntable. */
const nearest = (angle: number, from: number): number =>
  from + (angle - from) - Math.PI * Math.round((angle - from) / Math.PI);

interface Car {
  near: Mesh;
  far: Mesh;
  /** The track on which it stands, or undefined on the turntable. */
  track: number | undefined;
  /** Distance from the middle of the turntable. */
  r: number;
  /** Angle of its long side on the ground. */
  angle: number;
  /** How far the wheels have turned. */
  roll: number;
  body: Moving;
}

interface Move {
  wagon: number;
  track: number;
  /** Onto the turntable, or away from it. */
  pull: boolean;
  time: number;
  /** Where the turntable and the wagon were when the move began. */
  from?: { angle: number; r: number; way: number };
  rolls?: boolean;
}

/** The turntable of the tram stop with its wagons, and the picture of the finished train. */
export class ShuntingView {
  readonly group = new Group();
  /** The wagons as solid things for the player. */
  readonly bodies: Moving[];
  /** For the sounds: a wagon begins to roll for some seconds, or it stops. */
  onRoll: (place: Vector3, seconds: number) => void = () => {};
  /** `right` is true for a wagon that has come to the place where the train needs it. */
  onStop: (place: Vector3, touches: boolean, right: boolean) => void = () => {};
  private readonly yard: Shunting;
  private readonly place: Vector3;
  private readonly cars: Car[];
  private readonly wheels: InstancedMesh;
  private readonly table: Mesh;
  private readonly lamps: InstancedMesh;
  /** The picture of the train again, small, at each lever. */
  private readonly desks: InstancedMesh;
  private readonly power = new Float32Array(5 * 3);
  private readonly queue: Move[] = [];
  private readonly lit = uniform(0);
  private known: number[] = [];
  private angle = TRACK(Shunting.EXIT);
  /** 1 when the train is coupled. */
  private coupled = 0;
  private readonly matrix = new Matrix4();
  private readonly own = new Matrix4();
  private readonly spot = new Vector3();
  private readonly turn = new Quaternion();
  private readonly size = new Vector3(1, 1, 1);

  /** `place` is the middle of the site on the ground. */
  constructor(yard: Shunting, place: Vector3) {
    this.yard = yard;
    this.place = new Vector3(place.x, place.y + LIFT + RAILS, place.z);
    this.group.position.copy(this.place);
    const material = wagonMaterial(this.lit as unknown as Node<'float'>);
    const wire = YARD.wire - RAILS;
    this.cars = Array.from({ length: ENGINE + 1 }, (_, which) => ({
      near: this.add(wagonGeometry(which, true, wire), material),
      far: this.add(wagonGeometry(which, false, wire), material),
      track: undefined,
      r: 0,
      angle: 0,
      roll: 0,
      body: {
        kind: 'wagon',
        x: 0,
        y: this.place.y,
        z: 0,
        angle: 0,
        length: REACH * 2,
        width: 1.44,
      },
    }));
    this.bodies = this.cars.map(({ body }) => body);
    this.wheels = new InstancedMesh(wheelGeometry(), material, this.cars.length * AXLES.length);
    this.wheels.castShadow = this.wheels.receiveShadow = true;
    this.wheels.frustumCulled = false;
    this.wheels.layers.set(NEAR_LAYER);
    this.table = this.add(tableGeometry(YARD.table, YARD.gauge), material);
    const board = this.add(boardGeometry(BOARD.half - 0.03, BOARD.high - 0.04), material);
    const [bx, bz] = [Math.cos(PLAN.angle) * PLAN.r, Math.sin(PLAN.angle) * PLAN.r];
    board.position.set(bx, BOARD.low + 0.02 - RAILS, bz);
    board.rotation.y = -PLAN.angle;
    const exit = TRACK(Shunting.EXIT);
    const paving = this.add(
      pavingGeometry(
        Shunting.NAMES.map((_, i) => {
          const r = slotAt(Shunting.EXIT, i);
          const [c, s] = [Math.cos(exit), Math.sin(exit)];
          return { x: c * r + s * 1.62, z: s * r - c * 1.62, outward: exit };
        }),
        // From each lever to its own track
        DESKS.map((_, i) => {
          const angle = TRACK(i) + 0.285;
          const [c, s] = [Math.cos(angle), Math.sin(angle)];
          return { x: c * LEVER, z: s * LEVER, toward: [s, -c] as const };
        }),
      ),
      material,
    );
    paving.position.y = -RAILS + 0.004;
    paving.castShadow = false;
    this.lamps = this.createLamps(bx, bz);
    this.desks = new InstancedMesh(deskGeometry(), material, DESKS.length);
    DESKS.forEach(({ x, z, angle }, i) =>
      this.desks.setMatrixAt(i, this.matrix.makeRotationY(-angle).setPosition(x, 0.025 - RAILS, z)),
    );
    this.desks.castShadow = this.desks.receiveShadow = true;
    this.desks.layers.set(NEAR_LAYER);
    this.group.add(this.wheels, this.lamps, this.desks);
    this.settle();
    this.update(0, 0, false);
  }

  private add(geometry: BufferGeometry, material: Material): Mesh {
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.layers.set(NEAR_LAYER);
    this.group.add(mesh);
    return mesh;
  }

  /** One lamp below each vehicle on the board. It shines when that one stands where it belongs. */
  private createLamps(x: number, z: number): InstancedMesh {
    const geometry = new SphereGeometry(0.075, 14, 10);
    geometry.setAttribute('power', new InstancedBufferAttribute(this.power, 3));
    const material = new MeshStandardNodeMaterial({ color: 0x18221f, roughness: 0.35 });
    material.emissiveNode = attribute<'vec3'>('power', 'vec3').mul(5);
    const mesh = new InstancedMesh(geometry, material, ENGINE + 1);
    const step = (BOARD.half * 2 - 0.18) / 5;
    for (let k = 0; k <= ENGINE; k++) {
      const side = -BOARD.half + 0.09 + step * (k + 0.5);
      mesh.setMatrixAt(
        k,
        this.matrix.makeTranslation(
          x - Math.sin(PLAN.angle) * side,
          BOARD.low - 0.11 - RAILS,
          z + Math.cos(PLAN.angle) * side,
        ),
      );
    }
    mesh.layers.set(NEAR_LAYER);
    return mesh;
  }

  private get exit(): number[] {
    return this.yard.tracks[Shunting.EXIT]!;
  }

  /** Puts everything where the rules have it, without any movement. */
  settle(): void {
    const { yard, cars, queue } = this;
    queue.length = 0;
    this.angle = nearest(TRACK(yard.facing), this.angle);
    yard.tracks.forEach((wagons, track) =>
      wagons.forEach((wagon, i) =>
        Object.assign(cars[wagon]!, { track, r: slotAt(track, i), angle: TRACK(track) }),
      ),
    );
    if (yard.table !== undefined)
      Object.assign(cars[yard.table]!, { track: undefined, r: 0, angle: this.angle });
    Object.assign(cars[ENGINE]!, {
      track: Shunting.EXIT,
      r: YARD.engine,
      angle: TRACK(Shunting.EXIT),
    });
    this.coupled = yard.solved ? 1 : 0;
    this.lit.value = this.coupled;
    this.known = yard.places;
  }

  /** Finds out what has happened since the last frame. */
  private notice(): void {
    const { yard, known } = this;
    const places = yard.places;
    const moved = places.flatMap((place, wagon) => (place === known[wagon] ? [] : [wagon]));
    if (moved.length === 0) return;
    const [wagon] = moved as [number];
    const pull = yard.table === wagon;
    // A lever moves one wagon to the turntable or away from it. Everything else is a loaded game.
    if (moved.length > 1 || (!pull && known[wagon] !== Shunting.TABLE)) this.settle();
    else this.queue.push({ wagon, track: yard.facing, pull, time: 0 });
    this.known = places;
  }

  /** Goes on with the first move. The turntable comes first, then the wagon rolls. */
  private play(delta: number): void {
    const move = this.queue[0];
    if (!move) return;
    const { wagon, track, pull } = move;
    const car = this.cars[wagon]!;
    const goal = nearest(TRACK(track), this.angle);
    const from = (move.from ??= { angle: this.angle, r: car.r, way: goal });
    // Whoever is faster than the wagons doesn't have to wait for them.
    move.time += delta * (1 + 1.2 * (this.queue.length - 1));
    const turning = Math.abs(from.way - from.angle) / TURN + 0.12;
    const before = this.angle;
    this.angle = from.angle + (from.way - from.angle) * smoothstep(0, turning, move.time);
    if (!pull) car.angle += this.angle - before;
    const to = pull ? 0 : this.slotOf(wagon, track);
    const rolling = Math.abs(to - from.r) / ROLL + 0.45;
    const t = clamp((move.time - turning) / rolling, 0, 1);
    if (t === 0) return;
    if (!move.rolls) {
      move.rolls = true;
      this.onRoll(this.whereIs(wagon), rolling);
    }
    const r = from.r + (to - from.r) * smoothstep(0, 1, t);
    // Wagons may have turned around, then their wheels roll the other way.
    const facing = Math.cos(car.angle - TRACK(track)) < 0 ? -1 : 1;
    car.roll += ((r - car.r) / WHEEL) * facing;
    car.r = r;
    car.track = track;
    if (t < 1) return;
    this.onStop(this.whereIs(wagon), !pull, !pull && this.exit[wagon] === wagon);
    if (pull) car.track = undefined;
    this.queue.shift();
  }

  private whereIs(wagon: number): Vector3 {
    const { x, z } = this.bodies[wagon]!;
    return new Vector3(x, this.place.y, z);
  }

  /** Where a wagon has to stop. It may have left again already while others still roll. */
  private slotOf(wagon: number, track: number): number {
    const others = this.cars.filter(
      (car, i) => i !== wagon && i !== ENGINE && car.track === track,
    ).length;
    return slotAt(track, others);
  }

  /** `distance` is how far the player is away from the site. */
  update(delta: number, distance: number, awake: boolean): void {
    this.group.visible = distance < FAR;
    this.notice();
    this.play(delta);
    const { cars, yard, place, lit } = this;
    const done = awake && yard.solved && this.queue.length === 0;
    const step = delta / 1.6;
    this.coupled = clamp(this.coupled + (done ? step : -step), 0, 1);
    lit.value += ((done ? 1 : 0) - lit.value) * (1 - Math.exp(-1.6 * delta));
    const close = smoothstep(0, 1, this.coupled);
    this.table.rotation.y = Math.PI / 2 - this.angle;
    cars.forEach((car, i) => {
      const { near, far, body, r, track, angle, roll } = car;
      // The last wagons roll a little until all buffers touch.
      const gap = (YARD.pitch - REACH * 2) * (i + 1) + (YARD.engine - YARD.last[3] - YARD.pitch);
      const out = r + (i === ENGINE ? 0 : gap * close);
      const way = track === undefined ? angle : TRACK(track);
      const yaw = Math.PI / 2 - angle;
      this.matrix.compose(
        this.spot.set(Math.cos(way) * out, 0, Math.sin(way) * out),
        this.turn.setFromAxisAngle(UP, yaw),
        this.size,
      );
      for (const mesh of [near, far]) {
        mesh.position.copy(this.spot);
        mesh.quaternion.copy(this.turn);
      }
      near.visible = distance < FINE;
      far.visible = !near.visible;
      body.x = place.x + this.spot.x;
      body.z = place.z + this.spot.z;
      body.angle = yaw;
      AXLES.forEach((z, k) => {
        this.own.makeRotationX(roll + (out - r) / WHEEL + k).setPosition(0, WHEEL, z);
        this.wheels.setMatrixAt(i * AXLES.length + k, this.own.premultiply(this.matrix));
      });
    });
    this.wheels.visible = distance < FAR / 3;
    this.desks.visible = distance < FINE;
    this.wheels.instanceMatrix.needsUpdate = true;
    this.light();
  }

  private light(): void {
    // The lamps follow the picture that the player sees, not the wagon that still rolls.
    const { power, exit, queue, lamps } = this;
    for (let k = 0; k <= ENGINE; k++) {
      const wagon = k - 1;
      const right = k === 0 || (exit[wagon] === wagon && !queue.some((m) => m.wagon === wagon));
      power.set(right ? [0.08, 0.78, 0.65] : [0.05, 0.035, 0.02], k * 3);
    }
    lamps.geometry.getAttribute('power').needsUpdate = true;
  }
}

const UP = new Vector3(0, 1, 0);
