import {
  attribute,
  cos,
  float,
  mix,
  normalize,
  positionGeometry,
  sin,
  smoothstep,
  transformNormalToView,
  uv,
  varying,
  vec3,
} from 'three/tsl';
import {
  BufferAttribute,
  Color,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  MeshStandardNodeMaterial,
  PlaneGeometry,
  type Node,
} from 'three/webgpu';
import { windTime } from './wind.ts';

const RINGS = [
  { petals: 7, length: 1.5, width: 0.95, lean: 1.22, radius: 0.16 },
  { petals: 6, length: 1.15, width: 0.8, lean: 0.86, radius: 0.12 },
  { petals: 5, length: 0.8, width: 0.55, lean: 0.5, radius: 0.07 },
] as const;

/** Large flowers that are closed while a block sleeps and open when it wakes up. */
export class Blossoms {
  readonly mesh: Mesh;
  private readonly open: InstancedBufferAttribute;
  private readonly goal: Float32Array;

  constructor(places: readonly { x: number; y: number; z: number; size: number; hue: number }[]) {
    const geometry = new InstancedBufferGeometry();
    const plane = new PlaneGeometry(1, 1, 4, 7).translate(0, 0.5, 0);
    const base = plane.getAttribute('position');
    const index = plane.index!;
    const position: number[] = [];
    const coordinates: number[] = [];
    const petal: number[] = [];
    const indices: number[] = [];
    RINGS.forEach((ring, r) => {
      for (let p = 0; p < ring.petals; p++) {
        const first = position.length / 3;
        const angle = ((p + r * 0.5) / ring.petals) * Math.PI * 2;
        for (let i = 0; i < base.count; i++) {
          const t = base.getY(i);
          // Narrow at the foot, full in the middle, with a soft tip.
          const shape = Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.92) ** 0.72) ** 0.75;
          const across = base.getX(i) * ring.width * Math.max(shape, 0.05);
          position.push(across, t * ring.length, Math.abs(base.getX(i)) ** 2 * 0.55 * ring.width);
          coordinates.push(base.getX(i) + 0.5, t);
          petal.push(angle, ring.lean, ring.radius, r / (RINGS.length - 1));
        }
        for (let i = 0; i < index.count; i++) indices.push(first + index.getX(i));
      }
    });
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
    geometry.setAttribute('uv', new BufferAttribute(new Float32Array(coordinates), 2));
    geometry.setAttribute('petal', new BufferAttribute(new Float32Array(petal), 4));
    geometry.setIndex(indices);
    const spots = new Float32Array(places.length * 4);
    const tints = new Float32Array(places.length * 3);
    const color = new Color();
    places.forEach(({ x, y, z, size, hue }, i) => {
      spots.set([x, y, z, size], i * 4);
      color.setHSL(hue, 0.78, 0.62).toArray(tints, i * 3);
    });
    this.open = new InstancedBufferAttribute(new Float32Array(places.length), 1);
    this.goal = new Float32Array(places.length);
    geometry.setAttribute('spot', new InstancedBufferAttribute(spots, 4));
    geometry.setAttribute('tint', new InstancedBufferAttribute(tints, 3));
    geometry.setAttribute('open', this.open);
    geometry.instanceCount = places.length;

    const spot = attribute<'vec4'>('spot', 'vec4');
    const leaf = attribute<'vec4'>('petal', 'vec4');
    const open = attribute<'float'>('open', 'float');
    const along = positionGeometry.y;
    const breath = sin(windTime.mul(0.9).add(spot.x)).mul(0.03);
    // Outer petals unfold first.
    const unfold = smoothstep(leaf.w.mul(0.35), leaf.w.mul(0.35).add(0.65), open);
    const lean = mix(float(-0.05), leaf.y.add(breath), unfold);
    const curl = mix(float(-0.42), 0.3, unfold).mul(along);
    const tilt = lean.add(curl);
    const width = mix(float(0.55), 1, unfold);
    const out = leaf.z.add(sin(tilt).mul(along)).sub(cos(tilt).mul(positionGeometry.z));
    const up = cos(tilt).mul(along).add(sin(tilt).mul(positionGeometry.z));
    const c = cos(leaf.x);
    const s = sin(leaf.x);
    const side = positionGeometry.x.mul(width);
    const grow = mix(float(0.62), 1, open).mul(spot.w);
    const local = vec3(out.mul(c).sub(side.mul(s)), up, out.mul(s).add(side.mul(c))).mul(grow);
    const face = normalize(vec3(cos(tilt).negate().mul(c), sin(tilt), cos(tilt).negate().mul(s)));

    const material = new MeshStandardNodeMaterial({ side: DoubleSide, roughness: 0.5 });
    material.positionNode = local.add(spot.xyz);
    material.normalNode = transformNormalToView(varying(face) as unknown as Node<'vec3'>);
    const tint = attribute<'vec3'>('tint', 'vec3');
    const veins = sin(uv().x.sub(0.5).mul(46)).mul(0.04).add(1);
    const asleep = vec3(0.16, 0.13, 0.08);
    const alive = mix(tint.mul(1.1), vec3(1, 0.86, 0.62), smoothstep(0.42, 0, uv().y));
    material.colorNode = mix(asleep, alive.mul(veins), varying(unfold));
    material.emissiveNode = mix(vec3(1, 0.62, 0.2), tint, uv().y.min(1))
      .mul(smoothstep(0.75, 0.05, uv().y).mul(0.9).add(0.06))
      .mul(varying(open.mul(open)));
    this.mesh = new Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
  }

  /** Opens a flower, slowly or at once. */
  set(index: number, open: boolean, now = false): void {
    this.goal[index] = open ? 1 : 0;
    if (now) {
      this.open.setX(index, this.goal[index]!);
      this.open.needsUpdate = true;
    }
  }

  update(delta: number): void {
    const { open, goal } = this;
    let changed = false;
    for (let i = 0; i < goal.length; i++) {
      const value = open.getX(i);
      if (value === goal[i]) continue;
      const step = delta / 2.8;
      open.setX(i, value + Math.max(-step, Math.min(step, goal[i]! - value)));
      changed = true;
    }
    if (changed) open.needsUpdate = true;
  }
}
