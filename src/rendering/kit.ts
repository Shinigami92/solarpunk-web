import {
  BufferAttribute,
  BufferGeometry,
  Color,
  LatheGeometry,
  MeshStandardNodeMaterial,
  Vector2,
} from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Small helpers for the objects that belong to the game itself, not to the city. */

export const PALETTE = {
  ceramic: 0xf2eee4,
  metal: 0xc9a56b,
  teal: 0x3f8f86,
  wood: 0xa0683a,
  dark: 0x26363a,
  gold: 0xffc861,
  coral: 0xff8f7a,
} as const;

export const ceramic = (color: number = PALETTE.ceramic): MeshStandardNodeMaterial =>
  new MeshStandardNodeMaterial({ color, roughness: 0.32, metalness: 0 });

export const metal = (color: number = PALETTE.metal): MeshStandardNodeMaterial =>
  new MeshStandardNodeMaterial({ color, roughness: 0.28, metalness: 0.95 });

export const glowing = (color: number, strength: number): MeshStandardNodeMaterial =>
  new MeshStandardNodeMaterial({
    color: 0x101010,
    emissive: new Color(color),
    emissiveIntensity: strength,
    roughness: 0.4,
  });

/** Turned shape from pairs of radius and height, smoothed with a spline. */
export function turned(
  profile: readonly (readonly [number, number])[],
  sides = 40,
): BufferGeometry {
  return new LatheGeometry(
    profile.map(([radius, height]) => new Vector2(Math.max(radius, 0.0001), height)),
    sides,
  );
}

/** A thin, twisted wing along +y, for turbine blades and leaves. */
export function wing(
  length: number,
  width: (t: number) => number,
  twist: (t: number) => number,
  bend: (t: number) => number,
  thickness: number,
  segments = 24,
): BufferGeometry {
  const around = 12;
  const position: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const w = width(t) / 2;
    const angle = twist(t);
    for (let j = 0; j < around; j++) {
      const a = (j / around) * Math.PI * 2;
      // Rounded at the front and thin at the back, like an aerofoil.
      const x = Math.cos(a) * w;
      const z = Math.sin(a) * thickness * w * (0.65 + 0.35 * Math.cos(a));
      position.push(
        x * Math.cos(angle) - z * Math.sin(angle),
        t * length,
        x * Math.sin(angle) + z * Math.cos(angle) + bend(t),
      );
    }
  }
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < around; j++) {
      const a = i * around + j;
      const b = i * around + ((j + 1) % around);
      index.push(a, a + around, b, b, a + around, b + around);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** Merges geometries that share a material. */
export function merged(...parts: BufferGeometry[]): BufferGeometry {
  const plain = parts.map((part) => {
    const flat = part.index ? part.toNonIndexed() : part;
    for (const name of Object.keys(flat.attributes)) {
      if (name !== 'position' && name !== 'normal') flat.deleteAttribute(name);
    }
    return flat;
  });
  const result = mergeGeometries(plain);
  if (!result) throw new Error('These geometries cannot be merged.');
  return result;
}
