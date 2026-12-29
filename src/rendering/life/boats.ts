import {
  abs,
  attribute,
  cameraViewMatrix,
  cos,
  float,
  Fn,
  fwidth,
  max,
  min,
  mix,
  mx_noise_float,
  normalize,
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
import { type Boats, STROKE } from '../../world/life/traffic.ts';
import { buildCanoe, buildFerry, FREIGHTS, PADDLE } from './boat-model.ts';
import type { Vehicle } from './index.ts';
import { awayFrom, Moving, movingPosition, ownValues } from './moving.ts';
import { drawStuff, lacquer } from './stuff-material.ts';
import { Weave, type WeaveMesh } from './weave.ts';

type F = Node<'float'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;

const TAU = Math.PI * 2;
/** Up to this distance in metres a boat shows its planks, ropes and leaves. */
const CLOSE = { canoe: 30, ferry: 42 } as const;
/** A boat keeps its level of detail for this many metres more. */
const KEEP = 4;
const COLORS = [
  [0.045, 0.3, 0.3],
  [0.62, 0.22, 0.08],
  [0.66, 0.44, 0.09],
  [0.06, 0.16, 0.32],
  [0.2, 0.3, 0.12],
] as const;

/**
 * The four numbers of a boat: phase of the stroke, colour from 0 to 1, number of people on board,
 * and its load.
 */
function createMaterial(dusk: F): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial();
  material.positionNode = movingPosition(() => {
    const p = positionGeometry;
    const code = (attribute<'vec4'>('tint', 'vec4') as unknown as V4).w;
    const paddle = step(PADDLE - 2, code);
    // The same movement as the hands of the people
    const angle = ownValues.x.mul(TAU);
    const reach = cos(angle);
    const dip = sin(angle);
    const d = code.sub(PADDLE);
    const away = vec3(
      0,
      dip.negate().mul(d.max(0).mul(0.22).add(0.06)).add(0.04),
      reach.mul(d.mul(0.42).add(0.06)),
    );
    // The paddle in front is only there when somebody sits there.
    const unused = paddle.greaterThan(0.5).and(p.z.greaterThan(0)).and(ownValues.z.lessThan(1.5));
    const missing = code.lessThan(-0.5).and(code.add(ownValues.w).abs().greaterThan(0.5));
    return select(unused.or(missing), vec3(0, 0.15, 0), p.add(away.mul(paddle))) as unknown as V3;
  });
  drawStuff(material, {
    dusk,
    paint: lacquer(COLORS, ownValues.y as unknown as F),
    lanterns: true,
  });
  return material;
}

/** Metres of the wake for a boat of size 1. */
const WAKE = { front: 3.1, long: 11, slope: 0.36 } as const;

/** Flat fan around and behind a boat. It is widest at its end. */
function buildWake(): WeaveMesh {
  const w = new Weave([['fan', 2]]);
  const place = (t: number): number => WAKE.front - t * WAKE.long;
  w.grid(
    16,
    8,
    (t, s) => [(s * 2 - 1) * (0.55 + t * WAKE.long * WAKE.slope), 0, place(t)],
    (_, t, s) => [t * WAKE.long, (s * 2 - 1) * (0.55 + t * WAKE.long * WAKE.slope)],
    { flip: true },
  );
  return w.build();
}

/**
 * Waves in the shape of a V with foam along the hull. The crests are part of the normals, so that
 * they mirror the sky like the water around them.
 */
