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
  vec3,
} from 'three/tsl';
import { DoubleSide, type Mesh, MeshStandardNodeMaterial, type Node } from 'three/webgpu';
import type { Birds } from '../../world/life/birds.ts';
import { Moving, movingPosition, ownValues } from './moving.ts';
import { spline, Weave, type P3, type WeaveMesh } from './weave.ts';

type V3 = Node<'vec3'>;
const KIND = { body: 0, wing: 1, beak: 2, leg: 3, eye: 4 } as const;
/** Where the wings start, to the side of the body and above the ground. */
const SHOULDER = { x: 0.021, y: 0.083 } as const;

/** Sections of the body from tail to head: z, height of the middle, half width, half height. */
const BODY = [
  [-0.072, 0.066, 0.003, 0.003],
  [-0.055, 0.066, 0.013, 0.011],
  [-0.02, 0.063, 0.027, 0.028],
  [0.02, 0.068, 0.03, 0.033],
  [0.045, 0.088, 0.024, 0.027],
  [0.058, 0.106, 0.0225, 0.0225],
  [0.075, 0.109, 0.018, 0.0175],
  [0.087, 0.106, 0.004, 0.004],
] as const;

/** A small round bird, standing with open wings. `rest` holds the place of folded feathers. */
function buildBird(): WeaveMesh {
  const w = new Weave([
    ['kind', 1],
    ['wing', 1],
    ['rest', 3],
  ]);
  const still =
    (kind: number) =>
    (p: P3): number[] => [kind, 0, ...p];
  w.tube(
    14,
    12,
    (t) => {
      const [z, y, rx, ry] = spline(BODY, t) as [number, number, number, number];
      return { c: [0, y, z], u: [rx, 0, 0], w: [0, ry, 0] };
    },
    still(KIND.body),
  );
  // Tail
  w.grid(
    3,
    4,
    (t, s) => {
      const side = (s - 0.5) * 2;
      const half = 0.007 + t * 0.013;
      return [side * half, 0.067 + t * 0.006 - Math.abs(side) * 0.004, -0.052 - t * 0.062];
    },
    still(KIND.wing),
  );
  w.tube(
    3,
    6,
    (t) => ({
      c: [0, 0.107 - t * 0.004, 0.083 + t * 0.017],
      u: [0.0062 * (1 - t) + 0.0004, 0, 0],
      w: [0, 0.0055 * (1 - t) + 0.0004, 0],
    }),
    still(KIND.beak),
  );
  for (const side of [-1, 1]) {
    w.block([side * 0.0185, 0.112, 0.069], [0.0036, 0.0046, 0.0046], still(KIND.eye), 2, 1);
    w.tube(
      3,
      5,
      (t) => ({
        c: [side * 0.011, 0.042 * (1 - t), 0.004 + t * 0.006],
        u: [0.0022, 0, 0],
        w: [0, 0, 0.0022],
      }),
      still(KIND.leg),
    );
    for (const turn of [-0.5, 0, 0.5, Math.PI]) {
      const long = turn === Math.PI ? 0.009 : 0.016;
      w.tube(
        1,
        4,
        (t) => ({
          c: [side * 0.011 + Math.sin(turn) * long * t, 0.002, 0.01 + Math.cos(turn) * long * t],
          u: [0.0016, 0, 0],
          w: [0, 0.0014, 0],
        }),
        still(KIND.leg),
      );
    }
    // Wings
    w.grid(
      7,
      5,
      (t, s) => [
        side * (SHOULDER.x + 0.128 * t),
        SHOULDER.y,
        0.036 - 0.018 * t - 0.03 * t * t + (0.5 - s) * 0.074 * (1 - 0.72 * t ** 2.4),
      ],
      (_, t, s) => [
        KIND.wing,
        side * t,
        side * (0.0295 - 0.012 * t + 0.0035 * Math.sin(Math.PI * s)),
        SHOULDER.y + 0.004 - s * 0.036 * (1 - 0.55 * t) - 0.016 * t,
        0.036 - t * 0.115 - s * 0.012,
      ],
      { flip: side < 0 },
    );
  }
  return w.build();
}

