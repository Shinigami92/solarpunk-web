import {
  attribute,
  cameraPosition,
  float,
  fract,
  mix,
  normalize,
  output,
  positionGeometry,
  positionLocal,
  positionWorld,
  smoothstep,
  step,
  uv,
  vec3,
  vec4,
} from 'three/tsl';
import {
  CylinderGeometry,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  MeshStandardNodeMaterial,
  SphereGeometry,
  TorusGeometry,
} from 'three/webgpu';
import type { Atmosphere } from './atmosphere.ts';
import { merged, turned } from './kit.ts';
import { windTime } from './wind.ts';

/** Far out at sea, next to the central tower when seen from the start terrace. */
export const ELEVATOR = { x: 330, z: 4300 } as const;
const HEIGHT = 11000;
const HARBOUR_TOP = 760;

/** A space elevator on the horizon: harbour, tether and climbers. Scenery only. */
export function createSpaceElevator(atmosphere: Atmosphere): Group {
  const { dusk } = atmosphere;
  // Lighter haze than for the city, so that the elevator stays visible 4 km away.
  const direction = normalize(positionWorld.sub(cameraPosition));
  const air = atmosphere.radiance(
    normalize(vec3(direction.x, direction.y.max(0.03), direction.z)),
    float(3),
  );
  const hazy = (material: MeshStandardNodeMaterial): MeshStandardNodeMaterial => {
    const share = smoothstep(900, 0, positionWorld.y).mul(0.1).add(0.34);
    material.fog = false;
    material.outputNode = vec4(
      mix(
        output.rgb.mul(mix(vec3(0.42, 0.52, 0.62), vec3(1), dusk)),
        air.mul(mix(vec3(0.46, 0.62, 0.8), vec3(1), dusk)),
        mix(share, share.mul(0.6), dusk),
      ),
      1,
    );
    return material;
  };
  const group = new Group();
  group.position.set(ELEVATOR.x, 0, ELEVATOR.z);

  const shell = hazy(new MeshStandardNodeMaterial({ roughness: 0.4 }));
  const height = positionWorld.y;
  // Decks every 38 m, lit from inside at dusk.
  const deck = smoothstep(0.42, 0.46, fract(height.div(38)).sub(0.5).abs());
  shell.colorNode = mix(vec3(0.86, 0.85, 0.8), vec3(0.2, 0.32, 0.36), deck);
  shell.emissiveNode = vec3(1, 0.7, 0.38).mul(deck).mul(dusk.mul(2.4).add(0.05));
  const harbour = new Mesh(
    turned(
      [
        [0, -20],
        [330, -20],
        [330, 6],
        [300, 14],
        [210, 26],
        [120, 62],
        [64, 150],
        [36, 300],
        [22, 520],
        [15, HARBOUR_TOP],
        [0, HARBOUR_TOP + 24],
      ],
      96,
    ),
    shell,
  );
  const rings = new Mesh(
    merged(
      ...[
        [190, 60, 7],
        [120, 170, 6],
        [84, 320, 5],
        [62, 500, 4],
        [46, 690, 3.4],
      ].map(([radius, y, tube]) =>
        new TorusGeometry(radius!, tube!, 12, 128).rotateX(Math.PI / 2).translate(0, y!, 0),
      ),
      ...Array.from({ length: 6 }, (_, i) =>
        new CylinderGeometry(1.6, 3.2, 640, 8)
          .translate(0, 370, 0)
          .rotateZ(0.2)
          .translate(150, 0, 0)
          .rotateY((i / 6) * Math.PI * 2),
      ),
    ),
    hazy(new MeshStandardNodeMaterial({ color: 0xf4f0e6, roughness: 0.35 })),
  );

  // Three ribbons that fade into the sky where the air ends.
  const ribbon = new MeshStandardNodeMaterial({ roughness: 0.3, metalness: 0.4, color: 0xdfe6e6 });
  ribbon.transparent = true;
  ribbon.fog = false;
  const fade = smoothstep(HEIGHT * 0.98, HEIGHT * 0.25, height);
  ribbon.opacityNode = fade.mul(0.85);
  const pulse = smoothstep(0.985, 1, fract(height.div(900).sub(windTime.mul(0.12))));
  ribbon.emissiveNode = vec3(0.65, 0.95, 1).mul(pulse.mul(3).add(dusk.mul(0.35)));
  const tether = new Mesh(
    merged(
      ...[0, 1, 2].map((i) => {
        const angle = (i / 3) * Math.PI * 2;
        return new CylinderGeometry(1.5, 2.4, HEIGHT, 6, 40, true).translate(
          Math.cos(angle) * 8,
          HEIGHT / 2 + HARBOUR_TOP - 60,
          Math.sin(angle) * 8,
        );
      }),
    ),
    ribbon,
  );

  // Climbers move up and down the tether, evenly spread.
  const count = 14;
  const capsule = new SphereGeometry(1, 20, 14).scale(17, 34, 17);
  const geometry = new InstancedBufferGeometry();
  geometry.index = capsule.index;
  for (const name of ['position', 'normal', 'uv']) {
    geometry.setAttribute(name, capsule.getAttribute(name));
  }
  const offsets = new Float32Array(count).map((_, i) => i / count);
  geometry.setAttribute('offset', new InstancedBufferAttribute(offsets, 1));
  geometry.instanceCount = count;
  const offset = attribute<'float'>('offset', 'float');
  const up = step(0.5, fract(offset.mul(count / 2)));
  const travel = fract(offset.add(windTime.mul(0.0035).mul(up.mul(2).sub(1))));
  const climber = new MeshStandardNodeMaterial({ color: 0xffffff, roughness: 0.25 });
  climber.fog = false;
  climber.positionNode = vec3(positionGeometry).add(
    vec3(up.mul(36).sub(18), travel.mul(HEIGHT * 0.62).add(HARBOUR_TOP), 0),
  );
  const window = smoothstep(0.1, 0.07, uv().y.sub(0.5).abs());
  climber.emissiveNode = vec3(1, 0.82, 0.5).mul(
    window.mul(1.4).add(0.12).mul(dusk.mul(2).add(0.6)),
  );
  climber.opacityNode = smoothstep(float(HEIGHT * 0.66), HEIGHT * 0.3, positionLocal.y);
  climber.transparent = true;
  const climbers = new Mesh(geometry, climber);

  // The station in orbit, only a small star from here.
  const star = new MeshStandardNodeMaterial({ color: 0x000000 });
  star.fog = false;
  star.emissiveNode = vec3(1, 0.96, 0.85).mul(dusk.mul(5).add(1.6));
  const station = new Mesh(new SphereGeometry(26, 16, 12), star);
  station.position.y = HEIGHT * 0.94;

  group.add(harbour, rings, tether, climbers, station);
  for (const mesh of [harbour, rings, tether, climbers, station]) mesh.frustumCulled = false;
  return group;
}