function wakeMaterial(): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial({ transparent: true, side: DoubleSide });
  material.depthWrite = false;
  material.positionNode = movingPosition();
  const fan = varying(attribute<'vec2'>('fan', 'vec2'));
  const back = fan.x;
  const across = abs(fan.y);
  // Short crests that follow each other along both arms like the barbs of a feather
  const arm = across.sub(back.mul(0.27).add(0.16)).toVar();
  const wide = back.mul(0.085).add(0.26).toVar();
  const band = smoothstep(wide, 0, abs(arm));
  const phase = back.mul(3.4).sub(across.mul(5.2));
  const along = float(1).sub(smoothstep(WAKE.long * 0.35, WAKE.long * 0.94, back));
  // Waves that run across, between the arms
  const inside = smoothstep(0.1, -0.35, arm).mul(smoothstep(2.6, 4.6, back));
  const cross = back.mul(4.4).sub(across.mul(across).mul(0.5));
  const fade = along.mul(smoothstep(0, 0.35, back)).toVar();
  const slope = cos(phase).mul(band).add(cos(cross).mul(inside).mul(0.4)).mul(fade).toVar();
  const at = positionWorld.xz;
  const foam = Fn(() => {
    // Foam stays where it is on the river while the boat goes on, and breaks into threads.
    const drift = ownValues.x.mul(0.06);
    const bent = at.add(
      vec2(
        mx_noise_float(vec3(at.mul(1.7), drift)),
        mx_noise_float(vec3(at.mul(1.7).add(9), drift)),
      ).mul(0.55),
    );
    // Thin lines where the noise changes its sign look like lace.
    const net = (scale: number): F =>
      smoothstep(
        0.17,
        0.02,
        abs(mx_noise_float(vec3(bent.mul(scale), drift.mul(2)))),
      ) as unknown as F;
    const patches = mx_noise_float(vec3(at.mul(1.3), drift))
      .mul(0.7)
      .add(0.5)
      .clamp();
    const near = smoothstep(0.05, 0.012, fwidth(at.x));
    const lace = net(2.6).mul(0.75).add(net(6.3).mul(0.6)).clamp();
    const texture = mix(float(0.5), lace, near).mul(patches.mul(1.1).add(0.2));
    const bow = smoothstep(wide.mul(0.9), 0, abs(arm.add(0.02))).mul(smoothstep(4.2, 0.6, back));
    const stern = smoothstep(0.34, 0.05, across.sub(back.sub(5.4).max(0).mul(0.05)))
      .mul(smoothstep(4.9, 5.8, back))
      .mul(smoothstep(WAKE.long * 0.92, 6.4, back));
    return texture.mul(max(bow.mul(0.95), stern.mul(0.8))).clamp();
  })();
  const white = foam.toVar();
  // Turned with the boat, whose direction is stored as its sine and cosine
  const [s, c] = [ownValues.z, ownValues.w];
  const tilt = vec2(slope.mul(fan.y.sign()).mul(0.34), slope.mul(0.24));
  const normal = normalize(
    vec3(tilt.x.mul(c).add(tilt.y.mul(s)), 1, tilt.y.mul(c).sub(tilt.x.mul(s))),
  );
  const crest = max(slope, 0);
  const wave = mix(vec3(0.03, 0.13, 0.14), vec3(0.42, 0.56, 0.58), crest);
  material.colorNode = mix(wave, vec3(0.86, 0.92, 0.9), white) as never;
  material.roughnessNode = mix(float(0.08), 0.7, white) as never;
  material.normalNode = cameraViewMatrix.transformDirection(normal) as never;
  material.opacityNode = min(
    white.mul(0.85).add(crest.mul(crest).mul(0.36)).add(max(slope.negate(), 0).mul(0.4)),
    0.9,
  ) as never;
  return material;
}

const SIZE = { canoe: [5.8, 1], ferry: [8.8, 2.4] } as const;

/** Draws canoes, river boats and the water behind them. */
export class BoatView {
  readonly group = new Group();
  readonly vehicles: Vehicle[];
  private readonly sim: Boats;
  private readonly fine: Record<'canoe' | 'ferry', Moving>;
  private readonly plain: Record<'canoe' | 'ferry', Moving>;
  private readonly close: boolean[];
  private readonly wake: Moving;
  private time = 0;

  constructor(sim: Boats, dusk: Node<'float'>) {
    this.sim = sim;
    const material = createMaterial(dusk);
    const count = Math.max(1, sim.boats.length);
    this.fine = {
      canoe: new Moving(buildCanoe(true), material, count, 'canoes-near'),
      ferry: new Moving(buildFerry(true), material, count, 'river-boats-near'),
    };
    this.plain = {
      canoe: new Moving(buildCanoe(false), material, count, 'canoes'),
      ferry: new Moving(buildFerry(false), material, count, 'river-boats'),
    };
    this.close = sim.boats.map(() => false);
    this.wake = new Moving(buildWake(), wakeMaterial(), count, 'wakes');
    this.wake.mesh.castShadow = false;
    // After the water, which is transparent as well.
    this.wake.mesh.renderOrder = 11;
    this.group.add(...this.views().map(({ mesh }) => mesh), this.wake.mesh);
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

  private views(): Moving[] {
    return [this.fine.canoe, this.fine.ferry, this.plain.canoe, this.plain.ferry];
  }

  update(delta: number): void {
    this.time += delta;
    const { fine, plain, close, wake, time } = this;
    const views = this.views();
    for (const view of views) view.begin();
    wake.begin();
    for (let i = 0; i < this.sim.boats.length; i++) {
      const { kind, x, y, z, yaw, pitch, roll, hue, phase, near, speed, crew } = this.sim.boats[i]!;
      const big = kind === 'ferry';
      const detailed = near && awayFrom(x, y, z) < CLOSE[kind] + (close[i] ? KEEP : 0);
      if (detailed !== close[i]) {
        close[i] = detailed;
        fine[kind].jump(i);
        plain[kind].jump(i);
      }
      const load = 1 + (Math.floor(hue * 89) % FREIGHTS);
      for (const [view, shown] of [
        [fine[kind], detailed],
        [plain[kind], near && !detailed],
      ] as const)
        view.put(
          i,
          x,
          y,
          z,
          yaw,
          pitch,
          roll,
          shown ? 1 : 0,
          (time * STROKE + phase) % 1,
          hue,
          crew.length,
          load,
        );
      wake.put(
        i,
        x,
        0.035,
        z,
        yaw,
        0,
        0,
        near ? (big ? 1.55 : 1) : 0,
        time * speed * 1.4,
        hue,
        Math.sin(yaw),
        Math.cos(yaw),
      );
      const vehicle = this.vehicles[i]!;
      vehicle.x = x;
      vehicle.y = y;
      vehicle.z = z;
      vehicle.angle = yaw;
    }
    for (const view of views) view.end();
    wake.end();
  }

  dispose(): void {
    for (const view of this.views()) view.dispose();
    this.wake.dispose();
  }
}
