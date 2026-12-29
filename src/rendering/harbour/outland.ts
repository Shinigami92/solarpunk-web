import {
  abs,
  attribute,
  cameraPosition,
  float,
  Fn,
  max,
  mix,
  normalWorld,
  positionWorld,
  smoothstep,
  vec3,
} from 'three/tsl';
import {
  BufferAttribute,
  BufferGeometry,
  Mesh,
  MeshStandardNodeMaterial,
  type Node,
} from 'three/webgpu';
import { fbm2, lerp, smoothstep as soft } from '../../world/random.ts';
import { noise4 } from '../noise-map.ts';

/** The city covers this square. The land around it begins a little inside, hidden below it. */
const CITY = 1262;
const REACH = { x: 11000, north: 13000, south: 2100 } as const;
const COUNT = { x: 150, z: 130 } as const;

/** Line of the coast. In front of the city it is the beach, and further away it has bays. */
function coastAt(x: number): number {
  const off = soft(1300, 3200, Math.abs(x));
  return 1008 + off * ((fbm2(x * 0.00042, 3.7, 611, 4) - 0.5) * 2600 - 120);
}

function landAt(x: number, z: number, ground: (x: number, z: number) => number): number {
  const inland = coastAt(x) - z;
  const hills = fbm2(x * 0.00062, z * 0.00062, 87, 5);
  const ranges = Math.abs(fbm2(x * 0.00021 + 9, z * 0.00021, 53, 4) - 0.5) * 2;
  const own =
    inland < 0
      ? Math.max(-26, inland * 0.045)
      : soft(0, 260, inland) * 5 +
        soft(120, 1900, inland) * hills * 130 +
        soft(1500, 9000, inland) * (1 - ranges) ** 2 * 620;
  // Beside the city it goes on with the heights at its border.
  const bx = Math.min(CITY, Math.max(-CITY, x));
  const bz = Math.min(CITY, Math.max(-CITY, z));
  const away = Math.hypot(x - bx, z - bz);
  return lerp(ground(bx, bz) - 0.6, own, soft(0, 1500, away));
}

/** Places of the grid, closer together near the city. */
const spread = (t: number, from: number, to: number): number => {
  const s = t * 2 - 1;
  const eased = Math.sign(s) * (0.22 * Math.abs(s) + 0.78 * Math.abs(s) ** 2.6);
  return s < 0 ? -eased * from : eased * to;
};

/** Noise from 0 to 1 on the ground. */
const unit = (scale: number): Node<'vec4'> =>
  noise4(positionWorld.xz.mul(scale)).mul(0.75).add(0.5) as unknown as Node<'vec4'>;

/** Hills, fields and coast around the city. They are only seen from the sea and from above. */
export function createOutland(ground: (x: number, z: number) => number, dusk: Node<'float'>): Mesh {
  const { x: nx, z: nz } = COUNT;
  const position = new Float32Array((nx + 1) * (nz + 1) * 3);
  const shore = new Float32Array((nx + 1) * (nz + 1));
  const index: number[] = [];
  for (let k = 0; k <= nz; k++)
    for (let i = 0; i <= nx; i++) {
      const x = spread(i / nx, -REACH.x, REACH.x);
      const z = spread(k / nz, -REACH.north, REACH.south + 2000);
      const at = k * (nx + 1) + i;
      position.set([x, landAt(x, z, ground), z], at * 3);
      shore[at] = coastAt(x) - z;
      if (i === nx || k === nz) continue;
      const [x1, z1] = [
        spread((i + 1) / nx, -REACH.x, REACH.x),
        spread((k + 1) / nz, -REACH.north, REACH.south + 2000),
      ];
      if (Math.max(Math.abs(x), Math.abs(x1)) < CITY && Math.max(Math.abs(z), Math.abs(z1)) < CITY)
        continue;
      const b = at + nx + 1;
      index.push(at, b, at + 1, at + 1, b, b + 1);
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('shore', new BufferAttribute(shore, 1));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const material = new MeshStandardNodeMaterial({ roughness: 1, metalness: 0 });
  const shored = attribute<'float'>('shore', 'float');
  const fields = unit(0.0011).toVar();
  const fine = unit(0.012).toVar();
  material.colorNode = Fn(() => {
    const meadow = mix(vec3(0.04, 0.125, 0.018), vec3(0.115, 0.18, 0.038), fields.x);
    const forest = mix(vec3(0.014, 0.045, 0.014), vec3(0.036, 0.085, 0.022), fine.y);
    const color = mix(
      meadow,
      forest,
      smoothstep(0.46, 0.56, fields.y.add(fine.x.sub(0.5).mul(0.22))),
    ).toVar();
    // The woods around the city go on and fray, or its map would end like a carpet.
    const near = smoothstep(2700, CITY, max(abs(positionWorld.x), abs(positionWorld.z)));
    const woods = smoothstep(
      0.42,
      0.6,
      near.add(fields.y.sub(0.5).mul(0.9)).add(fine.x.sub(0.5).mul(0.2)),
    ).toVar();
    color.assign(mix(color, forest.mul(0.85), woods));
    const crop = smoothstep(0.6, 0.64, fields.z)
      .mul(smoothstep(140, 60, positionWorld.y))
      .mul(woods.oneMinus());
    color.assign(
      mix(color, mix(vec3(0.26, 0.21, 0.07), vec3(0.13, 0.19, 0.05), fine.z), crop.mul(0.7)),
    );
    const steep = smoothstep(0.93, 0.8, normalWorld.y);
    color.assign(mix(color, vec3(0.3, 0.27, 0.23).mul(fine.x.mul(0.6).add(0.7)), steep));
    const sand = smoothstep(46, 12, shored).max(smoothstep(4, 1.4, positionWorld.y));
    // Below the water it is darker, like the ground of the sea in front of the city.
    const beach = mix(
      vec3(0.62, 0.52, 0.36),
      vec3(0.46, 0.41, 0.28),
      smoothstep(-0.3, -3.5, positionWorld.y),
    );
    color.assign(mix(color, beach, sand));
    return color;
  })();
  // Other towns are awake too, far away.
  const town = smoothstep(0.64, 0.8, fields.w).mul(smoothstep(300, 60, positionWorld.y));
  const windows = smoothstep(0.66, 0.84, unit(0.13).z);
  material.emissiveNode = vec3(1, 0.62, 0.28)
    .mul(town)
    .mul(windows)
    .mul(dusk)
    .mul(float(2.2)) as never;
  // The land ends far behind the hills. It has to melt into the haze there, or it looks like a plate.
  material.transparent = true;
  material.opacityNode = smoothstep(13500, 7000, positionWorld.sub(cameraPosition).length());
  const mesh = new Mesh(geometry, material);
  mesh.name = 'outland';
  mesh.frustumCulled = false;
  return mesh;
}
