import * as THREE from 'three';
import { buildBridge, planBridges } from '../../src/world/architecture/bridge.ts';
import { buildBuilding } from '../../src/world/architecture/building.ts';
import { buildQuay, planQuays } from '../../src/world/architecture/quay.ts';
import type { Lot } from '../../src/world/plan/buildings.ts';
import type { DistrictId } from '../../src/world/plan/layout.ts';
import { createPlan } from '../../src/world/plan/plan.ts';
import { SurfaceBuilder } from '../../src/world/surface.ts';
import { toMeshes } from './materials.ts';

/**
 * Shows generated buildings with a low warm sun.
 * ?district=centre: a street with real lots of one district, placed side by side
 * ?x=0&z=0: the real city around a place
 * &from=x,y,z&to=x,y,z: camera, &lod=1: a fixed level of detail
 */
const query = new URLSearchParams(location.search);
const vector = (name: string, fallback: string): THREE.Vector3 =>
  new THREE.Vector3(...(query.get(name) ?? fallback).split(',').map(Number));

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.AgXToneMapping;
renderer.toneMappingExposure = 1.25;
document.body.append(renderer.domElement);

const scene = new THREE.Scene();
const sunDirection = vector('sun', '-0.55,0.42,0.62').normalize();
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(900, 48, 24),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { sun: { value: sunDirection } },
    vertexShader: `varying vec3 p; void main() { p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec3 p; uniform vec3 sun; void main() {
      float h = max(p.y, 0.0);
      vec3 c = mix(vec3(1.0, 0.82, 0.62), vec3(0.32, 0.52, 0.82), pow(h, 0.45));
      float s = max(dot(normalize(p), sun), 0.0);
      c += vec3(1.0, 0.6, 0.3) * (pow(s, 6.0) * 0.45 + pow(s, 400.0) * 8.0);
      if (p.y < 0.0) c = vec3(0.45, 0.40, 0.33);
      gl_FragColor = vec4(c, 1.0); }`,
  }),
);
scene.add(sky);
const pmrem = new THREE.PMREMGenerator(renderer);
const skyScene = new THREE.Scene();
skyScene.add(sky.clone());
scene.environment = pmrem.fromScene(skyScene, 0, 1, 2000).texture;
scene.environmentIntensity = 0.62;
scene.fog = new THREE.Fog('#e8cfae', 160, 1100);

const camera = new THREE.PerspectiveCamera(
  Number(query.get('fov') ?? 62),
  innerWidth / innerHeight,
  0.1,
  3000,
);
const sun = new THREE.DirectionalLight('#ffd2a0', 4.2);
sun.castShadow = true;
sun.shadow.mapSize.set(8192, 8192);
sun.shadow.bias = -0.0002;
sun.shadow.normalBias = 0.03;
sun.shadow.radius = 3;
scene.add(sun, sun.target);

const plan = createPlan();
const buildings = plan.lots.filter(({ floors, roof }) => floors > 0 && roof !== 'tower');
const started = performance.now();
const builder = new SurfaceBuilder();
const district = query.get('district') as DistrictId | null;
const fixed = query.get('lod');
const centre = new THREE.Vector3();

