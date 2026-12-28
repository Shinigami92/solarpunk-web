import {
  attribute,
  float,
  fract,
  max,
  mix,
  positionGeometry,
  select,
  sin,
  smoothstep,
  step,
  varying,
  vec3,
} from 'three/tsl';
import { DoubleSide, MeshStandardNodeMaterial, type Mesh, type Node } from 'three/webgpu';
import type { Couriers } from '../../world/life/couriers.ts';
import { windTime } from '../wind.ts';
import { Moving, movingPosition, ownValues } from './moving.ts';
import { spline, Weave, type P3, type WeaveMesh } from './weave.ts';

type V3 = Node<'vec3'>;

const TAU = Math.PI * 2;
const PART = {
  shell: 0,
  visor: 1,
  eye: 2,
  brass: 3,
  ring: 4,
  rotor: 5,
  cloth: 6,
  leaf: 7,
  light: 8,
  dark: 9,
} as const;
/** Middle of the eyes, around which they close. */
const EYE = 0.045;
/** Farther drones are not drawn. */
const RANGE = 190;

/** A round body with a face, four rotors in rings, a satchel and two young leaves on its head. */
function buildCourier(): WeaveMesh {
  const w = new Weave([
    ['kind', 1],
    ['spin', 2],
  ]);
  const put = (kind: number) => (): number[] => [kind, 0, 0];
  const body = [
    [-0.27, 0.0, 0.0, 0.0],
    [-0.255, 0.004, 0.09, 0.075],
    [-0.18, 0.012, 0.19, 0.155],
    [-0.04, 0.016, 0.245, 0.198],
    [0.1, 0.014, 0.235, 0.19],
    [0.2, 0.01, 0.185, 0.15],
    [0.265, 0.006, 0.1, 0.082],
    [0.285, 0.004, 0.0, 0.0],
  ] as const;
  const skin = (t: number, s: number, more = 0): P3 => {
    const [z, y, rx, ry] = spline(body, t) as [number, number, number, number];
    return [Math.cos(s * TAU) * (rx + more), y + Math.sin(s * TAU) * (ry + more), z];
  };
  w.grid(22, 26, (t, s) => skin(t, s), put(PART.shell), { closed: true });
  // Two brass seams run around the body.
  for (const at of [0.36, 0.6]) {
    w.tube(
      28,
      5,
      (s) => {
        const c = skin(at, s, 0.002);
        const a = s * TAU;
        return { c, u: [Math.cos(a) * 0.006, Math.sin(a) * 0.006, 0], w: [0, 0, 0.007] };
      },
      put(PART.brass),
    );
  }
  // The face: a dark visor that bulges out of the shell, in a brass frame
  const face = (r: number, a: number, out: number): P3 => {
    const x = Math.cos(a) * r * 0.165;
    const y = 0.035 + Math.sin(a) * r * 0.105;
    const bulge = Math.sqrt(Math.max(0, 1 - (x / 0.25) ** 2 - ((y - 0.01) / 0.2) ** 2));
    return [x, y, 0.29 * bulge ** 0.9 + out];
  };
  w.grid(6, 26, (t, s) => face(t, s * TAU, 0.012 + 0.012 * (1 - t * t)), put(PART.visor), {
    closed: true,
  });
  w.tube(
    30,
    6,
    (s) => {
      const a = s * TAU;
      return {
        c: face(1.02, a, 0.008),
        u: [Math.cos(a) * 0.012, Math.sin(a) * 0.012, 0],
        w: [0, 0, 0.012],
      };
    },
    put(PART.brass),
  );
  for (const side of [-1, 1]) {
    const [x, , z] = face(0.42, side > 0 ? 0.12 : Math.PI - 0.12, 0.03);
    w.block([x, EYE, z], [0.024, 0.032, 0.008], put(PART.eye), 4, 1);
  }
  for (const x of [1, -1]) {
    for (const z of [1, -1]) {
      const c: P3 = [x * 0.4, 0.12, z * 0.29];
      w.tube(
        7,
        8,
        (t) => ({
          c: [x * (0.17 + 0.15 * t), 0.09 + 0.05 * Math.sin(t * 2.4), z * (0.13 + 0.115 * t)],
          u: [0, 0.022 - 0.008 * t, 0],
          w: [0.02 * z * (1 - 0.4 * t), 0, -0.02 * x * (1 - 0.4 * t)],
        }),
        put(PART.shell),
      );
      w.tube(
        30,
        8,
        (t) => {
          const a = t * TAU;
          const d: P3 = [Math.cos(a), 0, Math.sin(a)];
          return {
            c: [c[0] + d[0] * 0.17, c[1], c[2] + d[2] * 0.17],
            u: [d[0] * 0.012, 0, d[2] * 0.012],
            w: [0, 0.026, 0],
          };
        },
        put(PART.ring),
      );
      // Motor, and a disc in which the shader turns the blades
      w.tube(
        4,
        10,
        (t) => ({
          c: [c[0], c[1] - 0.034 + 0.06 * t, c[2]],
          u: [0.026 - 0.012 * t * t, 0, 0],
          w: [0, 0, 0.026 - 0.012 * t * t],
        }),
        put(PART.dark),
      );
      w.grid(
        2,
        30,
        (t, s) => [
          c[0] + Math.cos(s * TAU) * 0.156 * t,
          c[1] + 0.012,
          c[2] + Math.sin(s * TAU) * 0.156 * t,
        ],
        (_, t, s) => [PART.rotor, t, x * z > 0 ? s : 1 - s],
        { closed: true },
      );
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * TAU + 0.4;
        w.tube(
          1,
          4,
          (t) => ({
            c: [c[0] + Math.cos(a) * 0.165 * t, c[1] - 0.026, c[2] + Math.sin(a) * 0.165 * t],
            u: [0, 0.006, 0],
            w: [-Math.sin(a) * 0.006, 0, Math.cos(a) * 0.006],
          }),
          put(PART.brass),
        );
      }
    }
  }
  // Satchel with flap, straps and a button of light
  w.block([0, -0.235, -0.01], [0.115, 0.075, 0.072], put(PART.cloth), 5, 0.5);
  w.block([0, -0.205, 0.012], [0.121, 0.05, 0.072], put(PART.cloth), 5, 0.42);
  w.block([0, -0.235, 0.086], [0.016, 0.016, 0.006], put(PART.light), 3, 1);
  for (const x of [-0.075, 0.075]) {
    w.tube(
      14,
      6,
      (t) => {
        const a = -0.5 * Math.PI + t * TAU;
        return {
          c: [
            x,
            0.012 + Math.sin(a) * 0.198 - (Math.sin(a) < 0 ? 0.02 : 0),
            -0.01 + Math.cos(a) * 0.075,
          ],
          u: [0.013, 0, 0],
          w: [0, Math.sin(a) * 0.004, Math.cos(a) * 0.004],
        };
      },
      put(PART.brass),
    );
  }
  // Two leaves grow on its head.
  w.tube(
    5,
    6,
    (t) => ({ c: [0, 0.195 + 0.08 * t, -0.03 - 0.02 * t], u: [0.007, 0, 0], w: [0, 0, 0.007] }),
    put(PART.leaf),
  );
  for (const side of [-1, 1]) {
    w.grid(
      8,
      4,
      (t, s) => {
        const wide = 0.045 * Math.sin(Math.PI * t ** 0.8) ** 0.85;
        const across = (s - 0.5) * 2;
        return [
          side * (0.004 + 0.13 * t),
          0.27 + 0.075 * Math.sin(t * 2.4) + Math.abs(across) * wide * 0.4,
          -0.05 + across * wide,
        ];
      },
      put(PART.leaf),
      { flip: side > 0 },
    );
  }
  w.block([0, 0.02, -0.276], [0.03, 0.012, 0.008], put(PART.light), 3, 1);
  return w.build();
}

