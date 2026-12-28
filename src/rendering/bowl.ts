import { attribute, cos, float, mix, positionWorld, select, sin, varying, vec3 } from 'three/tsl';
import { BufferAttribute, BufferGeometry, MeshStandardNodeMaterial } from 'three/webgpu';
import { windTime } from './wind.ts';

/** Materials of the bowl. */
const PART = { ceramic: 0, brass: 1, water: 2 } as const;
const SIDES = 48;
/** The rim is carved into this many leaves. */
const LEAVES = 12;

/** From the foot over the rim to the middle: radius, height, how deep the leaves are cut, part. */
const PROFILE: readonly (readonly [number, number, number, keyof typeof PART])[] = [
  [0.74, 0, 0, 'ceramic'],
  [0.74, 0.045, 0, 'ceramic'],
  [0.7, 0.07, 0, 'ceramic'],
  [0.6, 0.085, 0, 'ceramic'],
  [0.585, 0.105, 0, 'ceramic'],
  [0.47, 0.15, 0.1, 'ceramic'],
  [0.36, 0.235, 0.16, 'ceramic'],
  [0.325, 0.3, 0.1, 'ceramic'],
  [0.35, 0.315, 0, 'brass'],
  [0.365, 0.335, 0, 'brass'],
  [0.35, 0.355, 0, 'brass'],
  [0.36, 0.365, 0.05, 'ceramic'],
  [0.56, 0.44, 0.22, 'ceramic'],
  [0.86, 0.565, 0.3, 'ceramic'],
  [1.07, 0.69, 0.26, 'ceramic'],
  [1.17, 0.775, 0.16, 'ceramic'],
  [1.185, 0.8, 0.1, 'ceramic'],
  [1.15, 0.808, 0.06, 'ceramic'],
  [1.1, 0.785, 0, 'ceramic'],
  [1.075, 0.735, 0, 'ceramic'],
  [1.07, 0.725, 0, 'water'],
  [0.5, 0.72, 0, 'water'],
  [0.001, 0.72, 0, 'water'],
];

/** The bowl that every stone flower grows from. */
export function buildBowl(): BufferGeometry {
  const place = (row: number, angle: number): [number, number, number] => {
    const [radius, height, cut] = PROFILE[row]!;
    // Leaves that bulge outwards, with a sharp valley between them.
    const leaf = Math.abs(Math.sin((angle * LEAVES) / 2));
    const r = radius * (1 - cut * 0.2 * (1 - leaf) ** 2);
    return [Math.cos(angle) * r, height + cut * 0.05 * (leaf - 0.6), Math.sin(angle) * r];
  };
  const position: number[] = [];
  const normal: number[] = [];
  const part: number[] = [];
  const index: number[] = [];
  const last = PROFILE.length - 1;
  // Where the material changes, both sides get their own points.
  const rows = PROFILE.flatMap(([, , , name], row) => {
    const next = PROFILE[row + 1]?.[3];
    return next && next !== name
      ? [
          { row, name },
          { row, name: next },
        ]
      : [{ row, name }];
  });
  rows.forEach(({ row, name }, j) => {
    for (let i = 0; i <= SIDES; i++) {
      const angle = (i / SIDES) * Math.PI * 2;
      position.push(...place(row, angle));
      part.push(PART[name]);
      const flat = name === 'water';
      const [ax, ay, az] = place(Math.max(0, row - 1), angle);
      const [bx, by, bz] = place(Math.min(last, row + 1), angle);
      const [cx, cy, cz] = place(row, angle - 0.03);
      const [dx, dy, dz] = place(row, angle + 0.03);
      const [ux, uy, uz] = [bx - ax, by - ay, bz - az];
      const [vx, vy, vz] = [dx - cx, dy - cy, dz - cz];
      const n = flat ? [0, 1, 0] : [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      const size = Math.hypot(...n) || 1;
      normal.push(n[0]! / size, n[1]! / size, n[2]! / size);
      if (j === 0 || i === SIDES || rows[j - 1]!.row === row) continue;
      const a = j * (SIDES + 1) + i;
      const b = a - SIDES - 1;
      index.push(b, a, b + 1, b + 1, a, a + 1);
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3));
  geometry.setAttribute('part', new BufferAttribute(new Float32Array(part), 1));
  geometry.setIndex(index);
  return geometry;
}

export function bowlMaterial(): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial();
  const part = varying(attribute<'float'>('part', 'float'));
  const brass = part.greaterThan(0.5).and(part.lessThan(1.5));
  const water = part.greaterThan(1.5);
  const { x, z } = positionWorld;
  // Soft rings of light move over the water.
  const wave = sin(x.mul(9).add(windTime.mul(1.3)))
    .add(cos(z.mul(11).sub(windTime.mul(1.1))))
    .add(sin(x.add(z).mul(7).add(windTime.mul(0.8))))
    .div(3);
  const pool = mix(vec3(0.03, 0.12, 0.13), vec3(0.12, 0.34, 0.33), wave.mul(0.5).add(0.5).pow(3));
  material.colorNode = select(
    water,
    pool,
    select(brass, vec3(0.78, 0.52, 0.24), vec3(0.89, 0.86, 0.79)),
  );
  material.metalnessNode = select(brass, float(0.95), float(0));
  material.roughnessNode = select(water, float(0.06), select(brass, float(0.3), float(0.34)));
  return material;
}
