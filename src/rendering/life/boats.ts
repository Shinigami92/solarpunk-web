import {
  Fn,
  abs,
  attribute,
  cos,
  float,
  fract,
  max,
  mix,
  mx_noise_float,
  positionGeometry,
  positionWorld,
  select,
  sin,
  smoothstep,
  step,
  varying,
  vec2,
  vec3,
} from 'three/tsl';
import { DoubleSide, Group, MeshStandardNodeMaterial, type Node } from 'three/webgpu';
import { type Boats, CANOE_PLACES, STROKE } from '../../world/life/traffic.ts';
import { Random } from '../../world/random.ts';
import { box, pipe } from './craft.ts';
import { foliage } from './foliage.ts';
import type { Vehicle } from './index.ts';
import { Moving, movingPosition, ownValues } from './moving.ts';
import { Weave, type P3, type WeaveMesh } from './weave.ts';

type V3 = Node<'vec3'>;

const KIND = { hull: 0, wood: 1, solar: 2, lamp: 3, plant: 4, strip: 5, cloth: 6 } as const;
const TAU = Math.PI * 2;

/** Hull that is pointed at both ends, with a floor that keeps the river out. */
function hull(
  w: Weave,
  length: number,
  beam: number,
  edge: (z: number) => number,
  floor: number,
  blunt: number,
): (z: number) => number {
  const wide = (z: number): number =>
    Math.max(0.03, beam * Math.max(0, 1 - Math.abs(z / (length / 2)) ** blunt) ** 0.7);
  const at = (t: number): number => (t - 0.5) * length;
  // An outer and an inner skin, because a single one would throw a shadow on itself.
  for (const inside of [false, true]) {
    w.grid(
      26,
      10,
      (t, s) => {
        const z = at(t) * (inside ? 0.985 : 1);
        const a = (s - 0.5) * Math.PI;
        const top = edge(z);
        const deep = inside ? 0.12 : 0.22;
        const y = top - (top + deep) * Math.max(0, Math.cos(a)) ** 0.6;
        const side = Math.sin(a) * Math.max(0.01, wide(z) - (inside ? 0.045 : 0));
        // The bow leans forward a little.
        return [side, y, z + Math.sign(z) * (y / top) * 0.12];
      },
      () => [KIND.hull, 0],
      { flip: inside },
    );
  }
  w.grid(
    16,
    4,
    (t, s) => {
      const z = at(0.03 + t * 0.94);
      return [(s * 2 - 1) * wide(z) * 0.93, floor, z];
    },
    () => [KIND.wood, 0],
  );
  for (const side of [-1, 1]) {
    const line: P3[] = [];
    for (let i = 0; i <= 12; i++) {
      const z = at(i / 12);
      line.push([side * wide(z), edge(z), z + Math.sign(z) * 0.12]);
    }
    pipe(w, line, 0.03, () => [KIND.strip, 0], 26, 5);
  }
  return wide;
}

const layout = [
  ['kind', 1],
  // Paddle: 0 is none, otherwise the way from the lower hand, plus 10.
  ['paddle', 1],
] as const;

