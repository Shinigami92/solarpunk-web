import * as THREE from 'three';
import { SURFACES, type SurfaceMesh, type SurfaceName } from '../../src/world/surface.ts';

/** Simple stand-ins for the real city material: a colour and a pattern per surface. */

type Paint2d = (c: CanvasRenderingContext2D, size: number) => void;

function texture(metres: number, paint: Paint2d): THREE.Texture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#fff';
  context.fillRect(0, 0, size, size);
  paint(context, size);
  const result = new THREE.CanvasTexture(canvas);
  result.wrapS = THREE.RepeatWrapping;
  result.wrapT = THREE.RepeatWrapping;
  result.repeat.set(1 / metres, 1 / metres);
  result.anisotropy = 8;
  result.colorSpace = THREE.SRGBColorSpace;
  return result;
}

const speckle = (c: CanvasRenderingContext2D, size: number, strength: number, dot = 3): void => {
  for (let i = 0; i < 5000; i++) {
    c.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},${Math.random() * strength})`;
    c.fillRect(Math.random() * size, Math.random() * size, dot, dot);
  }
};
const lines = (
  columns: number,
  rows: number,
  shade: string,
  width: number,
  offset = 0,
): Paint2d => {
  return (c, size) => {
    for (let r = 0; r < rows; r++) {
      for (let k = 0; k < columns; k++) {
        c.fillStyle = `rgba(90,60,30,${Math.random() * 0.16})`;
        const x = ((k + (r % 2) * offset) * size) / columns;
        c.fillRect(x, (r * size) / rows, size / columns, size / rows);
      }
    }
    c.fillStyle = shade;
    for (let r = 0; r < rows; r++) {
      if (rows > 1) c.fillRect(0, (r * size) / rows, size, width);
      for (let k = 0; k < columns; k++) {
        const x = ((k + (r % 2) * offset) * size) / columns;
        if (columns > 1) c.fillRect(x, (r * size) / rows, width, size / rows);
      }
    }
    speckle(c, size, 0.05);
  };
};
const room: Paint2d = (c, size) => {
  const gradient = c.createLinearGradient(0, 0, 0, size);
  gradient.addColorStop(0, '#6b5a48');
  gradient.addColorStop(0.55, '#43403c');
  gradient.addColorStop(1, '#2b2a28');
  c.fillStyle = gradient;
  c.fillRect(0, 0, size, size);
};
const plants: Paint2d = (c, size) => {
  c.fillStyle = '#5f7a35';
  c.fillRect(0, 0, size, size);
  for (let i = 0; i < 9000; i++) {
    const g = 70 + Math.random() * 110;
    c.fillStyle = `rgb(${g * (0.55 + Math.random() * 0.35)},${g},${g * 0.35})`;
    c.beginPath();
    c.arc(Math.random() * size, Math.random() * size, 2 + Math.random() * 6, 0, 7);
    c.fill();
  }
};

interface Look {
  color: string;
  rough: number;
  metal?: number;
  map?: THREE.Texture;
  opacity?: number;
  emissive?: string;
}

const LOOKS: Record<SurfaceName, Look> = {
  limestone: {
    color: '#e2d6be',
    rough: 0.85,
    map: texture(2.4, lines(3, 6, 'rgba(80,60,40,.3)', 3, 0.5)),
  },
  plaster: { color: '#f0ebe0', rough: 0.9, map: texture(3, (c, s) => speckle(c, s, 0.05, 6)) },
  brick: {
    color: '#b9724f',
    rough: 0.9,
    map: texture(1, lines(4, 14, 'rgba(235,215,190,.55)', 4, 0.5)),
  },
  terracotta: {
    color: '#c67a52',
    rough: 0.5,
    map: texture(0.8, lines(4, 4, 'rgba(60,30,20,.4)', 4)),
  },
  timber: { color: '#a9794c', rough: 0.65, map: texture(1.12, lines(8, 1, 'rgba(40,20,5,.6)', 5)) },
  beam: { color: '#c79a63', rough: 0.6, map: texture(0.5, lines(1, 8, 'rgba(90,50,20,.3)', 3)) },
  copper: {
    color: '#7fae99',
    rough: 0.5,
    metal: 0.4,
    map: texture(2.4, lines(4, 1, 'rgba(30,60,50,.45)', 4)),
  },
  brass: { color: '#d8ad5e', rough: 0.3, metal: 1 },
  iron: { color: '#3c423f', rough: 0.55, metal: 0.4 },
  rooftile: {
    color: '#b86a45',
    rough: 0.8,
    map: texture(1.6, lines(8, 6, 'rgba(50,20,10,.5)', 6, 0.5)),
  },
  slate: {
    color: '#6b7276',
    rough: 0.6,
    map: texture(1.6, lines(6, 8, 'rgba(10,10,20,.5)', 4, 0.5)),
  },
  planter: { color: '#ffffff', rough: 1, map: texture(2, plants) },
  solar: {
    color: '#22385a',
    rough: 0.12,
    metal: 0.3,
    map: texture(1.2, lines(6, 6, 'rgba(230,240,255,.35)', 3)),
  },
  window: { color: '#ffffff', rough: 0.06, metal: 0.1, map: texture(3, room) },
  glass: { color: '#dcefe9', rough: 0.05, opacity: 0.28 },
  fabric: { color: '#ffffff', rough: 0.9 },
  cobble: { color: '#a59a88', rough: 0.9 },
  paving: {
    color: '#d3c5aa',
    rough: 0.85,
    map: texture(1.8, lines(3, 3, 'rgba(60,50,40,.4)', 4, 0.5)),
  },
  gravel: { color: '#cdbf9f', rough: 1 },
  grass: { color: '#7d9a4a', rough: 1 },
  earth: { color: '#77583d', rough: 1 },
  rock: { color: '#a39a88', rough: 1 },
  mosaic: {
    color: '#6fa6a0',
    rough: 0.25,
    map: texture(0.6, lines(14, 14, 'rgba(255,245,225,.7)', 4)),
  },
  emissive: { color: '#ffe0b0', rough: 0.5, emissive: '#ffb861' },
  ceramic: {
    color: '#f4f0e8',
    rough: 0.28,
    map: texture(3.4, lines(2, 2, 'rgba(90,90,90,.25)', 2)),
  },
  curtain: { color: '#ffffff', rough: 0.08, metal: 0.1, map: texture(3.4, room) },
  lightline: { color: '#ffd9a0', rough: 0.5, emissive: '#ffb050' },
};

const materials = SURFACES.map((name) => {
  const { color, rough, metal = 0, map, opacity, emissive } = LOOKS[name];
  const material = new THREE.MeshStandardMaterial({
    color,
    roughness: rough,
    metalness: metal,
    vertexColors: true,
    map: map ?? null,
    shadowSide: THREE.DoubleSide,
  });
  if (opacity !== undefined)
    Object.assign(material, { transparent: true, opacity, depthWrite: false });
  if (emissive) {
    material.emissive.set(emissive);
    material.emissiveIntensity = 1.6;
  }
  return material;
});

/** One mesh per surface, because the stand-in materials can't share a shader. */
export function toMeshes(mesh: SurfaceMesh): THREE.Group {
  const group = new THREE.Group();
  const lists = SURFACES.map((): number[] => []);
  for (let i = 0; i < mesh.index.length; i += 3) {
    lists[mesh.surface[mesh.index[i]! * 4]!]!.push(
      mesh.index[i]!,
      mesh.index[i + 1]!,
      mesh.index[i + 2]!,
    );
  }
  const color = mesh.color.slice();
  for (let i = 0; i < mesh.surface.length / 4; i++) {
    const id = mesh.surface[i * 4]!;
    const lit = SURFACES[id] === 'window' || SURFACES[id] === 'curtain';
    const seed = mesh.surface[i * 4 + 3]!;
    const shade =
      mesh.surface[i * 4 + 1]! ** 1.2 * (lit ? 0.6 + seed * (seed > 0.6 ? 2.2 : 0.7) : 1);
    for (let k = 0; k < 3; k++) color[i * 3 + k]! *= shade;
  }
  const position = new THREE.BufferAttribute(mesh.position, 3);
  const normal = new THREE.BufferAttribute(mesh.normal, 3);
  const uv = new THREE.BufferAttribute(mesh.uv, 2);
  const tint = new THREE.BufferAttribute(color, 3);
  lists.forEach((list, id) => {
    if (list.length === 0) return;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', position);
    geometry.setAttribute('normal', normal);
    geometry.setAttribute('uv', uv);
    geometry.setAttribute('color', tint);
    geometry.setIndex(list);
    const object = new THREE.Mesh(geometry, materials[id]);
    object.castShadow = SURFACES[id] !== 'glass';
    object.receiveShadow = true;
    object.frustumCulled = false;
    group.add(object);
  });
  return group;
}
