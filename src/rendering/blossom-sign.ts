import {
  abs,
  attribute,
  cos,
  float,
  fract,
  mix,
  pow,
  sin,
  smoothstep,
  uv,
  varying,
  vec3,
  vec4,
} from 'three/tsl';
import {
  BufferAttribute,
  DoubleSide,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  type Node,
} from 'three/webgpu';
import type { CityPlan } from '../world/plan/plan.ts';
import { DISTRICTS, type DistrictId } from '../world/plan/layout.ts';
import { lightMaterial } from './effects.ts';
import { windTime } from './wind.ts';

const TAU = Math.PI * 2;
/** Petals per ring, from the heart of the flower to the outside. */
const RINGS = [5, 8, 13] as const;
const ALONG = 14;
const ACROSS = 6;
/** Seconds until a flower is open. */
const OPENING = 7;

/** Every district has its own colour in the skyline. */
const COLORS: Record<DistrictId, readonly [number, number, number]> = {
  centre: [1, 0.72, 0.3],
  canals: [0.25, 0.8, 1],
  terraces: [0.78, 0.5, 1],
  market: [1, 0.42, 0.34],
  energy: [1, 0.88, 0.32],
  wetlands: [0.35, 1, 0.62],
};

/** One flower: strips from the heart to the tip. The shader bends them open. */
function petals(): InstancedBufferGeometry {
  const petal: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  RINGS.forEach((count, ring) => {
    for (let k = 0; k < count; k++) {
      const first = petal.length / 3;
      const angle = ((k + ring * 0.37) / count) * TAU;
      for (let i = 0; i <= ALONG; i++) {
        for (let j = 0; j <= ACROSS; j++) {
          petal.push(angle, ring / (RINGS.length - 1), Math.PI / count);
          uvs.push(j / ACROSS, i / ALONG);
          if (i === ALONG || j === ACROSS) continue;
          const a = first + i * (ACROSS + 1) + j;
          index.push(a, a + 1, a + ACROSS + 1, a + 1, a + ACROSS + 2, a + ACROSS + 1);
        }
      }
    }
  });
  const geometry = new InstancedBufferGeometry();
  // Only the shader knows where the points are.
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(petal), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(index);
  return geometry;
}

/** Flowers of light that stand over the squares of the districts that are fully in bloom. */
export class BlossomSigns {
  readonly mesh: Mesh;
  private readonly state: InstancedBufferAttribute;
  private readonly goal = DISTRICTS.map(() => false);

  constructor(plan: Pick<CityPlan, 'height'>, dusk: Node<'float'>) {
    const geometry = petals();
    const places = new Float32Array(DISTRICTS.length * 4);
    const colors = new Float32Array(DISTRICTS.length * 3);
    DISTRICTS.forEach(({ id, x, z }, i) => {
      // In the centre the flower opens around the great tower.
      const high = id === 'centre' ? 128 : 66;
      places.set([x, plan.height.sample(x, z) + high, z, id === 'centre' ? 78 : 46], i * 4);
      colors.set(COLORS[id], i * 3);
    });
    this.state = new InstancedBufferAttribute(new Float32Array(DISTRICTS.length), 1);
    this.state.setUsage(DynamicDrawUsage);
    geometry.setAttribute('place', new InstancedBufferAttribute(places, 4));
    geometry.setAttribute('tint', new InstancedBufferAttribute(colors, 3));
    geometry.setAttribute('open', this.state);
    geometry.instanceCount = DISTRICTS.length;

    const place = attribute<'vec4'>('place', 'vec4');
    const open = attribute<'float'>('open', 'float');
    const petal = attribute<'vec3'>('position', 'vec3');
    const [side, along] = [uv().x.sub(0.5).mul(2), uv().y];
    const ring = petal.y;
    // Inner petals open last and stay steeper.
    const grown = smoothstep(ring.oneMinus().mul(0.35), ring.oneMinus().mul(0.35).add(0.65), open);
    const breath = sin(windTime.mul(0.5).add(ring.mul(2)).add(place.x)).mul(0.05);
    const lean = mix(float(0.08), ring.mul(0.62).add(0.26), grown).add(breath);
    const size = place.w.mul(ring.mul(0.62).add(0.38)).mul(smoothstep(0, 0.5, open));
    // The petal curls outwards towards its tip.
    const bend = lean.add(along.mul(along).mul(ring.mul(0.3).add(0.22)).mul(grown));
    const out = sin(bend).mul(along).mul(size);
    const up = cos(bend).mul(along).mul(size);
    const width = sin(pow(along, 0.8).mul(Math.PI)).mul(sin(petal.z).mul(1.15)).mul(size).mul(0.62);
    const turn = petal.x.add(windTime.mul(mix(0.035, -0.022, ring)));
    const across = side.mul(width);
    // A shallow bowl from edge to edge.
    const bowl = side.mul(side).mul(width).mul(0.32);
    const center = vec3(
      cos(turn).mul(out.add(1)).sub(sin(turn).mul(across)),
      up.add(bowl),
      sin(turn).mul(out.add(1)).add(cos(turn).mul(across)),
    );
    const material = lightMaterial();
    material.side = DoubleSide;
    material.positionNode = place.xyz.add(center);

    const edge = smoothstep(0.7, 0.97, abs(side)).mul(smoothstep(0, 0.12, along));
    const vein = smoothstep(0.05, 0, abs(side)).mul(along.oneMinus()).mul(0.8);
    const ribs = pow(
      sin(abs(side).mul(9).sub(along.mul(14)))
        .mul(0.5)
        .add(0.5),
      10,
    ).mul(0.35);
    // Light climbs from the heart to the tips, and fine lines show that it is a projection.
    const run = pow(fract(along.mul(0.8).sub(windTime.mul(0.16)).add(ring.mul(0.3))), 5);
    const lines = sin(along.mul(230)).mul(0.12).add(0.88);
    const body = along.mul(0.16).add(0.07);
    const light = body.add(edge.mul(0.95)).add(vein).add(ribs).add(run.mul(0.32)).mul(lines);
    const tint = varying(attribute<'vec3'>('tint', 'vec3'));
    const color = mix(tint.mul(tint), tint, edge.mul(0.7).add(0.3));
    material.fragmentNode = vec4(
      color
        .mul(light)
        .mul(varying(grown))
        .mul(mix(0.85, 0.72, dusk)),
      1,
    );
    this.mesh = new Mesh(geometry, material);
    this.mesh.name = 'blossom-signs';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 19;
    this.mesh.visible = false;
  }

  /** Shows the flowers of these districts. With `now` they are open at once. */
  show(districts: readonly DistrictId[], now = false): void {
    DISTRICTS.forEach(({ id }, i) => {
      this.goal[i] = districts.includes(id);
      if (now) this.state.setX(i, this.goal[i] ? 1 : 0);
    });
    this.state.needsUpdate = true;
    this.mesh.visible = districts.length > 0;
  }

  update(delta: number): void {
    if (!this.mesh.visible) return;
    this.goal.forEach((on, i) => {
      const value = this.state.getX(i);
      if (!on || value >= 1) return;
      this.state.setX(i, Math.min(1, value + delta / OPENING));
      this.state.needsUpdate = true;
    });
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as { dispose(): void }).dispose();
  }
}