function courierMaterial(dusk: Node<'float'>): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial({ side: DoubleSide });
  const part = attribute<'float'>('kind', 'float');
  material.positionNode = movingPosition(() => {
    const p = positionGeometry;
    const isEye = part.sub(PART.eye).abs().lessThan(0.5);
    const closed = vec3(p.x, p.y.sub(EYE).mul(max(ownValues.x, 0.08)).add(EYE), p.z);
    return select(isEye, closed, p) as unknown as V3;
  });
  const kind = varying(part);
  const spin = varying(attribute<'vec2'>('spin', 'vec2'));
  const glow = varying(ownValues.y) as unknown as Node<'float'>;
  const is = (value: number) => kind.sub(value).abs().lessThan(0.5);
  const p = varying(positionGeometry);
  // Three blades, drawn out by their own speed
  const turn = fract(spin.y.mul(3).sub(windTime.mul(7.3)));
  const blade = smoothstep(0, 0.75, turn).mul(smoothstep(1, 0.86, turn));
  const rotor = blade.mul(0.62).add(0.08).mul(step(0.12, spin.x));
  // Woven satchel, with a darker flap edge
  const thread = sin(p.x.mul(420))
    .mul(sin(p.y.mul(420)))
    .mul(0.12)
    .add(0.94);
  const colors: [number, Node<'vec3'>][] = [
    [PART.visor, vec3(0.012, 0.02, 0.026) as unknown as V3],
    [PART.eye, vec3(0.1, 0.5, 0.5) as unknown as V3],
    [PART.brass, vec3(0.78, 0.5, 0.2) as unknown as V3],
    [PART.ring, vec3(0.16, 0.5, 0.45) as unknown as V3],
    [PART.rotor, vec3(0.16, 0.2, 0.22) as unknown as V3],
    [PART.cloth, vec3(0.75, 0.29, 0.13).mul(thread) as unknown as V3],
    [
      PART.leaf,
      mix(vec3(0.2, 0.52, 0.12), vec3(0.45, 0.78, 0.25), p.y.sub(0.2).mul(8)) as unknown as V3,
    ],
    [PART.light, vec3(1, 0.75, 0.35) as unknown as V3],
    [PART.dark, vec3(0.05, 0.055, 0.06) as unknown as V3],
  ];
  // The shell carries one soft green band below its middle.
  const band = smoothstep(0.012, 0.006, p.y.add(0.075).abs());
  let color = mix(vec3(0.9, 0.89, 0.85), vec3(0.25, 0.62, 0.5), band) as unknown as V3;
  for (const [value, tint] of colors) color = select(is(value), tint, color) as V3;
  material.colorNode = color as never;
  material.metalnessNode = select(is(PART.brass), float(0.95), float(0));
  material.roughnessNode = select(
    is(PART.visor),
    float(0.06),
    select(is(PART.cloth), float(0.9), float(0.32)),
  );
  const eyes = vec3(0.35, 1, 0.92).mul(glow.mul(1.4).add(1.5));
  const lamp = vec3(1, 0.68, 0.26).mul(glow.mul(2.6).add(dusk.mul(1.2)).add(0.5));
  const halo = vec3(0.25, 0.95, 0.8).mul(glow.mul(0.75).add(dusk.mul(0.4)).add(0.02));
  material.emissiveNode = select(
    is(PART.eye),
    eyes,
    select(is(PART.light), lamp, select(is(PART.ring), halo, vec3(0))),
  );
  material.opacityNode = select(is(PART.rotor), rotor, float(1));
  material.alphaHash = true;
  return material;
}

/** Draws the messenger drones near the player. */
export class CourierView {
  readonly mesh: Mesh;
  private readonly couriers: Couriers;
  private readonly moving: Moving;

  constructor(couriers: Couriers, dusk: Node<'float'>) {
    this.couriers = couriers;
    this.moving = new Moving(
      buildCourier(),
      courierMaterial(dusk),
      couriers.drones.length,
      'couriers',
    );
    this.mesh = this.moving.mesh;
  }

  update(player: { x: number; z: number }): void {
    const { moving, couriers } = this;
    moving.begin();
    couriers.drones.forEach(({ x, y, z, yaw, pitch, roll, eyes, glow }, i) => {
      if (Math.hypot(x - player.x, z - player.z) > RANGE) {
        moving.jump(i);
        return;
      }
      moving.put(i, x, y, z, yaw, pitch, roll, 1, eyes, glow);
    });
    moving.end();
  }

  dispose(): void {
    this.moving.dispose();
  }
}
