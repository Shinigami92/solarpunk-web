import {
  Color,
  Group,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  MeshStandardNodeMaterial,
  SphereGeometry,
  Vector2,
  type BufferGeometry,
} from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HALF, SITES, TERRAIN_HALF } from '../world/plan/layout.ts';
import type { CityPlan } from '../world/plan/plan.ts';
import { wing } from './kit.ts';
import { windDirection } from './wind.ts';

const MOST = 18;
const GAP = 190;
const MAST = 64;
const BLADE = 31;
/** Turns per second of a turbine at work, in radians. */
const SPEED = 1.05;
/** Metres per second at which the wind site wakes the others, a little slower than its light. */
const WAVE = 150;

/** The highest hills around the city, with some space between them. */
export function hillTops(plan: CityPlan): { x: number; y: number; z: number }[] {
  const places: { x: number; y: number; z: number }[] = [];
  const from = HALF + 24;
  const to = TERRAIN_HALF - 30;
  for (let x = -to; x <= to; x += 24) {
    for (let z = -to; z <= to; z += 24) {
      if (Math.max(Math.abs(x), Math.abs(z)) < from) continue;
      const y = plan.height.sample(x, z);
      if (y > 30) places.push({ x, y, z });
    }
  }
  places.sort((a, b) => b.y - a.y);
  const result: typeof places = [];
  for (const place of places) {
    if (result.length >= MOST) break;
    if (result.every(({ x, z }) => Math.hypot(x - place.x, z - place.z) > GAP)) result.push(place);
  }
  return result;
}

/** One geometry of several parts, with only the values that a plain material needs. */
function join(parts: readonly BufferGeometry[]): BufferGeometry {
  const flat = parts.map((part) => {
    const copy = part.index ? part.toNonIndexed() : part.clone();
    for (const name of Object.keys(copy.attributes)) {
      if (name !== 'position' && name !== 'normal') copy.deleteAttribute(name);
    }
    return copy;
  });
  const joined = mergeGeometries(flat);
  if (!joined) throw new Error('The parts of a turbine do not fit together.');
  return joined;
}

/** Wind turbines on the hills. They stand still until the wind site runs again. */
export class HillTurbines {
  readonly group = new Group();
  private readonly rotors: InstancedMesh;
  private readonly places: readonly { x: number; y: number; z: number }[];
  private readonly turn = new Matrix4();
  private readonly spin = new Matrix4();
  private readonly angles: number[];
  private readonly speeds: number[];
  private woken = 0;

  constructor(plan: CityPlan) {
    this.places = hillTops(plan);
    this.angles = this.places.map((_, i) => i * 1.7);
    this.speeds = this.places.map(() => 0);
    const material = new MeshStandardNodeMaterial({ color: 0xf3f1ea, roughness: 0.45 });
    const mast = new LatheGeometry(
      [
        [2.9, -6],
        [2.5, 0],
        [1.75, 9],
        [1.35, 26],
        [1.05, MAST - 3],
        [0.95, MAST],
      ].map(([r, y]) => new Vector2(r, y)),
      20,
    );
    const cabin = new SphereGeometry(1.7, 20, 14).scale(2.4, 1, 1).translate(0, MAST + 0.6, 0);
    const masts = new InstancedMesh(join([mast, cabin]), material, this.places.length);
    const blade = wing(
      BLADE,
      (t) => 2.9 * (1 - t) ** 0.6 * (0.4 + 0.6 * Math.min(1, t * 7)) + 0.24,
      (t) => 0.9 * (1 - t) ** 1.8 + 0.1,
      (t) => t * t * -1.6,
      0.2,
      18,
    ).rotateY(Math.PI / 2);
    const blades = [0, 1, 2].map((i) => blade.clone().rotateX((i / 3) * Math.PI * 2));
    const hub = new SphereGeometry(1.5, 20, 14).scale(1.4, 1, 1);
    this.rotors = new InstancedMesh(join([...blades, hub]), material, this.places.length);
    const color = new Color();
    this.places.forEach(({ x, y, z }, i) => {
      masts.setMatrixAt(i, this.face(x, y, z));
      this.rotors.setColorAt(i, color.set(i % 4 === 0 ? 0xffd9c4 : 0xffffff));
    });
    masts.frustumCulled = this.rotors.frustumCulled = false;
    this.group.add(masts, this.rotors);
    this.update(0, false);
  }

  /** Turns the front of a turbine, its +x side, into the wind. */
  private face(x: number, y: number, z: number): Matrix4 {
    const { x: wx, y: wz } = windDirection.value;
    return this.turn.makeRotationY(Math.atan2(wz, -wx)).setPosition(x, y, z);
  }

  /** The one at the wind site wakes the others, the nearest first. */
  update(delta: number, running: boolean): void {
    if (delta > 0 && !running) return;
    this.woken += delta;
    const { x: sx, z: sz } = SITES.find(({ id }) => id === 'wind')!;
    this.places.forEach(({ x, y, z }, i) => {
      const matrix = this.face(x, y, z);
      if (this.woken > Math.hypot(x - sx, z - sz) / WAVE) {
        const full = SPEED * (1 + (i % 5) * 0.06);
        this.speeds[i]! += (full - this.speeds[i]!) * (1 - Math.exp(-0.35 * delta));
      }
      this.angles[i]! += this.speeds[i]! * delta;
      this.spin.makeRotationX(this.angles[i]!);
      this.spin.setPosition(4.4, MAST + 0.6, 0);
      this.rotors.setMatrixAt(i, matrix.multiply(this.spin));
    });
    this.rotors.instanceMatrix.needsUpdate = true;
  }
}
