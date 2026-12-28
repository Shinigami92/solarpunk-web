import {
  attribute,
  cos,
  float,
  mix,
  normalLocal,
  normalize,
  positionGeometry,
  select,
  sign,
  sin,
  smoothstep,
  step,
  varying,
  vec2,
  vec3,
} from 'three/tsl';
import { DoubleSide, Group, MeshStandardNodeMaterial, type Node } from 'three/webgpu';
import type { Butterflies, Critter, Ducks } from '../../world/life/critters.ts';
import { Moving, movingPosition, ownValues } from './moving.ts';
import { spline, Weave, type P3, type WeaveMesh } from './weave.ts';

type V3 = Node<'vec3'>;
type F = Node<'float'>;

/** Colours by the number of a species. */
function pick(colours: readonly (readonly [number, number, number])[]): V3 {
  let color = vec3(...colours[0]!) as unknown as V3;
  colours.forEach((next, i) => {
    if (i > 0) color = select(ownValues.x.greaterThan(i - 0.5), vec3(...next), color) as V3;
  });
  return color;
}

/** Four wings with a round outline and a slim body. `wing` is -1 to 1, 0 at the body. */
function buildButterfly(): WeaveMesh {
  const w = new Weave([
    ['wing', 1],
    ['mark', 2],
  ]);
  w.tube(
    6,
    5,
    (t) => {
      const r = 0.0042 * Math.sin(Math.PI * (0.12 + t * 0.82)) ** 0.6;
      return { c: [0, 0, -0.032 + t * 0.062], u: [r, 0, 0], w: [0, r, 0] };
    },
    () => [0, 0, 0],
  );
  for (const side of [-1, 1]) {
    for (const [from, to, length, middle] of [
      [-0.32, 1.18, 0.075, 0.5],
      [-1.35, -0.12, 0.056, -0.8],
    ] as const) {
      w.grid(
        3,
        6,
        (t, s) => {
          const a = from + (to - from) * s;
          const round = Math.cos((a - middle) * 0.95) ** 0.6;
          const r = length * round * t;
          return [side * (0.003 + Math.cos(a) * r), 0.001 * from, 0.006 + Math.sin(a) * r];
        },
        (_, t, s) => [side * Math.max(0.001, t), t, s],
        { flip: side > 0 },
      );
    }
  }
  return w.build();
}

function butterflyMaterial(): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial({ side: DoubleSide, roughness: 0.7 });
  const wing = attribute<'float'>('wing', 'float');
  material.positionNode = movingPosition(() => {
    const p = positionGeometry;
    const angle = ownValues.y;
    const side = sign(wing);
    const isWing = step(0.0005, wing.abs());
    const spread = vec3(p.x.mul(cos(angle)), p.y.add(p.x.abs().mul(sin(angle))), p.z);
    const lifted = vec3(side.mul(sin(angle)).negate(), cos(angle), 0);
    normalLocal.assign(normalize(mix(normalLocal, lifted, isWing)));
    return mix(p, spread, isWing) as unknown as V3;
  });
  const mark = varying(attribute<'vec2'>('mark', 'vec2'));
  const out = mark.x as unknown as F;
  const isWing = varying(step(0.0005, wing.abs()));
  const base = pick([
    [0.95, 0.36, 0.04],
    [0.1, 0.36, 0.9],
    [0.95, 0.84, 0.3],
    [0.93, 0.93, 0.88],
  ]);
  // A dark rim with pale spots, and dark veins from the body.
  const rim = smoothstep(0.7, 0.84, out);
  const spots = smoothstep(
    0.32,
    0.2,
    vec2(mark.y.mul(6).fract().sub(0.5), out.sub(0.9).mul(7)).length(),
  );
  const vein = smoothstep(0.16, 0.05, mark.y.mul(6).fract().sub(0.5).abs()).mul(0.45);
  const dark = vec3(0.025, 0.02, 0.025);
  const color = mix(mix(base, dark, vein), mix(dark, vec3(0.95, 0.9, 0.8), spots), rim);
  material.colorNode = mix(dark, color, isWing);
  // Sunlight shines through the wings.
  material.emissiveNode = color.mul(isWing).mul(0.16);
  return material;
}

const DUCK = { body: 0, wing: 1, bill: 2, eye: 3 } as const;
/** Sections of the body from the tail: z, height of the middle, half width, half height. */
const HULL = [
  [-0.215, 0.105, 0.004, 0.003],
  [-0.185, 0.092, 0.03, 0.015],
  [-0.12, 0.062, 0.076, 0.048],
  [-0.02, 0.05, 0.098, 0.07],
  [0.07, 0.054, 0.086, 0.07],
  [0.125, 0.082, 0.055, 0.058],
  [0.15, 0.13, 0.034, 0.04],
  [0.157, 0.17, 0.031, 0.034],
  [0.17, 0.202, 0.036, 0.034],
  [0.195, 0.208, 0.031, 0.029],
  [0.214, 0.2, 0.016, 0.017],
] as const;