function buildCanoe(): WeaveMesh {
  const w = new Weave(layout);
  const put = (kind: number) => (): number[] => [kind, 0];
  const edge = (z: number): number => 0.25 + 0.3 * Math.abs(z / 2.9) ** 3;
  const wide = hull(w, 5.8, 0.46, edge, 0.085, 2.4);
  // Decks with solar cells at bow and stern.
  for (const side of [1, -1]) {
    w.grid(
      7,
      4,
      (t, s) => {
        const z = side * (1.75 + t * 1.14);
        const x = (s * 2 - 1) * wide(z);
        return [x, edge(z) + 0.05 * (1 - (s * 2 - 1) ** 2) + 0.01, z + side * 0.1];
      },
      put(KIND.solar),
      { flip: side > 0 },
    );
  }
  for (const { z } of CANOE_PLACES) box(w, [0, 0.2, z - 0.06], [0.36, 0.025, 0.15], put(KIND.wood));
  // Bundle with vegetables in the middle.
  w.block([0, 0.2, -0.42], [0.2, 0.13, 0.17], put(KIND.cloth), 3, 0.7);
  w.block([0.05, 0.33, -0.4], [0.17, 0.12, 0.15], put(KIND.plant), 3, 1);
  // Lantern on a bent pole.
  pipe(
    w,
    [
      [0, 0.35, 2.4],
      [0, 0.85, 2.62],
      [0, 1.12, 2.86],
      [0, 1.1, 3.05],
    ],
    0.014,
    put(KIND.hull),
    8,
    4,
  );
  w.block([0, 0.98, 3.06], [0.085, 0.11, 0.085], put(KIND.lamp), 4, 1);
  for (const place of CANOE_PLACES) {
    const hand: P3 = [-0.335, 0.32 + place.y, place.z + 0.34];
    const way: P3 = [-0.8, -0.6, 0];
    const point = (d: number): P3 => [hand[0] + way[0] * d, hand[1] + way[1] * d, hand[2]];
    w.tube(
      1,
      5,
      (t) => ({ c: point(-0.52 + t * 1.05), u: [0.6 * 0.014, -0.8 * 0.014, 0], w: [0, 0, 0.014] }),
      (_, t) => [KIND.wood, 10 - 0.52 + t * 1.05],
    );
    w.tube(
      5,
      6,
      (t) => {
        const r = 0.012 + 0.075 * Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.85)) ** 0.7;
        return { c: point(0.5 + t * 0.46), u: [0.6 * 0.01, -0.8 * 0.01, 0], w: [0, 0, r] };
      },
      (_, t) => [KIND.wood, 10.5 + t * 0.46],
    );
  }
  return w.build();
}

function buildFerry(): WeaveMesh {
  const w = new Weave(layout);
  const put = (kind: number) => (): number[] => [kind, 0];
  const edge = (z: number): number => 0.5 + 0.34 * Math.abs(z / 4.3) ** 3;
  hull(w, 8.8, 1.18, edge, 0.07, 3.4);
  for (const side of [-1, 1]) {
    box(w, [side * 0.72, 0.495, 0], [0.24, 0.025, 2.1], put(KIND.wood));
    box(w, [side * 0.8, 0.28, 0], [0.05, 0.2, 2.0], put(KIND.hull));
    // Posts like stems that carry the roof.
    for (const z of [-3, -1, 1, 2.9]) {
      pipe(
        w,
        [
          [side * 1.06, 0.5, z],
          [side * 1.14, 1.3, z],
          [side * 0.98, 2.1, z + 0.12],
          [side * 0.6, 2.32, z + 0.3],
        ],
        0.024,
        put(KIND.hull),
        8,
        5,
      );
    }
  }
  // Roof like a long leaf, with solar cells above and cloth below.
  const roof =
    (lift: number) =>
    (t: number, s: number): P3 => {
      const z = (t - 0.5) * 7.6;
      const half = 1.38 * Math.max(0.02, 1 - Math.abs((t - 0.5) * 2) ** 3.2) ** 0.55;
      const across = s * 2 - 1;
      return [
        across * half,
        2.42 + lift - 0.3 * across * across + 0.16 * ((t - 0.5) * 2) ** 2,
        z + 0.1,
      ];
    };
  w.grid(18, 10, roof(0.03), put(KIND.solar), { flip: true });
  w.grid(18, 10, roof(0), put(KIND.cloth));
  const rng = new Random(77);
  for (const side of [-1, 1]) {
    pipe(
      w,
      Array.from({ length: 11 }, (_, i) => roof(0.02)(i / 10, side < 0 ? 0 : 1)),
      0.032,
      put(KIND.strip),
      24,
      5,
    );
    // Flowers hang from the roof.
    for (let i = 0; i < 9; i++) {
      const [x, y, z] = roof(0)(0.08 + (i / 8) * 0.84, side < 0 ? 0 : 1);
      const r = rng.range(0.09, 0.17);
      w.block(
        [x, y - r * 0.6, z + rng.range(-0.1, 0.1)],
        [r * 0.7, r, r * 1.3],
        put(KIND.plant),
        2,
        1,
      );
    }
  }
  for (const z of [-1.7, 0.3, 2.2]) {
    pipe(
      w,
      [
        [0, 2.42, z],
        [0, 2.16, z],
      ],
      0.006,
      put(KIND.hull),
      1,
      3,
    );
    w.block([0, 2.05, z], [0.11, 0.13, 0.11], put(KIND.lamp), 4, 1);
  }
  // Planter in the bow, tiller at the stern.
  w.block([0, 0.42, 3.1], [0.4, 0.3, 0.5], put(KIND.wood), 3, 0.5);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    w.block(
      [Math.cos(a) * 0.22, 0.86 + rng.range(-0.05, 0.12), 3.1 + Math.sin(a) * 0.28],
      [0.2, 0.24, 0.2],
      put(KIND.plant),
      3,
      1,
    );
  }
  pipe(
    w,
    [
      [0, 0.3, -3.9],
      [0, 0.95, -3.75],
      [-0.12, 1.02, -2.75],
    ],
    0.026,
    put(KIND.wood),
    7,
    5,
  );
  return w.build();
}

