import {
  attribute,
  cos,
  float,
  floor,
  Fn,
  If,
  normalLocal,
  positionGeometry,
  select,
  sin,
  vec2,
  vec3,
} from 'three/tsl';
import { MeshStandardNodeMaterial, type Node } from 'three/webgpu';
import { GEAR } from '../../world/life/traffic.ts';
import { ARM, type BikeShape, TURNS } from './bicycle.ts';
import { movingPosition, ownValues } from './moving.ts';
import { drawStuff, lacquer } from './stuff-material.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;

const TAU = Math.PI * 2;

/**
 * The four numbers of a bicycle: way of the wheels in metres, colour from 0 to 1, turn of the
 * handlebar in radians, and its load (1 to 3) or, for the own bicycle, its speed from 0 to 1.
 */
const [way, hue, turned, last] = [ownValues.x, ownValues.y, ownValues.z, ownValues.w];

/** Turns y and z around a point. */
const spin = (p: V2, centre: V2, angle: F): V2 => {
  const arm = p.sub(centre).toVar();
  const [c, s] = [cos(angle).toVar(), sin(angle).toVar()];
  return vec2(arm.x.mul(c).sub(arm.y.mul(s)), arm.x.mul(s).add(arm.y.mul(c))).add(
    centre,
  ) as unknown as V2;
};

/** Wheels, cranks, pedals and handlebar move, and loads that a copy doesn't carry disappear. */
function movingParts(shape: BikeShape): () => V3 {
  const { front, rear, wheel, crank, head, rake } = shape;
  const size = Math.hypot(1, rake);
  const [ay, az] = [1 / size, -rake / size];
  /** Around the steering axis. `from` is 1 for places and 0 for directions. */
  const steer = (p: V3, from: number): V3 => {
    const q = p.sub(vec3(0, head[0] * from, head[1] * from)).toVar();
    const [c, s] = [cos(turned).toVar(), sin(turned).toVar()];
    const axis = vec3(0, ay, az);
    const along = q.dot(axis);
    return q
      .mul(c)
      .add(axis.cross(q).mul(s))
      .add(axis.mul(along.mul(c.oneMinus())))
      .add(vec3(0, head[0] * from, head[1] * from)) as unknown as V3;
  };
  return Fn(() => {
    const code = (attribute<'vec4'>('tint', 'vec4') as unknown as V4).w;
    const load = floor(code.add(0.5).div(10)).toVar();
    const part = code.sub(load.mul(10)).toVar();
    const is = (value: number) => part.sub(value).abs().lessThan(0.5);
    const p = vec3(positionGeometry).toVar();
    const n = vec3(normalLocal).toVar();
    If(is(TURNS.front).or(is(TURNS.rear)), () => {
      const angle = way.div(wheel).toVar() as unknown as F;
      const centre = vec2(wheel, select(is(TURNS.front), float(front), float(rear)));
      p.yz.assign(spin(p.yz as unknown as V2, centre as unknown as V2, angle));
      n.yz.assign(spin(n.yz as unknown as V2, vec2(0) as unknown as V2, angle));
    });
    If(part.greaterThan(TURNS.crank - 0.5), () => {
      const angle = way.mul(TAU / GEAR).toVar() as unknown as F;
      const middle = vec2(...crank) as unknown as V2;
      If(is(TURNS.crank), () => {
        p.yz.assign(spin(p.yz as unknown as V2, middle, angle));
        n.yz.assign(spin(n.yz as unknown as V2, vec2(0) as unknown as V2, angle));
      }).Else(() => {
        // Pedals stay level, only their axles go round.
        const axle = middle.add(vec2(select(is(TURNS.left), float(ARM), float(-ARM)), 0)).toVar();
        p.yz.addAssign(spin(axle as unknown as V2, middle, angle).sub(axle));
      });
    });
    If(is(TURNS.steer).or(is(TURNS.front)), () => {
      p.assign(steer(p as unknown as V3, 1));
      n.assign(steer(n as unknown as V3, 0));
    });
    normalLocal.assign(n);
    if (!shape.own) {
      const missing = load.greaterThan(0.5).and(load.sub(last).abs().greaterThan(0.5));
      p.assign(select(missing, vec3(0, wheel, 0), p));
    }
    return p;
  }) as unknown as () => V3;
}

const COLORS = [
  [0.05, 0.31, 0.3],
  [0.62, 0.2, 0.075],
  [0.7, 0.66, 0.56],
  [0.05, 0.13, 0.3],
  [0.66, 0.42, 0.07],
  [0.16, 0.27, 0.1],
] as const;

export function createBicycleMaterial(shape: BikeShape, dusk: F): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial();
  material.positionNode = movingPosition(movingParts(shape));
  drawStuff(material, {
    dusk,
    paint: lacquer(COLORS, hue),
    chain: way.mul((TAU * 0.081) / GEAR) as unknown as F,
    ...(shape.own && { ride: { way, speed: last } }),
  });
  return material;
}