function buildDuck(): WeaveMesh {
  const w = new Weave([['kind', 1]]);
  const still = (kind: number) => (): number[] => [kind];
  w.tube(
    18,
    14,
    (t) => {
      const [z, y, rx, ry] = spline(HULL, t) as [number, number, number, number];
      return { c: [0, y, z], u: [rx, 0, 0], w: [0, ry, 0] };
    },
    still(DUCK.body),
  );
  for (const side of [-1, 1]) {
    // Folded wings lie on the flanks and end above the tail.
    w.grid(
      6,
      5,
      (t, s): P3 => {
        const z = 0.075 - t * 0.27;
        const a = -0.15 + s * 1.15;
        const thin = Math.sin(Math.PI * (0.1 + 0.86 * t)) ** 0.5;
        const r = 0.104 * (0.55 + 0.45 * thin);
        return [
          side * Math.cos(a) * r * (1 - 0.55 * t * t),
          0.056 + Math.sin(a) * 0.074 * (0.7 + 0.3 * thin) + t * t * 0.028,
          z,
        ];
      },
      still(DUCK.wing),
      { flip: side > 0 },
    );
    w.block([side * 0.031, 0.216, 0.186], [0.004, 0.006, 0.006], still(DUCK.eye), 2, 1);
  }
  w.tube(
    5,
    8,
    (t) => ({
      c: [0, 0.194 - t * 0.012, 0.208 + t * 0.055],
      u: [0.014 + 0.006 * Math.sin(Math.PI * t), 0, 0],
      w: [0, 0.011 * (1 - t) + 0.003, 0],
    }),
    still(DUCK.bill),
  );
  return w.build();
}

function duckMaterial(): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial({ side: DoubleSide, roughness: 0.62 });
  material.positionNode = movingPosition();
  const kind = varying(attribute<'float'>('kind', 'float'));
  const is = (value: number) => kind.sub(value).abs().lessThan(0.5);
  const p = varying(positionGeometry);
  // Drake, duck, duckling
  const head = pick([
    [0.02, 0.2, 0.09],
    [0.3, 0.19, 0.1],
    [0.95, 0.7, 0.16],
  ]);
  const back = pick([
    [0.42, 0.4, 0.37],
    [0.32, 0.2, 0.11],
    [0.62, 0.42, 0.12],
  ]);
  const breast = pick([
    [0.23, 0.09, 0.045],
    [0.48, 0.33, 0.2],
    [0.98, 0.78, 0.26],
  ]);
  const flank = pick([
    [0.74, 0.73, 0.7],
    [0.42, 0.28, 0.16],
    [0.95, 0.72, 0.22],
  ]);
  const old = step(ownValues.x, 1.5) as unknown as F;
  const drake = step(ownValues.x, 0.5) as unknown as F;
  const high = p.y as unknown as F;
  const front = p.z as unknown as F;
  const trunk = mix(
    mix(flank, back, smoothstep(0.075, 0.1, high)),
    breast,
    smoothstep(0.04, 0.09, front),
  );
  const collar = smoothstep(0.012, 0.007, high.sub(0.152).abs()).mul(drake);
  const neck = smoothstep(0.145, 0.158, high).mul(step(0.1, front));
  const body = mix(mix(trunk, head, neck), vec3(0.9, 0.9, 0.88), collar.mul(step(0.1, front)));
  // Rows of feathers, and the blue mirror of the wing.
  const rows = front.mul(46).add(high.mul(20)).fract();
  const edge = smoothstep(0.7, 1, rows).mul(0.3).mul(old);
  const mirror = smoothstep(0.02, 0.012, front.add(0.075).abs())
    .mul(smoothstep(0.05, 0.062, high))
    .mul(old);
  const wing = mix(mix(back, vec3(0.75, 0.68, 0.58), edge), vec3(0.03, 0.12, 0.6), mirror);
  const bill = mix(vec3(0.85, 0.42, 0.06), vec3(0.8, 0.66, 0.12), drake);
  const parts: [number, Node][] = [
    [DUCK.wing, wing],
    [DUCK.bill, bill],
    [DUCK.eye, vec3(0.01, 0.008, 0.008)],
  ];
  let color = body as unknown as V3;
  for (const [value, tint] of parts) color = select(is(value), tint as V3, color) as V3;
  material.colorNode = color as never;
  // The head of a drake shines like silk.
  material.roughnessNode = select(is(DUCK.eye), float(0.1), mix(0.65, 0.3, neck.mul(drake)));
  return material;
}

/** Draws butterflies and ducks. */
export class CritterView {
  readonly group = new Group();
  private readonly herds: readonly { critters: readonly Critter[]; moving: Moving; size: number }[];

  constructor(butterflies: Butterflies, ducks: Ducks) {
    const herd = (
      critters: readonly Critter[],
      mesh: WeaveMesh,
      material: MeshStandardNodeMaterial,
      name: string,
      size: number,
    ) => ({
      critters,
      size,
      moving: new Moving(mesh, material, Math.max(1, critters.length), name),
    });
    this.herds = [
      herd(butterflies.critters, buildButterfly(), butterflyMaterial(), 'butterflies', 1.5),
      herd(ducks.critters, buildDuck(), duckMaterial(), 'ducks', 1.35),
    ];
    this.herds[0]!.moving.mesh.castShadow = false;
    this.group.add(...this.herds.map(({ moving }) => moving.mesh));
  }

  update(): void {
    for (const { critters, moving, size } of this.herds) {
      moving.begin();
      critters.forEach((critter, i) => {
        const { x, y, z, yaw, pitch, roll, scale, species, beat } = critter;
        if (critter.jumped && scale > 0) {
          critter.jumped = false;
          moving.jump(i);
        }
        moving.put(i, x, y, z, yaw, pitch, roll, scale * size, species, beat);
      });
      moving.end();
    }
  }

  dispose(): void {
    for (const { moving } of this.herds) moving.dispose();
  }
}