if (district) {
  const only = query.get('roof');
  const chosen = buildings.filter(
    (lot) => lot.district === district && (!only || lot.roof === only),
  );
  const skip = Number(query.get('skip') ?? 0);
  const gap = district === 'terraces' || district === 'energy' || district === 'wetlands' ? 7 : 0.8;
  const cursor = [-46, -46];
  for (let i = 0; i < 20; i++) {
    const source = chosen[(skip + i * 17) % chosen.length]!;
    const side = cursor[0]! <= cursor[1]! ? 0 : 1;
    const x = cursor[side]! + source.width / 2;
    if (x > 52) break;
    cursor[side] = x + source.width / 2 + gap;
    const sign = side === 0 ? -1 : 1;
    const lot: Lot = {
      ...source,
      x,
      y: 0,
      z: sign * (5.2 + source.depth / 2),
      facing: (-sign * Math.PI) / 2,
    };
    buildBuilding(builder, lot, Number(fixed ?? 0) as 0 | 1 | 2 | 3, () => 0);
  }
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(600, 600),
    new THREE.MeshStandardMaterial({ color: '#b7a88c', roughness: 0.95 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  camera.position.copy(vector('from', '-26,1.7,1.5'));
  camera.lookAt(vector('to', '10,6,-4'));
} else {
  const start = plan.waters.find(({ id }) => id === query.get('along'))?.line;
  const middle = Math.floor(Number(query.get('t') ?? 0.5) * ((start?.x.length ?? 1) - 1));
  const x = start?.x[middle] ?? Number(query.get('x') ?? 0);
  const z = start?.z[middle] ?? Number(query.get('z') ?? 0);
  const y = plan.height.sample(x, z);
  const radius = Number(query.get('radius') ?? 220);
  centre.set(x, y, z);
  for (const lot of buildings) {
    const distance = Math.hypot(lot.x - x, lot.z - z);
    if (distance > radius) continue;
    const lod = fixed ? Number(fixed) : distance < 70 ? 0 : distance < 150 ? 1 : 2;
    buildBuilding(builder, lot, lod as 0 | 1 | 2 | 3, (a, b) => plan.height.sample(a, b));
  }
  const near = (place: { x: number; z: number }): boolean =>
    Math.hypot(place.x - x, place.z - z) < radius;
  const level = Number(fixed ?? 0) as 0 | 1 | 2 | 3;
  for (const bridge of planBridges(plan)) if (near(bridge)) buildBridge(builder, bridge, level);
  for (const quay of planQuays(plan)) if (near(quay)) buildQuay(builder, quay, level);
  const count = radius;
  const land = new THREE.PlaneGeometry(radius * 2, radius * 2, count, count);
  land.rotateX(-Math.PI / 2);
  land.translate(x, 0, z);
  const position = land.getAttribute('position');
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const a = position.getX(i);
    const b = position.getZ(i);
    position.setY(i, plan.height.sample(a, b));
    const paved = plan.streetEdge.sample(a, b) < 0.5;
    colors.set(paved ? [0.45, 0.38, 0.28] : [0.16, 0.24, 0.08], i * 3);
  }
  land.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  land.computeVertexNormals();
  const ground = new THREE.Mesh(
    land,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }),
  );
  ground.receiveShadow = true;
  scene.add(ground);
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 2, radius * 2),
    new THREE.MeshStandardMaterial({ color: '#2c5a56', roughness: 0.08, metalness: 0.2 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(x, 0, z);
  scene.add(water);
  const along = plan.waters.find(({ id }) => id === query.get('along'));
  if (along) {
    // Over the middle of a river or canal: &t=0.4&up=2&ahead=8
    const { line } = along;
    const i = Math.floor(Number(query.get('t') ?? 0.5) * (line.x.length - 1));
    const k = Math.min(line.x.length - 1, Math.max(0, i + Number(query.get('ahead') ?? 8)));
    centre.set(line.x[i]!, 0, line.z[i]!);
    camera.position.set(line.x[i]!, Number(query.get('up') ?? 2), line.z[i]!);
    camera.lookAt(line.x[k]!, Number(query.get('look') ?? 2.5), line.z[k]!);
  } else {
    camera.position.copy(vector('from', '0,1.7,0')).add(centre);
    camera.lookAt(vector('to', '20,4,0').add(centre));
  }
}

const mesh = builder.build();
console.log(`${mesh.index.length / 3} triangles in ${(performance.now() - started).toFixed(0)} ms`);
scene.add(toMeshes(mesh));
const reach = Number(query.get('shadow') ?? 75);
sun.position.copy(centre).addScaledVector(sunDirection, 300);
sun.target.position.copy(centre);
Object.assign(sun.shadow.camera, {
  left: -reach,
  right: reach,
  top: reach,
  bottom: -reach,
  near: 1,
  far: 700,
});
renderer.render(scene, camera);
document.title = 'ready';