function createMaterial(dusk: Node<'float'>): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial({ side: DoubleSide });
  const paddle = attribute<'float'>('paddle', 'float');
  material.positionNode = movingPosition(() => {
    const p = positionGeometry;
    // The same movement as the hands of the people.
    const angle = ownValues.x.mul(TAU);
    const reach = cos(angle);
    const dip = sin(angle);
    const d = paddle.sub(10);
    const away = vec3(
      0,
      dip.negate().mul(d.max(0).mul(0.22).add(0.06)).add(0.04),
      reach.mul(d.mul(0.42).add(0.06)),
    );
    // The paddle in front is only there when somebody sits there.
    const unused = paddle.greaterThan(0.5).and(p.z.greaterThan(0)).and(ownValues.z.lessThan(1.5));
    return select(unused, vec3(0, 0.15, 0), p.add(away.mul(step(0.5, paddle)))) as unknown as V3;
  });
  const p = varying(positionGeometry);
  const part = varying(attribute<'float'>('kind', 'float'));
  const is = (value: number) => part.sub(value).abs().lessThan(0.5);
  const hue = ownValues.y;
  const paint = mix(
    mix(vec3(0.06, 0.36, 0.36), vec3(0.72, 0.31, 0.12), step(0.35, hue)),
    vec3(0.74, 0.55, 0.16),
    step(0.7, hue),
  );
  const ceramic = vec3(0.78, 0.75, 0.68);
  const wave = p.y.sub(sin(p.z.mul(1.3)).mul(0.05)).sub(0.12);
  const cell = vec2(fract(p.x.mul(4.2)), fract(p.z.mul(4.2)))
    .sub(0.5)
    .abs();
  const seam = smoothstep(0.44, 0.48, max(cell.x, cell.y));
  const planks = smoothstep(0.03, 0.07, abs(fract(p.x.mul(7)).sub(0.5)));
  const plants = foliage(p as unknown as V3, 26, vec3(0.85, 0.24, 0.32) as unknown as V3, 1);
  const colors: [number, Node][] = [
    [KIND.hull, mix(paint, ceramic, smoothstep(-0.006, 0.006, wave))],
    [KIND.wood, mix(vec3(0.16, 0.07, 0.03), vec3(0.46, 0.25, 0.11), planks)],
    [KIND.solar, mix(vec3(0.012, 0.05, 0.09), vec3(0.55, 0.45, 0.3), seam)],
    [KIND.plant, plants],
    [KIND.cloth, mix(vec3(0.85, 0.72, 0.5), paint, step(0.5, fract(p.z.mul(1.1))).mul(0.6))],
  ];
  let color: Node = ceramic;
  for (const [kind, value] of colors) color = select(is(kind), value as V3, color as V3);
  material.colorNode = color as never;
  material.roughnessNode = select(is(KIND.solar), float(0.14), float(0.45)) as never;
  const warm = vec3(1, 0.64, 0.3);
  material.emissiveNode = select(
    is(KIND.lamp),
    warm.mul(mix(float(0.5), 5.5, dusk)),
    select(
      is(KIND.strip),
      vec3(0.5, 1, 0.85).mul(dusk).mul(1.5),
      // Lanterns light the cloth of the roof from below.
      select(is(KIND.cloth), warm.mul(dusk).mul(0.35), vec3(0)),
    ),
  ) as never;
  return material;
}

/** Flat fan behind a boat. */
function buildWake(): WeaveMesh {
  const w = new Weave([['fan', 2]]);
  w.grid(
    8,
    8,
    (t, s) => [(s * 2 - 1) * (0.42 + 1.7 * t ** 0.85), 0, 1.3 - t * 6],
    (_, t, s) => [t, s * 2 - 1],
    { flip: true },
  );
  return w.build();
}

