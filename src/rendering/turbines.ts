import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  SphereGeometry,
  TorusGeometry,
  type BufferGeometry,
} from 'three/webgpu';
import { HALF, SITES, TERRAIN_HALF } from '../world/plan/layout.ts';
import type { CityPlan } from '../world/plan/plan.ts';
import { merged, turned, wing } from './kit.ts';
import { mixed, mixedMaterial } from './light-pieces.ts';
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

/** Lying ring around the mast. */
const ring = (r: number, tube: number, y: number, sides = 24): BufferGeometry =>
  new TorusGeometry(r, tube, 5, sides).rotateX(Math.PI / 2).translate(0, y, 0);

const circle = (count: number, part: () => BufferGeometry): BufferGeometry[] =>
  Array.from({ length: count }, (_, i) => part().rotateY(((i + 0.5) / count) * Math.PI * 2));

/** Shape that is turned around the axis of the rotor, from its back to its front. */
const lying = (profile: readonly (readonly [number, number])[], sides: number): BufferGeometry =>
  turned(profile, sides).rotateZ(-Math.PI / 2);

const WHITE = 0xf3f1ea;
const TEAL = 0x2f8a86;
const CORAL = 0xe8795c;

/** Mast with its foot, door, flanges and a gallery, and the cabin on top. */
function mast(): BufferGeometry {
  const radius = (y: number): number =>
    y < 9 ? 2.5 - (y / 9) * 0.75 : y < 26 ? 1.75 - ((y - 9) / 17) * 0.4 : 1.35 - (y - 26) * 0.0086;
  const gallery = MAST - 6;
  return mixed([
    [
      turned(
        [
          [2.9, -6],
          [2.5, 0],
          [1.75, 9],
          [1.35, 26],
          [1.05, MAST - 3],
          [0.95, MAST],
        ],
        20,
      ),
      // Bands of glaze, so that the mast has a scale from far away
      (_x, y) => (y > MAST - 14 && y < MAST - 2 ? 0xdfe6df : WHITE),
    ],
    [
      merged(
        // Round base of stone with two steps
        turned(
          [
            [4.4, -3],
            [4.4, 0.35],
            [4.25, 0.45],
            [3.5, 0.45],
            [3.5, 0.8],
            [3.35, 0.9],
            [2.3, 0.9],
          ],
          28,
        ),
      ),
      0xc9bda6,
    ],
    [
      merged(
        ring(radius(1.4) + 0.06, 0.16, 1.25),
        ring(1.42, 0.1, 22),
        ring(1.24, 0.09, 43),
        // Gallery below the cabin
        turned(
          [
            [1.05, gallery - 1.1],
            [2.1, gallery - 0.1],
            [2.15, gallery + 0.05],
            [1, gallery + 0.06],
          ],
          20,
        ),
        ring(2.08, 0.045, gallery + 1.1),
        ring(2.08, 0.03, gallery + 0.6),
        ...circle(10, () =>
          new CylinderGeometry(0.035, 0.035, 1.1, 5).translate(2.08, gallery + 0.55, 0),
        ),
      ),
      0xc9a56b,
      0.9,
    ],
    // Door with a round top on the side away from the wind
    [
      merged(
        new BoxGeometry(0.5, 2.1, 1.1).translate(-2.3, 1.95, 0),
        new CylinderGeometry(0.55, 0.55, 0.5, 18).rotateZ(Math.PI / 2).translate(-2.3, 3, 0),
      ),
      TEAL,
    ],
    [
      new TorusGeometry(0.62, 0.07, 6, 18, Math.PI).rotateY(Math.PI / 2).translate(-2.55, 3, 0),
      0xc9a56b,
      0.9,
    ],
    // Cabin: a drop that is open at the back, with fins that cool the machine
    [
      lying(
        [
          [0, -4.7],
          [0.7, -4.6],
          [1.25, -4.1],
          [1.6, -3],
          [1.75, -1.4],
          [1.72, 0.6],
          [1.55, 2],
          [1.3, 2.8],
          [1.1, 2.95],
        ],
        24,
      ).translate(0, MAST + 0.6, 0),
      WHITE,
    ],
    [
      merged(
        ...[-3.1, -2.7, -2.3, -1.9].map((x) =>
          new TorusGeometry(1.72 - Math.max(0, -2.2 - x) * 0.12, 0.09, 5, 14, Math.PI)
            .rotateY(Math.PI / 2)
            .translate(x, MAST + 0.6, 0),
        ),
        new CylinderGeometry(1.15, 1.2, 0.7, 20).translate(0, MAST - 0.9, 0),
      ),
      TEAL,
    ],
    [
      merged(
        lying(
          [
            [1.12, 2.7],
            [1.3, 2.85],
            [1.3, 3.05],
            [1.05, 3.15],
          ],
          24,
        ).translate(0, MAST + 0.6, 0),
        // Vane and cups that measure the wind
        new CylinderGeometry(0.05, 0.06, 1.7, 6).translate(-3.6, MAST + 2.6, 0),
        new BoxGeometry(1.1, 0.06, 0.06).translate(-3.6, MAST + 3.2, 0),
        new BoxGeometry(0.45, 0.4, 0.04).translate(-4.2, MAST + 3.25, 0),
        ...circle(3, () => new SphereGeometry(0.16, 8, 6).translate(0.45, MAST + 3.5, 0)).map(
          (cup) => cup.translate(-3.6, 0, 0),
        ),
      ),
      0xc9a56b,
      0.9,
    ],
  ]);
}

/** Three blades with coloured tips in their sockets, and the nose. */
function rotor(): BufferGeometry {
  const thirds = (part: () => BufferGeometry): BufferGeometry =>
    merged(...[0, 1, 2].map((i) => part().rotateX((i / 3) * Math.PI * 2)));
  const far = (y: number, z: number): number => Math.hypot(y, z);
  return mixed([
    [
      thirds(() =>
        wing(
          BLADE,
          (t) => 2.9 * (1 - t) ** 0.6 * (0.4 + 0.6 * Math.min(1, t * 7)) + 0.24,
          (t) => 0.9 * (1 - t) ** 1.8 + 0.1,
          (t) => t * t * -1.6,
          0.2,
          18,
        ).rotateY(Math.PI / 2),
      ),
      (_x, y, z) => (far(y, z) > BLADE * 0.86 ? CORAL : WHITE),
    ],
    [
      lying(
        [
          [0.9, -1.35],
          [1.35, -1.1],
          [1.5, -0.3],
          [1.42, 0.6],
          [1.1, 1.5],
          [0.55, 2.25],
          [0, 2.55],
        ],
        24,
      ),
      WHITE,
    ],
    [
      merged(
        thirds(() => new CylinderGeometry(0.72, 0.86, 1.1, 14).translate(0, 1.75, 0)),
        lying(
          [
            [1.46, -0.42],
            [1.54, -0.34],
            [1.54, -0.2],
            [1.48, -0.12],
          ],
          24,
        ),
      ),
      TEAL,
    ],
    [thirds(() => ring(0.76, 0.07, 2.3, 14)), 0xc9a56b, 0.9],
  ]);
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
    const masts = new InstancedMesh(mast(), mixedMaterial(), this.places.length);
    // The rotors have colours of their own, so they don't share the material.
    this.rotors = new InstancedMesh(rotor(), mixedMaterial(), this.places.length);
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
