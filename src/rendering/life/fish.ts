import {
  attribute,
  float,
  mix,
  positionGeometry,
  select,
  sin,
  smoothstep,
  varying,
  vec3,
} from 'three/tsl';
import { DoubleSide, MeshStandardNodeMaterial, type Mesh, type Node } from 'three/webgpu';
import type { Shoals } from '../../world/life/fish.ts';
import { Moving, movingPosition, ownValues } from './moving.ts';
import { spline, Weave, type WeaveMesh } from './weave.ts';

type V3 = Node<'vec3'>;
type F = Node<'float'>;

const PART = { body: 0, fin: 1, eye: 2 } as const;
/** Sections of the body from the tail: z, half width, half height. */
const BODY = [
  [-0.125, 0.004, 0.015],
  [-0.09, 0.009, 0.02],
  [-0.03, 0.022, 0.042],
  [0.035, 0.029, 0.054],
  [0.085, 0.026, 0.046],
  [0.12, 0.018, 0.029],
  [0.138, 0.004, 0.009],
] as const;
/** Koi, small silver fish and striped perch. */
const SIZES = [2.7, 1.05, 1.9] as const;

function buildFish(): WeaveMesh {
  const w = new Weave([['part', 1]]);
  const still = (part: number) => (): number[] => [part];
  w.tube(
    14,
    10,
    (t) => {
      const [z, rx, ry] = spline(BODY, t) as [number, number, number];
      return { c: [0, 0, z], u: [rx, 0, 0], w: [0, ry, 0] };
    },
    still(PART.body),
  );
  // Tail with two tips, a long fin on the back and one below.
  w.grid(
    4,
    6,
    (t, s) => {
      const y = (s - 0.5) * 2;
      return [0, y * (0.014 + t * 0.058), -0.118 - t * (0.045 + 0.05 * Math.abs(y) ** 1.4)];
    },
    still(PART.fin),
  );
  w.grid(
    2,
    7,
    (t, s) => [0, 0.045 + t * 0.036 * Math.sin(Math.PI * (0.15 + 0.8 * s)), 0.05 - s * 0.105],
    still(PART.fin),
  );
  w.grid(
    2,
    4,
    (t, s) => [0, -0.032 - t * 0.026 * Math.sin(Math.PI * (0.2 + 0.7 * s)), -0.025 - s * 0.045],
    still(PART.fin),
  );
  for (const side of [-1, 1]) {
    w.grid(
      2,
      3,
      (t, s) => [
        side * (0.024 + t * 0.034),
        -0.012 - t * 0.016 - s * 0.012,
        0.07 - t * 0.036 - s * 0.012,
      ],
      still(PART.fin),
    );
    w.block([side * 0.0175, 0.008, 0.112], [0.003, 0.0055, 0.0055], still(PART.eye), 2, 1);
  }
  return w.build();
}

function fishMaterial(): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial({ side: DoubleSide, roughness: 0.34 });
  // A wave runs through the body and gets wider towards the tail.
  material.positionNode = movingPosition(() => {
    const p = positionGeometry;
    const back = smoothstep(0.09, -0.2, p.z);
    const sway = sin(ownValues.y.add(p.z.mul(16))).mul(back.mul(back).mul(0.05).add(0.002));
    return vec3(p.x.add(sway), p.y, p.z) as unknown as V3;
  });
  const part = varying(attribute<'float'>('part', 'float'));
  const p = varying(positionGeometry) as unknown as V3;
  const id = ownValues.z as unknown as F;
  const is = (value: number) => ownValues.x.sub(value).abs().lessThan(0.5);
  const blot = sin(p.z.mul(43).add(id.mul(17)))
    .add(sin(p.y.mul(61).add(p.z.mul(23)).add(id.mul(29))))
    .add(sin(p.x.mul(70).add(id.mul(5))).mul(0.4));
  const koi = mix(vec3(0.95, 0.9, 0.8), vec3(0.95, 0.24, 0.03), smoothstep(-0.25, 0.05, blot));
  const back = smoothstep(-0.015, 0.03, p.y);
  const silver = mix(vec3(0.72, 0.8, 0.8), vec3(0.09, 0.27, 0.32), back);
  const stripes = smoothstep(0.1, 0.6, sin(p.z.mul(75)).add(0.1)).mul(smoothstep(-0.03, 0.01, p.y));
  const perch = mix(
    mix(vec3(0.8, 0.72, 0.42), vec3(0.24, 0.36, 0.1), back),
    vec3(0.05, 0.09, 0.04),
    stripes.mul(0.75),
  );
  const body = select(is(0), koi, select(is(1), silver, perch)) as unknown as V3;
  const fin = select(
    is(0),
    vec3(0.95, 0.45, 0.16),
    select(is(1), vec3(0.45, 0.6, 0.6), vec3(0.72, 0.2, 0.06)),
  ) as unknown as V3;
  // Rows of scales catch the light.
  const scales = sin(p.z.mul(420))
    .mul(sin(p.y.mul(420)))
    .mul(0.12)
    .add(1);
  material.colorNode = select(
    part.greaterThan(1.5),
    vec3(0.01),
    select(part.greaterThan(0.5), fin, body.mul(scales)),
  );
  material.metalnessNode = select(is(1), float(0.45), float(0.05));
  return material;
}

/** Draws all schools of fish with one call. */
export class FishView {
  readonly mesh: Mesh;
  private readonly shoals: Shoals;
  private readonly moving: Moving;

  constructor(shoals: Shoals) {
    this.shoals = shoals;
    this.moving = new Moving(
      buildFish(),
      fishMaterial(),
      Math.max(1, shoals.critters.length),
      'fish',
    );
    this.mesh = this.moving.mesh;
    this.mesh.castShadow = false;
  }

  update(): void {
    const { moving } = this;
    moving.begin();
    this.shoals.critters.forEach((fish, i) => {
      const { x, y, z, yaw, pitch, roll, scale, species, beat } = fish;
      if (fish.jumped && scale > 0) {
        fish.jumped = false;
        moving.jump(i);
      }
      // No fish is as big as the next one.
      const size = SIZES[species]! * (0.82 + ((i * 7) % 10) * 0.036);
      moving.put(i, x, y, z, yaw, pitch, roll, scale * size, species, beat, (i % 13) / 3);
    });
    moving.end();
  }

  dispose(): void {
    this.moving.dispose();
  }
}
