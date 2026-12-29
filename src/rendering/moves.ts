import {
  attribute,
  cameraProjectionMatrix,
  cameraViewMatrix,
  cos,
  float,
  fract,
  mix,
  positionGeometry,
  positionWorld,
  sin,
  smoothstep,
  step,
  uniform,
  uv,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardNodeMaterial,
  NodeMaterial,
  Quaternion,
  Vector3,
  type Camera,
  type Node,
} from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { arc, type Flight } from '../gameplay/seed-throw.ts';
import { MOVES, type Move } from '../player/moves.ts';
import type { Player } from '../player/player.ts';
import { clamp, lerp, Random, smoothstep as smooth } from '../world/random.ts';
import { facing, lightMaterial, softDot, sprites } from './effects.ts';

const TAU = Math.PI * 2;
type F = Node<'float'>;
type V3 = Node<'vec3'>;

interface Spot {
  x: number;
  y: number;
  z: number;
}

/** A surface from a grid of points, with colours. `at` gets shares from 0 to 1. */
function sheet(
  across: number,
  along: number,
  at: (u: number, v: number) => readonly [x: number, y: number, z: number],
  color: (u: number, v: number) => readonly [r: number, g: number, b: number],
): BufferGeometry {
  const position: number[] = [];
  const colors: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= along; j++) {
    for (let i = 0; i <= across; i++) {
      position.push(...at(i / across, j / along));
      colors.push(...color(i / across, j / along));
      if (i === across || j === along) continue;
      const a = j * (across + 1) + i;
      const b = a + across + 1;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

const blend = (
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  t: number,
): [number, number, number] => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

const PAD = 0.78;
/** Half of the angle of the cut in a lily pad. */
const CUT = 0.2;

/** A lily pad: round with a cut, bright veins and a rim that bends up. */
function padShape(): BufferGeometry {
  const angle = (u: number): number => CUT + u * (TAU - 2 * CUT);
  const top = sheet(
    40,
    6,
    (u, v) => {
      const a = angle(u);
      const wave = 1 + 0.02 * Math.sin(a * 5) + 0.012 * Math.sin(a * 11);
      const r = PAD * v * wave;
      const rim = smooth(0.86, 1, v) * (0.075 + 0.02 * Math.sin(a * 3));
      const vein = v > 0.1 && v < 0.9 ? 0.012 * Math.max(0, Math.cos(a * 9)) ** 8 : 0;
      return [Math.cos(a) * r, rim + vein, Math.sin(a) * r];
    },
    (u, v) => {
      const vein = Math.max(0, Math.cos(angle(u) * 9)) ** 10 * smooth(1, 0.55, v);
      const leaf = blend([0.2, 0.47, 0.11], [0.05, 0.27, 0.1], v);
      return blend(blend(leaf, [0.5, 0.72, 0.28], vein), [0.5, 0.14, 0.17], smooth(0.93, 1, v));
    },
  );
  return top;
}

/** A small water lily with two rings of petals. */
function lilyShape(): BufferGeometry {
  const petal = (turn: number, lift: number, length: number, inner: boolean): BufferGeometry =>
    sheet(
      4,
      6,
      (u, v) => {
        const side = (u - 0.5) * 2;
        const wide = 0.075 * Math.sin(Math.PI * Math.min(1, 0.12 + v * 0.88)) ** 0.8;
        const out = 0.03 + Math.cos(lift) * length * v;
        const up = Math.sin(lift) * length * v + 0.05 * v * v + side * side * 0.02;
        const [c, s] = [Math.cos(turn), Math.sin(turn)];
        return [c * out - s * side * wide, 0.05 + up, s * out + c * side * wide];
      },
      (_, v) =>
        blend(inner ? [1, 0.8, 0.62] : [1, 0.62, 0.7], inner ? [1, 0.95, 0.9] : [1, 0.9, 0.92], v),
    );
  const ring = (count: number, lift: number, length: number, inner: boolean): BufferGeometry[] =>
    Array.from({ length: count }, (_, i) =>
      petal(((i + (inner ? 0.5 : 0)) / count) * TAU, lift, length, inner),
    );
  const heart = sheet(
    10,
    5,
    (u, v) => {
      const a = u * TAU;
      const r = 0.045 * Math.sin(Math.PI * (0.5 + v * 0.5)) + 0.004;
      return [Math.cos(a) * r, 0.06 + v * 0.05, Math.sin(a) * r];
    },
    () => [1, 0.72, 0.16],
  );
  return mergeGeometries([...ring(9, 0.42, 0.25, false), ...ring(7, 0.95, 0.19, true), heart]);
}

/** A leaf along +z, slightly folded. */
function leafShape(): BufferGeometry {
  return sheet(
    4,
    6,
    (u, v) => {
      const side = (u - 0.5) * 2;
      const wide = 0.075 * Math.sin(Math.PI * v ** 0.7) + 0.002;
      return [side * wide, Math.abs(side) * wide * 0.45 - v * v * 0.05, v * 0.23];
    },
    (u, v) => blend([0.12, 0.36, 0.08], [0.42, 0.68, 0.2], v * 0.6 + Math.abs(u - 0.5) * 0.5),
  );
}

const PADS = 84;
/** Seconds that a pad stays, and that it needs to sink. */
const FLOATS = 2.7;
const SINKS = 0.9;

/** Lily pads that open below running feet and sink again behind them. */
class Lilies {
  readonly group = new Group();
  private readonly pads: InstancedMesh;
  private readonly flowers: InstancedMesh;
  private readonly spots = Array.from({ length: PADS }, () => ({
    x: 0,
    z: 0,
    turn: 0,
    size: 1,
    flower: false,
    age: Infinity,
  }));
  private next = 0;
  private left = false;
  private readonly random = new Random(4711);
  private readonly matrix = new Matrix4();
  private readonly place = new Vector3();
  private readonly turn = new Quaternion();
  private readonly size = new Vector3();
  private readonly up = new Vector3(0, 1, 0);

  constructor() {
    const leaf = new MeshStandardNodeMaterial({ roughness: 0.38, side: DoubleSide });
    leaf.vertexColors = true;
    // Fresh magic: the pads shine a little from inside.
    leaf.emissiveNode = attribute<'vec3'>('color', 'vec3').mul(0.14);
    const petal = new MeshStandardNodeMaterial({ roughness: 0.55, side: DoubleSide });
    petal.vertexColors = true;
    petal.emissiveNode = attribute<'vec3'>('color', 'vec3').mul(0.3);
    this.pads = new InstancedMesh(padShape(), leaf, PADS);
    this.flowers = new InstancedMesh(lilyShape(), petal, PADS);
    for (const mesh of [this.pads, this.flowers]) {
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      this.group.add(mesh);
    }
  }

  /** One pad below the feet, and a path that opens in front of the player. */
  open(x: number, z: number, way: { x: number; z: number }): void {
    const { random } = this;
    const speed = Math.hypot(way.x, way.z);
    const [dx, dz] = speed > 0.5 ? [way.x / speed, way.z / speed] : [0, 0];
    const lay = (ahead: number, side: number, size: number, flower: boolean): void => {
      const spot = this.spots[this.next++ % PADS]!;
      spot.x = x + dx * ahead - dz * side;
      spot.z = z + dz * ahead + dx * side;
      spot.turn = random.range(0, TAU);
      spot.size = size;
      spot.flower = flower;
      spot.age = 0;
    };
    lay(0, random.range(-0.12, 0.12), random.range(0.9, 1.1), false);
    if (speed <= 0.5) return;
    this.left = !this.left;
    const turn = this.left ? 1 : -1;
    lay(speed * 0.72, turn * random.range(0.1, 0.35), random.range(0.95, 1.2), false);
    lay(
      speed * random.range(0.6, 1),
      turn * random.range(1.1, 2.1),
      random.range(0.45, 0.85),
      true,
    );
  }

  update(delta: number): void {
    const { matrix, place, turn, size, up } = this;
    let pads = 0;
    let flowers = 0;
    for (const spot of this.spots) {
      spot.age += delta;
      if (spot.age > FLOATS + SINKS) continue;
      const open = Math.min(1, spot.age / 0.3);
      // A little too far, and back
      const grown = 1 + 2.2 * (open - 1) ** 3 + 1.2 * (open - 1) ** 2;
      const gone = smooth(FLOATS, FLOATS + SINKS, spot.age);
      const press = 0.03 * Math.sin(Math.min(1, spot.age / 0.45) * Math.PI);
      turn.setFromAxisAngle(up, spot.turn + spot.age * 0.05);
      const y = 0.055 - press - gone * 0.2 + Math.sin(spot.age * 2.3 + spot.turn) * 0.008;
      const scale = spot.size * grown * (1 - gone * 0.55);
      matrix.compose(place.set(spot.x, y, spot.z), turn, size.setScalar(scale));
      this.pads.setMatrixAt(pads++, matrix);
      const bud = smooth(0.18, 0.75, spot.age) * (1 - gone);
      if (!spot.flower || bud < 0.02) continue;
      const out = 0.42 * scale;
      place.set(
        spot.x + Math.cos(spot.turn + 2) * out,
        y + 0.01,
        spot.z + Math.sin(spot.turn + 2) * out,
      );
      matrix.compose(place, turn, size.set(bud, bud * (0.5 + bud * 0.5), bud));
      this.flowers.setMatrixAt(flowers++, matrix);
    }
    for (const [mesh, count] of [
      [this.pads, pads],
      [this.flowers, flowers],
    ] as const) {
      mesh.count = count;
      mesh.visible = count > 0;
      if (count > 0) mesh.instanceMatrix.needsUpdate = true;
    }
  }
}

const RINGS = 56;
const SIDES = 6;
const LEAVES = 46;
/** Seconds in which a vine that was let go falls apart. */
const WITHER = 0.75;

/** A vine of two strands between the hand of the player and an edge. */
class Vine {
  readonly group = new Group();
  private readonly strands: Mesh;
  private readonly leaves: InstancedMesh;
  private readonly position: BufferAttribute;
  private readonly normal: BufferAttribute;
  private readonly from = new Vector3();
  private readonly to = new Vector3();
  private readonly middle = new Vector3();
  private readonly point = new Vector3();
  private readonly along = new Vector3();
  private readonly side = new Vector3();
  private readonly top = new Vector3();
  private readonly out = new Vector3();
  private readonly matrix = new Matrix4();
  private readonly turn = new Quaternion();
  private readonly size = new Vector3();
  private readonly ahead = new Vector3(0, 0, 1);
  private age = Infinity;
  private released = 0;

  constructor() {
    const geometry = new BufferGeometry();
    const count = 2 * (RINGS + 1) * SIDES;
    this.position = new BufferAttribute(new Float32Array(count * 3), 3);
    this.normal = new BufferAttribute(new Float32Array(count * 3), 3);
    for (const values of [this.position, this.normal]) values.setUsage(DynamicDrawUsage);
    geometry.setAttribute('position', this.position);
    geometry.setAttribute('normal', this.normal);
    const index: number[] = [];
    for (let s = 0; s < 2; s++) {
      for (let i = 0; i < RINGS; i++) {
        for (let k = 0; k < SIDES; k++) {
          const at = (ring: number, corner: number): number =>
            (s * (RINGS + 1) + ring) * SIDES + (corner % SIDES);
          index.push(at(i, k), at(i, k + 1), at(i + 1, k));
          index.push(at(i, k + 1), at(i + 1, k + 1), at(i + 1, k));
        }
      }
    }
    geometry.setIndex(index);
    const bark = new MeshStandardNodeMaterial({ roughness: 0.62 });
    // Fibres that run along the vine, and knots where the leaves grow.
    const fibre = sin(positionWorld.dot(vec3(61, 23, 47)))
      .mul(0.5)
      .add(0.5);
    const knot = smoothstep(0.75, 1, sin(positionWorld.dot(vec3(5.1, 6.3, 4.7))));
    const green = mix(vec3(0.05, 0.16, 0.03), vec3(0.2, 0.4, 0.08), fibre);
    bark.colorNode = mix(green, vec3(0.34, 0.27, 0.1), knot.mul(0.7));
    bark.emissiveNode = bark.colorNode.mul(0.12);
    this.strands = new Mesh(geometry, bark);
    const leaf = new MeshStandardNodeMaterial({ roughness: 0.5, side: DoubleSide });
    leaf.vertexColors = true;
    leaf.emissiveNode = attribute<'vec3'>('color', 'vec3').mul(0.16);
    this.leaves = new InstancedMesh(leafShape(), leaf, LEAVES);
    this.leaves.instanceMatrix.setUsage(DynamicDrawUsage);
    for (const mesh of [this.strands, this.leaves]) {
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
  }

  catch(edge: Spot): void {
    this.to.set(edge.x, edge.y + 0.1, edge.z);
    this.age = this.released = 0;
  }

  /** `t` from the hand to the edge. The ends lie still, the middle swings. */
  private curve(t: number, target: Vector3): Vector3 {
    const { from, middle, to } = this;
    const [a, b, c] = [(1 - t) ** 2, 2 * t * (1 - t), t * t];
    return target.set(
      from.x * a + middle.x * b + to.x * c,
      from.y * a + middle.y * b + to.y * c,
      from.z * a + middle.z * b + to.z * c,
    );
  }

  update(delta: number, camera: Camera, holds: boolean): void {
    this.age += delta;
    if (!holds) this.released += delta;
    this.group.visible = this.age < 20 && this.released < WITHER;
    if (!this.group.visible) {
      this.age = Infinity;
      return;
    }
    const { from, to, middle, point, along, side, top, out, position, normal } = this;
    if (holds) from.set(0.26, -0.34, -0.5).applyMatrix4(camera.matrixWorld);
    const length = from.distanceTo(to);
    const fall = smooth(0, WITHER, this.released);
    const wave = Math.exp(-this.age * 7) * length * 0.12;
    middle.lerpVectors(from, to, 0.5);
    middle.y -= length * 0.05 + fall * 5 - Math.sin(this.age * 26) * wave;
    // The vine shoots out of the hand, and draws back into the edge when it is let go.
    const grown = Math.min(1, this.age / MOVES.vine.throw);
    const first = fall * 0.9;
    const thick = (1 - fall) * 0.0145;
    for (let s = 0; s < 2; s++) {
      for (let i = 0; i <= RINGS; i++) {
        const t = first + (i / RINGS) * (grown - first);
        this.curve(t, point);
        this.curve(Math.min(1, t + 0.01), along).sub(this.curve(Math.max(0, t - 0.01), out));
        along.normalize();
        side.set(-along.z, 0, along.x).normalize();
        top.crossVectors(along, side);
        const twist = t * length * 2.6 + s * Math.PI;
        const near = thick * (s === 0 ? 1 : 0.62) * (1 - 0.35 * t);
        point
          .addScaledVector(side, Math.cos(twist) * 0.017)
          .addScaledVector(top, Math.sin(twist) * 0.017);
        for (let k = 0; k < SIDES; k++) {
          const a = (k / SIDES) * TAU;
          const at = (s * (RINGS + 1) + i) * SIDES + k;
          out.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(top, Math.sin(a));
          position.setXYZ(
            at,
            point.x + out.x * near,
            point.y + out.y * near,
            point.z + out.z * near,
          );
          normal.setXYZ(at, out.x, out.y, out.z);
        }
      }
    }
    position.needsUpdate = normal.needsUpdate = true;
    const { matrix, turn, size, ahead, leaves } = this;
    let shown = 0;
    for (let i = 0; i < LEAVES; i++) {
      // Close to the eyes they would cover the view.
      const t = 0.05 + ((i + 0.5) / LEAVES) * 0.95;
      const born = smooth(t * MOVES.vine.throw, t * MOVES.vine.throw + 0.22, this.age);
      if (t > grown || born <= 0 || t * length < 1.2) continue;
      this.curve(t, point);
      this.curve(Math.min(1, t + 0.01), along).sub(this.curve(Math.max(0, t - 0.01), out));
      along.normalize();
      side.set(-along.z, 0, along.x).normalize();
      top.crossVectors(along, side);
      const a = i * 2.4;
      out
        .copy(side)
        .multiplyScalar(Math.cos(a))
        .addScaledVector(top, Math.sin(a))
        .addScaledVector(along, 0.45)
        .normalize();
      turn.setFromUnitVectors(ahead, out);
      // Leaves of a vine that was let go fall to the ground.
      const drop = this.released * this.released * (3 + (i % 5)) + fall * 0.2;
      point.y -= drop;
      point.x += Math.sin(i * 7.1) * fall * 1.2;
      point.z += Math.cos(i * 5.3) * fall * 1.2;
      const scale = born * (0.75 + 0.5 * ((i * 0.37) % 1)) * (1 - smooth(0.55, 1, fall));
      matrix.compose(point, turn, size.setScalar(scale));
      leaves.setMatrixAt(shown++, matrix);
    }
    leaves.count = shown;
    leaves.instanceMatrix.needsUpdate = true;
  }
}

/** The petals of a whirl: how far, how high and how long they turn, and how many there are. */
interface Whirl {
  mesh: Mesh;
  origin: { value: Vector3 };
  radius: { value: number };
  low: { value: number };
  high: { value: number };
  age: { value: number };
  life: { value: number };
  /** Turns the pink petals into green leaves. */
  green: { value: number };
  strength: { value: number };
}

/** Petals that turn around a column of rising air. */
function createWhirl(count: number, slot: number, size: number, dusk: F): Whirl {
  const origin = uniform(new Vector3(0, -100, 0));
  const radius = uniform(1);
  const low = uniform(0);
  const high = uniform(1);
  // Old enough to be invisible, but drawn once while the game loads, so that nothing stutters later.
  const age = uniform(98);
  const life = uniform(100);
  const green = uniform(0);
  const strength = uniform(1);
  const seed = attribute<'vec4'>('seed', 'vec4');
  const span = high.sub(low);
  const pace = seed.w.mul(5).add(7).div(span.max(3));
  const rise = fract(seed.y.add(age.mul(pace))).toVar();
  const angle = seed.x
    .mul(TAU)
    .add(age.mul(seed.w.mul(1.6).add(2.6)))
    .add(rise.mul(4));
  const wide = radius.mul(seed.z.sqrt().mul(0.7).add(0.3)).mul(rise.mul(0.5).add(0.55));
  const centre = origin.add(
    vec3(cos(angle).mul(wide), low.add(rise.mul(span)), sin(angle).mul(wide)),
  ) as unknown as V3;
  // The column fills from below.
  const born = smoothstep(0, 0.4, age.sub(rise.mul(span).mul(0.022)));
  const ends = smoothstep(0, 0.1, rise).mul(smoothstep(1, 0.75, rise));
  const shown = born
    .mul(ends)
    .mul(smoothstep(life, life.sub(1.1), age))
    .mul(strength);
  // Each petal tumbles: it turns in the picture and gets narrow again and again.
  const spin = age.mul(seed.z.mul(4).add(2)).add(seed.w.mul(40));
  const tumble = sin(age.mul(seed.x.mul(4).add(3)).add(seed.y.mul(30)));
  const p = positionGeometry.xy.mul(vec2(tumble.abs().mul(0.75).add(0.25), 1));
  const turned = vec2(
    p.x.mul(cos(spin)).sub(p.y.mul(sin(spin))),
    p.x.mul(sin(spin)).add(p.y.mul(cos(spin))),
  );
  const view = cameraViewMatrix.mul(vec4(centre, 1)) as unknown as Node<'vec4'>;
  const scale = seed.w.mul(0.6).add(0.7).mul(size).mul(shown);
  const material = new NodeMaterial();
  material.transparent = true;
  material.depthWrite = false;
  material.fog = false;
  material.vertexNode = cameraProjectionMatrix.mul(
    vec4(view.xyz.add(vec3(turned.mul(scale), 0)), 1),
  ) as unknown as Node<'vec4'>;
  // A drop with a notch, like the petal of a cherry tree
  const q = uv().sub(0.5).mul(2).toVar();
  const outline = float(1)
    .sub(q.y.mul(q.y))
    .mul(q.y.mul(0.32).add(0.62))
    .sub(
      smoothstep(0.62, 1, q.y)
        .mul(smoothstep(0.3, 0, q.x.abs()))
        .mul(0.3),
    );
  const shape = smoothstep(0.02, -0.06, q.x.abs().sub(outline));
  const kind = varying(seed.w);
  const pink = mix(vec3(0.9, 0.13, 0.32), vec3(1, 0.5, 0.62), q.y.mul(0.5).add(0.5));
  const gold = mix(vec3(1, 0.42, 0.1), vec3(1, 0.74, 0.32), q.y.mul(0.5).add(0.5));
  const leaf = mix(vec3(0.12, 0.4, 0.08), vec3(0.42, 0.7, 0.18), q.y.mul(0.5).add(0.5));
  const tint = mix(mix(pink, gold, step(0.62, kind)), leaf, step(kind, green));
  const light = varying(tumble.mul(0.16).add(0.95)).mul(mix(float(1), float(0.62), dusk));
  material.fragmentNode = vec4(tint.mul(light), shape.mul(varying(smoothstep(0, 0.2, shown))));
  const mesh = new Mesh(sprites(count, 311 + slot), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 21;
  return { mesh, origin, radius, low, high, age, life, green, strength };
}

interface WhirlSize {
  radius: number;
  low: number;
  high: number;
  life: number;
  green: number;
}

const SEEDS = 3;

/** A glowing seed with a tail of light, on its way to a stone flower. */
interface Comet {
  mesh: Mesh;
  from: { value: Vector3 };
  to: { value: Vector3 };
  up: { value: number };
  t: { value: number };
  flight: Flight | undefined;
}

function createComet(slot: number): Comet {
  const from = uniform(new Vector3(0, -100, 0));
  const to = uniform(new Vector3(0, -100, 1));
  const up = uniform(1);
  const t = uniform(0);
  const seed = attribute<'vec4'>('seed', 'vec4');
  // Most sparks are close to the seed, a few stay far behind.
  const lag = seed.w.pow(2.6).mul(0.34).toVar();
  const own = t.sub(lag).clamp(0, 1).toVar();
  const loose = seed.xyz.sub(0.5).mul(lag.mul(3).add(0.05));
  const centre = mix(from, to, own)
    .add(vec3(0, up.mul(4).mul(own).mul(own.oneMinus()), 0))
    .add(loose) as unknown as V3;
  const shown = smoothstep(0, 0.02, own)
    .mul(smoothstep(0.36, 0, lag))
    .mul(step(t, 0.999));
  const material = lightMaterial();
  material.vertexNode = facing(centre, shown.mul(smoothstep(0.2, 0, lag).mul(0.42).add(0.1)) as F);
  material.fragmentNode = vec4(
    mix(vec3(1, 0.62, 0.18), vec3(0.6, 1, 0.55), varying(lag.mul(3)))
      .mul(varying(shown))
      .mul(2.4)
      .mul(softDot()),
    1,
  );
  const mesh = new Mesh(sprites(70, 401 + slot), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 23;
  return { mesh, from, to, up, t, flight: undefined };
}

/** What the player sees of the moves from the skill tree. Nothing of it is drawn at other times. */
export class MoveView {
  readonly group = new Group();
  private readonly lilies = new Lilies();
  private readonly vine = new Vine();
  private readonly whirls: Whirl[];
  /** Leaves that turn around the bicycle while it winds up. */
  private readonly charge: Whirl;
  private readonly comets: Comet[];
  private readonly eye = new Vector3();
  /** Whirls that go along with the player. */
  private readonly follows: boolean[] = [];
  private next = 0;
  private nextSeed = 0;

  constructor(dusk: F) {
    this.whirls = [0, 1, 2].map((slot) => createWhirl(460, slot, 0.24, dusk));
    this.charge = createWhirl(90, 9, 0.07, dusk);
    this.comets = Array.from({ length: SEEDS }, (_, slot) => createComet(slot));
    this.group.add(this.lilies.group, this.vine.group, this.charge.mesh);
    this.group.add(...this.whirls.map(({ mesh }) => mesh), ...this.comets.map(({ mesh }) => mesh));
  }

  /** `follows` keeps the whirl around the player, so that it is in view in the middle of a flight. */
  private whirl(place: Spot, size: WhirlSize, follows = false): void {
    const slot = this.next++ % this.whirls.length;
    const whirl = this.whirls[slot]!;
    whirl.origin.value.set(place.x, place.y, place.z);
    whirl.radius.value = size.radius;
    whirl.low.value = size.low;
    whirl.high.value = size.high;
    whirl.life.value = size.life;
    whirl.green.value = size.green;
    whirl.age.value = 0;
    whirl.mesh.visible = true;
    this.follows[slot] = follows;
  }

  show(move: Move, place: Spot, way: { x: number; z: number }): void {
    const { petals, catapult } = MOVES;
    if (move === 'lily') this.lilies.open(place.x, place.z, way);
    else if (move === 'vine') this.vine.catch(place);
    else if (move === 'petals') {
      const { radius, low, high, life } = petals;
      this.whirl(place, { radius, low: -low, high, life, green: 0 });
      this.whirl(place, { radius: 7, low: -4, high: 7, life: 2.6, green: 0.08 }, true);
    } else if (move === 'catapult') {
      const high = catapult.height * 0.8;
      this.whirl(place, { radius: 2.4, low: 0, high, life: 3.4, green: 0.12 });
      this.whirl(place, { radius: 5.5, low: -3, high: 6, life: 2.4, green: 0.25 }, true);
    } else if (move === 'leap') {
      this.whirl(place, { radius: 2.6, low: 0, high: 5, life: 1.5, green: 0.55 });
    } else if (move === 'release') {
      this.whirl(place, { radius: 1.8, low: -0.4, high: 1.6, life: 1.2, green: 0.8 });
    }
  }

  throw(flight: Flight): void {
    const comet = this.comets[this.nextSeed++ % SEEDS]!;
    const [a, b, c] = [arc(flight, 0), arc(flight, 0.5), arc(flight, 1)];
    comet.from.value.set(a.x, a.y, a.z);
    comet.to.value.set(c.x, c.y, c.z);
    comet.up.value = b.y - (a.y + c.y) / 2;
    comet.t.value = 0;
    comet.flight = flight;
    comet.mesh.visible = true;
  }

  update(player: Player, camera: Camera, delta: number): void {
    this.lilies.update(delta);
    this.vine.update(delta, camera, player.rope !== undefined);
    this.whirls.forEach(({ age, life, mesh, origin }, i) => {
      age.value += delta;
      if (age.value > life.value) mesh.visible = false;
      if (!mesh.visible || !this.follows[i]) return;
      // They lag a little, which shows how fast the player is.
      const share = 1 - Math.exp(-9 * delta);
      origin.value.lerp(this.eye.copy(player.position), share);
    });
    const { charge } = this;
    const wound = clamp(player.windUp * 1.4 - 0.1, 0, 1);
    charge.mesh.visible = wound > 0;
    if (wound > 0) {
      const { x, y, z } = player.position;
      charge.origin.value.set(
        x - Math.sin(player.heading) * 0.9,
        y,
        z - Math.cos(player.heading) * 0.9,
      );
      charge.radius.value = 1.5 - wound * 0.5;
      charge.high.value = 0.5 + wound * 1.1;
      charge.green.value = 0.5;
      charge.strength.value = wound;
      charge.life.value = 1e6;
      charge.age.value =
        Math.max(1, charge.age.value > 90 ? 1 : charge.age.value) + delta * (0.6 + wound * 1.6);
    } else charge.age.value = 1;
    for (const comet of this.comets) {
      const { flight, mesh, t } = comet;
      t.value = flight ? flight.time / flight.duration : 1;
      if (!flight || t.value >= 1) mesh.visible = false;
    }
  }
}
