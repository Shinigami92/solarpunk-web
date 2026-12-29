import { type Mesh, MeshStandardNodeMaterial, type Node } from 'three/webgpu';
import type { CityPlan } from '../../world/plan/plan.ts';
import { heartsOf } from '../../world/towers/gardens.ts';
import { WIND_TALL } from '../../world/towers/hearts.ts';
import { windDirection, windStrength } from '../wind.ts';
import { awayFrom, Moving, movingPosition, ownValues } from './moving.ts';
import { drawStuff, lacquer } from './stuff-material.ts';
import type { P3, WeaveMesh } from './weave.ts';
import { STUFF, Workshop } from './workshop.ts';

/** The wheels unfold between these distances in metres. Farther away only the mast stays. */
const SEEN = [80, 95] as const;
/** Length of a blade in metres, which is also the size of a wheel. */
const REACH = 1.22;
const BLADES = 9;
const COLORS = [
  [0.72, 0.2, 0.1],
  [0.06, 0.32, 0.36],
  [0.8, 0.46, 0.1],
  [0.3, 0.2, 0.42],
] as const;

/** Wheel of bent blades with a tip of light on each. It turns around z. */
export function buildWindWheel(): WeaveMesh {
  const kit = new Workshop();
  const steps = 6;
  for (let k = 0; k < BLADES; k++) {
    const start = (k / BLADES) * Math.PI * 2;
    // The blade runs outwards in a bend, wide in its middle, and twists like a propeller.
    const at = (t: number, across: number): P3 => {
      const r = 0.12 + (REACH - 0.12) * t;
      const a = start + t * t * 0.95;
      const wide = 0.02 + 0.19 * Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.94)) ** 0.75;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const [flat, deep] = [Math.cos(0.75 - t * 0.35), Math.sin(0.75 - t * 0.35)];
      const w = across * wide;
      return [c * r - s * w * flat, s * r + c * w * flat, w * deep + 0.12 * Math.sin(t * Math.PI)];
    };
    const rows = Array.from({ length: steps + 1 }, (_, i) =>
      [-1, 0, 1].map((side) => at(i / steps, side)),
    );
    // Solar cells look into the wind, lacquer shows on the back.
    kit.use(STUFF.cells, [1, 1, 1]);
    kit.net(rows, [0, 0, 1], { uv: (_, i, j) => [j * 0.1, (i / steps) * REACH] });
    kit.use(STUFF.paint, [0, 0, 0]);
    kit.net(
      rows.map((row) => row.map(([x, y, z]): P3 => [x, y, z - 0.008])),
      [0, 0, -1],
    );
    kit.use(STUFF.metal, [0.9, 0.62, 0.3]);
    kit.tube(
      Array.from({ length: steps + 1 }, (_, i) => at(i / steps, 1)),
      0.011,
      3,
    );
    kit.use(STUFF.glow, [1, 0.72, 0.36]);
    kit.blob(at(1, 0), [0.035, 0.035, 0.035], 1, 1);
  }
  kit.use(STUFF.metal, [0.9, 0.62, 0.3]);
  kit.ring([0, 0, 0.09], 'z', 0.62, 0.012, 30, 4);
  kit.turned(
    [0, 0, 0],
    'z',
    [
      [0, -0.1],
      [0.08, -0.08],
      [0.13, 0],
      [0.1, 0.1],
      [0, 0.17],
    ],
    12,
  );
  return kit.build();
}

/** Three wheels for each sculpture: height, size, way before the mast and direction of the turn. */
const WHEELS = [
  { up: WIND_TALL - 0.1, scale: 1, front: 0.2, turn: 0.55, flat: false },
  { up: WIND_TALL - 0.1, scale: 0.68, front: 0.52, turn: -0.95, flat: false },
  // The lowest one lies flat, high enough for tall people.
  { up: 2.75, scale: 0.8, front: 0, turn: 0.4, flat: true },
] as const;

/** Moves the sculptures that stand in some of the sky gardens. The wind of the city drives them. */
export class WindWheels {
  readonly mesh: Mesh;
  readonly places: readonly { x: number; y: number; z: number; seed: number }[];
  private readonly wheels: Moving;
  private readonly material = new MeshStandardNodeMaterial();
  private readonly shown: boolean[];
  private time = 0;

  constructor(plan: CityPlan, dusk: Node<'float'>) {
    this.places = plan.lots
      .filter(({ roof }) => roof === 'tower')
      .flatMap((lot) => {
        const [c, s] = [Math.cos(lot.facing), Math.sin(lot.facing)];
        return heartsOf(lot).flatMap((heart) =>
          heart?.kind === 'wind'
            ? [
                {
                  x: lot.x + heart.x * c - heart.z * s,
                  y: lot.y + heart.y,
                  z: lot.z + heart.x * s + heart.z * c,
                  seed: (heart.seed % 997) / 997,
                },
              ]
            : [],
        );
      });
    this.shown = this.places.map(() => false);
    drawStuff(this.material, { dusk, paint: lacquer(COLORS, ownValues.x) });
    this.material.positionNode = movingPosition();
    this.wheels = new Moving(
      buildWindWheel(),
      this.material,
      Math.max(1, this.places.length * WHEELS.length),
      'wind-wheels',
    );
    this.mesh = this.wheels.mesh;
  }

  update(delta: number): void {
    this.time += delta * (0.45 + windStrength.value);
    const { x: wx, y: wz } = windDirection.value;
    const { wheels } = this;
    wheels.begin();
    this.places.forEach(({ x, y, z, seed }, i) => {
      const open = Math.min(1, (SEEN[1] - awayFrom(x, y, z)) / (SEEN[1] - SEEN[0]));
      const near = open > 0;
      // A sculpture turns into the wind like a weather vane and swings a little.
      const yaw = Math.atan2(-wx, -wz) + Math.sin(this.time * 0.4 + seed * 9) * 0.22;
      WHEELS.forEach(({ up, scale, front, turn, flat }, k) => {
        const index = i * WHEELS.length + k;
        if (near !== this.shown[i]) wheels.jump(index);
        const angle = this.time * turn * (1.6 + seed) + seed * 40;
        wheels.put(
          index,
          x + Math.sin(yaw) * front,
          y + up,
          z + Math.cos(yaw) * front,
          flat ? angle : yaw,
          flat ? -Math.PI / 2 : 0,
          flat ? 0 : angle,
          near ? scale * open : 0,
          seed,
        );
      });
      this.shown[i] = near;
    });
    wheels.end();
  }

  dispose(): void {
    this.wheels.dispose();
    this.material.dispose();
  }
}