/** Colours of back, belly and cap for sparrow, tit, robin and dove. */
const COLOURS = [
  [
    [0.3, 0.17, 0.085],
    [0.62, 0.54, 0.42],
    [0.2, 0.1, 0.05],
  ],
  [
    [0.11, 0.27, 0.36],
    [0.86, 0.66, 0.1],
    [0.03, 0.15, 0.5],
  ],
  [
    [0.25, 0.2, 0.13],
    [0.78, 0.2, 0.035],
    [0.25, 0.19, 0.12],
  ],
  [
    [0.42, 0.45, 0.52],
    [0.68, 0.66, 0.66],
    [0.16, 0.32, 0.32],
  ],
] as const;

function createMaterial(): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial({ side: DoubleSide, roughness: 0.78 });
  const wing = attribute<'float'>('wing', 'float');
  const fold = ownValues.x;
  material.positionNode = movingPosition(() => {
    const p = positionGeometry;
    const open = step(0.0001, wing.abs()).mul(fold.oneMinus()).toVar();
    // The outer half follows the inner one a little later, so that the wing bends.
    const angle = ownValues.y.mul(wing.abs().mul(0.5).add(0.65)).toVar();
    const out = p.x.abs().sub(SHOULDER.x);
    const side = sign(wing);
    const spread = vec3(
      side.mul(out.mul(cos(angle)).add(SHOULDER.x)),
      p.y.add(out.mul(sin(angle))),
      p.z,
    );
    const isWing = step(0.0001, wing.abs());
    const lifted = vec3(side.mul(sin(angle)).negate(), cos(angle), 0);
    normalLocal.assign(normalize(mix(normalLocal, mix(vec3(side, 0.35, 0), lifted, open), isWing)));
    return mix(p, mix(attribute<'vec3'>('rest', 'vec3'), spread, open), isWing) as unknown as V3;
  });
  const kind = varying(attribute<'float'>('kind', 'float'));
  const is = (value: number) => kind.sub(value).abs().lessThan(0.5);
  const species = ownValues.z;
  const pick = (part: 0 | 1 | 2): V3 => {
    let color = vec3(...COLOURS[0][part]) as unknown as V3;
    COLOURS.forEach((colours, i) => {
      if (i > 0) {
        color = select(species.greaterThan(i - 0.5), vec3(...colours[part]), color) as V3;
      }
    });
    return color;
  };
  const p = varying(positionGeometry);
  const span = varying(wing.abs());
  // Belly and breast are bright, the cap ends above the eye.
  const belly = smoothstep(0.076, 0.062, p.y.sub(p.z.mul(0.32)));
  const cap = smoothstep(0.108, 0.113, p.y).mul(step(0.045, p.z));
  const body = mix(mix(pick(0), pick(1), belly), pick(2), cap);
  // Two pale bars and dark tips
  const bar = smoothstep(0.1, 0.03, span.mul(3.1).fract().sub(0.5).abs());
  const feathers = mix(pick(0).mul(0.82), pick(1), bar.mul(0.45)).mul(
    mix(1, 0.4, smoothstep(0.62, 0.95, span)),
  );
  const parts: [number, Node][] = [
    [KIND.wing, feathers],
    [KIND.beak, vec3(0.5, 0.3, 0.09)],
    [KIND.leg, vec3(0.42, 0.2, 0.12)],
    [KIND.eye, vec3(0.012, 0.01, 0.01)],
  ];
  let color: V3 = body as unknown as V3;
  for (const [value, tint] of parts) color = select(is(value), tint as V3, color) as V3;
  material.colorNode = color as never;
  material.roughnessNode = select(is(KIND.eye), float(0.12), float(0.8)) as never;
  return material;
}

/** Draws the birds near the player. */
export class BirdView {
  readonly mesh: Mesh;
  private readonly sim: Birds;
  private readonly moving: Moving;

  constructor(sim: Birds) {
    this.sim = sim;
    this.moving = new Moving(buildBird(), createMaterial(), Math.max(1, sim.birds.length), 'birds');
    this.mesh = this.moving.mesh;
  }

  update(): void {
    this.moving.begin();
    this.sim.birds.forEach((bird, i) => {
      const { x, y, z, yaw, pitch, roll, scale, fold, beat, species } = bird;
      if (bird.jumped) {
        bird.jumped = false;
        this.moving.jump(i);
      }
      this.moving.put(i, x, y, z, yaw, pitch, roll, scale * 1.85, fold, beat, species);
    });
    this.moving.end();
  }

  dispose(): void {
    this.moving.dispose();
  }
}
