import {
  attribute,
  float,
  mix,
  normalView,
  positionGeometry,
  positionViewDirection,
  sin,
  smoothstep,
  varying,
  vec3,
} from 'three/tsl';
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  MeshStandardNodeMaterial,
} from 'three/webgpu';
import { windTime } from './wind.ts';

const SIDES = 20;
const ROWS = 14;
const LOW = -0.25;
const HIGH = 0.33;
/** Two small leaves grow from the top. */
const LEAVES = 2;
const LEAF_ROWS = 6;

/** Radius of the seed for a share of its height: round below, with a fine tip. */
const belly = (t: number): number => 0.172 * Math.sin(Math.PI * t ** 0.62) ** 0.8;

/** A glowing seed with ribs that wind upwards, and two young leaves. */
export function buildSeed(): BufferGeometry {
  const position: number[] = [];
  const leaf: number[] = [];
  const index: number[] = [];
  const patch = (rows: number, columns: number, at: (j: number, i: number) => number[]): void => {
    const first = position.length / 3;
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= columns; i++) {
        const [x, y, z, share] = at(j / rows, i / columns) as [number, number, number, number];
        position.push(x, y, z);
        leaf.push(share);
        if (j === rows || i === columns) continue;
        const a = first + j * (columns + 1) + i;
        const b = a + columns + 1;
        index.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  };
  patch(ROWS, SIDES, (t, u) => {
    const angle = u * Math.PI * 2;
    const rib = 1 + 0.11 * Math.cos(angle * 5 + t * 4.5);
    const r = belly(t) * rib;
    return [Math.cos(angle) * r, LOW + (HIGH - LOW) * t, Math.sin(angle) * r, 0];
  });
  for (let k = 0; k < LEAVES; k++) {
    const angle = k * Math.PI + 0.4;
    patch(LEAF_ROWS, 2, (t, u) => {
      const wide = 0.062 * Math.sin(Math.PI * t ** 0.8) ** 0.9;
      const side = (u - 0.5) * 2 * wide;
      const out = 0.012 + 0.2 * t ** 1.2;
      const up = HIGH - 0.05 + 0.15 * Math.sin(t * 2.1) + Math.abs(side) * 0.35;
      return [
        Math.cos(angle) * out - Math.sin(angle) * side,
        up,
        Math.sin(angle) * out + Math.cos(angle) * side,
        0.2 + 0.8 * t,
      ];
    });
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute('leaf', new BufferAttribute(new Float32Array(leaf), 1));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

export function seedMaterial(): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial({ side: DoubleSide, roughness: 0.35 });
  const share = varying(attribute<'float'>('leaf', 'float'));
  const isLeaf = share.greaterThan(0.01);
  const facing = normalView.dot(positionViewDirection).abs();
  const up = positionGeometry.y.sub(LOW).div(HIGH - LOW);
  // Light rises slowly through the seed.
  const pulse = sin(up.mul(7).sub(windTime.mul(2.2)))
    .mul(0.5)
    .add(0.5);
  const inside = mix(vec3(1, 0.3, 0.03), vec3(1, 0.66, 0.16), smoothstep(0.3, 0.95, facing));
  const shine = inside.mul(
    smoothstep(0, 1, facing).mul(1.25).add(0.55).mul(pulse.mul(0.35).add(0.85)),
  );
  const young = mix(vec3(0.3, 0.75, 0.16), vec3(0.75, 1, 0.42), share);
  material.colorNode = isLeaf.select(young.mul(0.7), vec3(0.3, 0.16, 0.04));
  material.emissiveNode = isLeaf.select(young.mul(float(0.55)), shine);
  return material;
}
