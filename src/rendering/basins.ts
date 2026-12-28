import {
  cameraPosition,
  float,
  fract,
  mix,
  normalWorld,
  normalize,
  positionLocal,
  positionWorld,
  sin,
  smoothstep,
  uniformArray,
  vec3,
  instanceIndex,
} from 'three/tsl';
import {
  CylinderGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  Matrix4,
  MeshStandardNodeMaterial,
  type Node,
  type Vector3,
} from 'three/webgpu';
import { Basins } from '../gameplay/puzzles.ts';
import { clamp } from '../world/random.ts';
import { BASINS, hubRoutes, waterRoutes } from '../world/sites/routes.ts';
import { COLUMN } from '../world/sites/water.ts';
import type { Currents } from './currents.ts';
import { windTime } from './wind.ts';

/** Parts of water per second. */
const SPEED = 2.6;
/** These channels carry water before the riddle is solved. */
const SUPPLY = new Set(['in', 'g0>b0']);

/** The water of the three basins, as columns in glass and as streams between them. */
export class BasinView {
  readonly group = new Group();
  private readonly basins: Basins;
  private readonly flows: Currents;
  private readonly water: InstancedMesh;
  private readonly shown: number[];
  /** 1 while the water of a column moves. */
  private readonly motion = [0, 0, 0];
  private readonly stir = uniformArray(this.motion, 'float');
  private readonly place: Vector3;
  private readonly matrix = new Matrix4();
  private state = '';

  constructor(basins: Basins, flows: Currents, place: Vector3) {
    this.basins = basins;
    this.flows = flows;
    this.place = place;
    this.shown = [...basins.levels];
    const { foot, part, radius } = COLUMN;
    this.water = new InstancedMesh(
      new CylinderGeometry(radius - 0.035, radius - 0.035, 1, 40, 1).translate(0, 0.5, 0),
      this.waterMaterial(),
      BASINS.length,
    );
    const glass = new InstancedMesh(
      new CylinderGeometry(radius, radius, 1, 40, 1, true).translate(0, 0.5, 0),
      glassMaterial(),
      BASINS.length,
    );
    glass.renderOrder = 2;
    BASINS.forEach(([x, z], i) => {
      const high = Basins.SIZES[i]! * part;
      glass.setMatrixAt(
        i,
        this.matrix.makeScale(1, high, 1).setPosition(place.x + x, place.y + foot, place.z + z),
      );
    });
    this.water.castShadow = true;
    this.group.add(this.water, glass);
    this.update(0, false);
  }

  private waterMaterial(): MeshStandardNodeMaterial {
    const material = new MeshStandardNodeMaterial({ roughness: 0.08 });
    const stir = this.stir.element(instanceIndex) as unknown as Node<'float'>;
    const { y } = positionWorld;
    const around = positionLocal.x.mul(5).add(positionLocal.z.mul(4));
    // Bands of light sink slowly through the water, and rise fast while it moves.
    const wave = sin(y.mul(5).add(around).add(windTime.mul(0.9)))
      .mul(sin(y.mul(3.1).sub(around.mul(0.7)).sub(windTime.mul(0.7))))
      .mul(0.5)
      .add(0.5);
    const rush = smoothstep(
      0.55,
      1,
      fract(y.mul(0.9).add(windTime.mul(1.4)).add(around.mul(0.05))),
    );
    const facing = normalize(cameraPosition.sub(positionWorld)).dot(normalWorld).abs();
    const deep = mix(vec3(0.03, 0.3, 0.36), vec3(0.1, 0.62, 0.62), facing);
    const top = smoothstep(0.9, 1, normalWorld.y);
    material.colorNode = mix(deep, vec3(0.45, 0.95, 0.92), top.mul(0.6));
    material.emissiveNode = vec3(0.12, 0.75, 0.74).mul(
      wave.mul(0.35).add(0.16).add(rush.mul(stir).mul(0.9)).add(top.mul(0.35)),
    );
    return material;
  }

  /** `solved` lets the water run through the whole site as soon as the last pour has ended. */
  update(delta: number, solved: boolean): void {
    const { basins, shown, motion, water, matrix, place, flows } = this;
    const { foot, part } = COLUMN;
    const ways = basins.levels.map((level, i) => {
      const off = level - shown[i]!;
      shown[i]! += clamp(off, -SPEED * delta, SPEED * delta);
      return Math.sign(off);
    });
    const moves = ways.some((way) => way !== 0);
    ways.forEach((way, i) => {
      motion[i]! += ((way ? 1 : 0) - motion[i]!) * (1 - Math.exp(-5 * delta));
      const [x, z] = BASINS[i]!;
      const high = Math.max(0.012, shown[i]! * part);
      water.setMatrixAt(
        i,
        matrix.makeScale(1, high, 1).setPosition(place.x + x, place.y + foot, place.z + z),
      );
    });
    water.instanceMatrix.needsUpdate = true;
    const state = `${ways.join()} ${basins.open} ${solved && !moves}`;
    if (state === this.state) return;
    this.state = state;
    const done = solved && !moves;
    for (const { id } of waterRoutes) flows.set(id, done || SUPPLY.has(id));
    for (let i = 0; i < 4; i++) flows.set(`g${i}`, done || i === 0);
    ways.forEach((way, i) => {
      flows.set(`b${i}`, done);
      flows.set(`out${i}`, way < 0 || basins.open === i);
      flows.set(`into${i}`, way > 0);
    });
    flows.set('hub', moves || basins.open !== undefined);
  }

  dispose(): void {
    for (const child of this.group.children as InstancedMesh[]) child.dispose();
  }
}

function glassMaterial(): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial({
    side: DoubleSide,
    transparent: true,
    depthWrite: false,
    roughness: 0.05,
  });
  const facing = normalize(cameraPosition.sub(positionWorld)).dot(normalWorld).abs();
  const rim = float(1).sub(facing).pow(2.5);
  material.colorNode = vec3(0.75, 0.95, 0.95);
  material.opacityNode = rim.mul(0.5).add(0.07);
  return material;
}

/** Lines between the basins and the pool in the middle, one for each direction. */
export function addHub(flows: Currents, tint: number, lift: number, look: 2): void {
  hubRoutes.forEach(({ points }, i) => {
    flows.ribbon(`out${i}`, points, 0.33, tint, { lift, look, seconds: 0.45 });
    flows.ribbon(`into${i}`, points.toReversed(), 0.33, tint, {
      lift,
      look,
      seconds: 0.45,
      after: 'hub',
    });
  });
}
