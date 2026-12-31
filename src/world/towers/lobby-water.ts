import {
  cameraPosition,
  float,
  mix,
  normalWorld,
  positionWorld,
  sin,
  smoothstep,
  uv,
  vec3,
} from 'three/tsl';
import {
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshStandardNodeMaterial,
} from 'three/webgpu';
import { NEAR_LAYER } from '../../rendering/layers.ts';
import { windTime } from '../../rendering/wind.ts';
import type { Hall } from './lobby.ts';
import { SPRING } from './lobby-spring.ts';

/** A thin sheet of falling water. Its threads run down faster and faster. */
function fallMaterial(): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial({
    roughness: 0.12,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  });
  const across = uv().x;
  const time = uv().y.sqrt().mul(7).sub(windTime.mul(5.2));
  const threads = sin(across.mul(34).add(sin(time.mul(0.6)).mul(0.5)))
    .mul(sin(time.add(across.mul(11))))
    .mul(0.5)
    .add(0.5);
  const drops = sin(across.mul(71).add(time.mul(0.4)))
    .mul(sin(time.mul(1.9).sub(across.mul(23))))
    .mul(0.5)
    .add(0.5);
  const white = threads.mul(0.6).add(drops.mul(0.4)).pow(2).toVar();
  const edge = smoothstep(0, 0.1, across).mul(smoothstep(1, 0.9, across));
  const slant = normalWorld.dot(cameraPosition.sub(positionWorld).normalize()).abs().oneMinus();
  material.colorNode = mix(vec3(0.22, 0.5, 0.54), vec3(0.85, 0.95, 0.96), white) as never;
  material.opacityNode = edge.mul(float(0.3).add(white.mul(0.6)).add(slant.mul(0.25))) as never;
  return material;
}

/** Foam where the water lands: rings that run outwards and vanish. */
function foamMaterial(): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial({
    roughness: 0.3,
    transparent: true,
    depthWrite: false,
  });
  const at = uv().sub(0.5).mul(2).toVar();
  const r = at.length().toVar();
  const rough = sin(at.x.mul(19).add(windTime.mul(2.1))).mul(
    sin(at.y.mul(23).sub(windTime.mul(2.7))),
  );
  const rings = sin(r.mul(17).sub(windTime.mul(7)).add(rough.mul(0.9)))
    .mul(0.5)
    .add(0.5);
  const middle = smoothstep(0.42, 0.05, r);
  material.colorNode = vec3(0.86, 0.96, 0.97) as never;
  material.opacityNode = smoothstep(1, 0.35, r).mul(
    rings.pow(2).mul(0.45).add(middle.mul(0.6)),
  ) as never;
  return material;
}

interface Fall {
  /** Middle of the rim, its radius, and the direction in which the water leaves. */
  x: number;
  y: number;
  z: number;
  r: number;
  toward: number;
  spread: number;
  /** Height at which it lands, and how far it flies until then. */
  low: number;
  far: number;
}

function sheet({ x, y, z, r, toward, spread, low, far }: Fall): BufferGeometry {
  const [across, down] = [12, 14];
  const position: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= down; j++)
    for (let i = 0; i <= across; i++) {
      const t = j / down;
      const a = toward + (i / across - 0.5) * spread * (1 - 0.3 * t);
      // It runs over the rim first, and then falls in a bow.
      const out = r - 0.06 + (far + 0.06) * t;
      const fall = Math.max(0, (t - 0.12) / 0.88) ** 2;
      position.push(x + Math.cos(a) * out, y - (y - low) * fall, z + Math.sin(a) * out);
      uvs.push(i / across, t);
      if (i === across || j === down) continue;
      const n = j * (across + 1) + i;
      index.push(n, n + across + 1, n + 1, n + 1, n + across + 1, n + across + 2);
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** The water of the spring on its way from the pipe through both bowls into the pool. */
export function createFalls({ x0 }: Hall): Group {
  const { pool, low, high, mouth } = SPRING;
  const group = new Group();
  const [falling, foam] = [fallMaterial(), foamMaterial()];
  const add = (geometry: BufferGeometry, material: MeshStandardNodeMaterial): Mesh => {
    const mesh = new Mesh(geometry, material);
    mesh.layers.set(NEAR_LAYER);
    mesh.renderOrder = 1;
    group.add(mesh);
    return mesh;
  };
  const steps = [
    { from: { ...mouth, r: 0.05 }, to: high, spread: Math.PI * 1.9, far: 0.015, wide: 0.24 },
    { from: high, to: low, spread: 0.72, far: 0.12, wide: 0.42 },
    { from: low, to: { ...pool, y: pool.y - 0.015 }, spread: 0.8, far: 0.16, wide: 0.55 },
  ];
  for (const { from, to, spread, far, wide } of steps) {
    const toward = Math.atan2(to.z - from.z, to.x - from.x);
    const top = from === steps[0]!.from ? from.y : from.y + 0.088;
    const level = to.y + 0.015;
    add(sheet({ ...from, y: top, x: x0 + from.x, toward, spread, low: level, far }), falling);
    const end = from === steps[0]!.from ? 0 : from.r + far;
    const ring = add(new CircleGeometry(wide, 24).rotateX(-Math.PI / 2), foam);
    ring.position.set(
      x0 + from.x + Math.cos(toward) * end,
      level + 0.012,
      from.z + Math.sin(toward) * end,
    );
  }
  return group;
}