function wakeMaterial(): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial({ transparent: true, side: DoubleSide });
  material.depthWrite = false;
  material.positionNode = movingPosition();
  const fan = varying(attribute<'vec2'>('fan', 'vec2'));
  material.colorNode = vec3(0.82, 0.9, 0.9) as never;
  material.roughnessNode = float(0.5) as never;
  material.opacityNode = Fn(() => {
    const t = fan.x;
    const across = abs(fan.y);
    // Foam stays where it is on the river while the boat goes on.
    const flow = ownValues.x.mul(0.35);
    const at = positionWorld.xz;
    const foam = mx_noise_float(vec3(at.mul(2.3), flow))
      .mul(0.45)
      .add(mx_noise_float(vec3(at.mul(9.5), flow.mul(2))).mul(0.6))
      .add(0.55);
    const arms = smoothstep(0.2, 0.02, abs(across.sub(0.86)));
    const middle = smoothstep(0.35, 0, across).mul(smoothstep(0.75, 0.2, t));
    const fade = smoothstep(1, 0.25, t).mul(smoothstep(0, 0.1, t));
    const edge = smoothstep(1, 0.92, across);
    return arms
      .add(middle.mul(0.8))
      .mul(smoothstep(0.32, 0.95, foam))
      .mul(fade)
      .mul(edge)
      .mul(0.75);
  })() as never;
  return material;
}

const SIZE = { canoe: [5.8, 1], ferry: [8.8, 2.4] } as const;

/** Draws canoes, river boats and the water behind them. */
export class BoatView {
  readonly group = new Group();
  readonly vehicles: Vehicle[];
  private readonly sim: Boats;
  private readonly hulls: Record<'canoe' | 'ferry', Moving>;
  private readonly wake: Moving;
  private time = 0;

  constructor(sim: Boats, dusk: Node<'float'>) {
    this.sim = sim;
    const material = createMaterial(dusk);
    const count = Math.max(1, sim.boats.length);
    this.hulls = {
      canoe: new Moving(buildCanoe(), material, count, 'canoes'),
      ferry: new Moving(buildFerry(), material, count, 'river-boats'),
    };
    this.wake = new Moving(buildWake(), wakeMaterial(), count, 'wakes');
    this.wake.mesh.castShadow = false;
    // After the water, which is transparent as well.
    this.wake.mesh.renderOrder = 11;
    this.group.add(this.hulls.canoe.mesh, this.hulls.ferry.mesh, this.wake.mesh);
    this.vehicles = sim.boats.map(({ kind, speed }) => ({
      kind: 'boat',
      x: 0,
      y: 0,
      z: 0,
      angle: 0,
      length: SIZE[kind][0],
      width: SIZE[kind][1],
      speed,
    }));
  }

  update(delta: number): void {
    this.time += delta;
    const { hulls, wake, time } = this;
    hulls.canoe.begin();
    hulls.ferry.begin();
    wake.begin();
    let canoes = 0;
    let ferries = 0;
    for (let i = 0; i < this.sim.boats.length; i++) {
      const { kind, x, y, z, yaw, pitch, roll, hue, phase, near, speed, crew } = this.sim.boats[i]!;
      const big = kind === 'ferry';
      hulls[kind].put(
        big ? ferries++ : canoes++,
        x,
        y,
        z,
        yaw,
        pitch,
        roll,
        near ? 1 : 0,
        (time * STROKE + phase) % 1,
        hue,
        crew.length,
      );
      const back = big ? -1.4 : -0.8;
      wake.put(
        i,
        x + Math.sin(yaw) * back,
        0.035,
        z + Math.cos(yaw) * back,
        yaw,
        0,
        0,
        near ? (big ? 2.3 : 1.15) : 0,
        time * speed * 1.4,
        hue,
      );
      const vehicle = this.vehicles[i]!;
      vehicle.x = x;
      vehicle.y = y;
      vehicle.z = z;
      vehicle.angle = yaw;
    }
    hulls.canoe.end();
    hulls.ferry.end();
    wake.end();
  }

  dispose(): void {
    this.hulls.canoe.dispose();
    this.hulls.ferry.dispose();
    this.wake.dispose();
  }
}
