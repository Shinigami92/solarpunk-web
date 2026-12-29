import { cameraPosition, normalWorld, positionWorld, pow, texture } from 'three/tsl';
import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshStandardNodeMaterial,
  PlaneGeometry,
  Sphere,
  SRGBColorSpace,
  Vector3,
  type Material,
  type Node,
} from 'three/webgpu';
import type { DataOf, PartOfWay } from '../../world/harbour/data.ts';
import type { SurfaceMesh } from '../../world/surface.ts';
import { lay } from '../cistern/head.ts';
import { NEAR_LAYER } from '../layers.ts';

/** Builds one part of the journey in a worker. */
export function loadPart<K extends PartOfWay>(part: K): Promise<DataOf[K]> {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  return new Promise((resolve, reject) => {
    worker.addEventListener('message', ({ data }: MessageEvent<DataOf[K]>) => {
      worker.terminate();
      resolve(data);
    });
    worker.addEventListener('error', (event) => {
      worker.terminate();
      reject(new Error(event.message));
    });
    worker.postMessage(part);
  });
}

/** Clear glass that is only visible where it is seen at a flat angle. */
export function createClearGlass(
  tint = 0xcfeee8,
  base = 0.05,
  edge = 0.42,
): MeshStandardNodeMaterial {
  const glass = new MeshStandardNodeMaterial({
    color: new Color(tint),
    roughness: 0.05,
    metalness: 0,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  });
  const view = cameraPosition.sub(positionWorld).normalize();
  const facing = normalWorld.dot(view).abs().clamp(0, 1);
  glass.opacityNode = pow(facing.oneMinus(), 3).mul(edge).add(base) as never;
  return glass;
}

export const place = (
  data: SurfaceMesh,
  material: Material,
  parent: Group,
  shadow = true,
): Mesh => {
  const mesh = new Mesh(lay(data), material);
  mesh.castShadow = shadow;
  mesh.receiveShadow = shadow;
  parent.add(mesh);
  return mesh;
};

/**
 * Cuts a round place into its middle and pieces like those of a cake, so that nothing is drawn of
 * what lies behind the player or outside of a shadow map. All pieces share their vertices.
 */
export function placeRound(
  data: SurfaceMesh,
  material: Material,
  parent: Group,
  pieces: number,
  middle: number,
): void {
  const whole = lay(data);
  const { index, position } = data;
  const lists: number[][] = Array.from({ length: pieces + 1 }, () => []);
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i]! * 3, index[i + 1]! * 3, index[i + 2]! * 3];
    const x = (position[a]! + position[b]! + position[c]!) / 3;
    const z = (position[a + 2]! + position[b + 2]! + position[c + 2]!) / 3;
    const turn = Math.atan2(z, x) / (Math.PI * 2) + 1;
    const piece = Math.hypot(x, z) < middle ? pieces : Math.floor(turn * pieces) % pieces;
    lists[piece]!.push(index[i]!, index[i + 1]!, index[i + 2]!);
  }
  const point = new Vector3();
  for (const list of lists) {
    if (list.length === 0) continue;
    const geometry = new BufferGeometry();
    for (const [name, values] of Object.entries(whole.attributes))
      geometry.setAttribute(name, values);
    geometry.setIndex(new BufferAttribute(new Uint32Array(list), 1));
    const box = new Box3();
    for (const i of list) box.expandByPoint(point.fromArray(position, i * 3));
    geometry.boundingSphere = box.getBoundingSphere(new Sphere());
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
  }
}

/** The climber with its glass and two leaves of a door that slide apart. */
export class ClimberModel {
  readonly group = new Group();
  private readonly leaves: Mesh[];
  private open = 1;

  constructor(
    parts: { climber: SurfaceMesh; glass: SurfaceMesh; doors: SurfaceMesh[] },
    structures: Material,
    glass: Material,
  ) {
    const { group } = this;
    place(parts.climber, structures, group);
    const add = (data: SurfaceMesh): Mesh => {
      const mesh = place(data, glass, group, false);
      mesh.layers.set(NEAR_LAYER);
      mesh.renderOrder = 13;
      return mesh;
    };
    add(parts.glass);
    this.leaves = parts.doors.map(add);
  }

  /** Slides the door towards open or closed. */
  update(delta: number, open: boolean): void {
    this.open = Math.min(1, Math.max(0, this.open + (open ? delta : -delta) * 1.4));
    const eased = this.open * this.open * (3 - 2 * this.open);
    this.leaves[0]!.rotation.y = -0.34 * eased;
    this.leaves[1]!.rotation.y = 0.34 * eased;
  }
}

/** A board with one or two lines of text, seen from +z. */
export function createBoard(
  title: string,
  below: string,
  width: number,
  height: number,
  dusk: Node<'float'>,
): Mesh {
  const canvas = document.createElement('canvas');
  const scale = 256;
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#0d3b3d';
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.strokeStyle = '#d9a955';
  c.lineWidth = canvas.height * 0.025;
  const inset = canvas.height * 0.06;
  c.strokeRect(inset, inset, canvas.width - 2 * inset, canvas.height - 2 * inset);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#fff4dc';
  const write = (text: string, size: number, y: number, weight: number, room = 0.86): void => {
    c.font = `${weight} ${size}px "Avenir Next", "Segoe UI", system-ui, sans-serif`;
    const wide = c.measureText(text).width;
    if (wide > canvas.width * room) {
      const smaller = (size * canvas.width * room) / wide;
      c.font = `${weight} ${smaller}px "Avenir Next", "Segoe UI", system-ui, sans-serif`;
    }
    c.fillText(text, canvas.width / 2, y);
  };
  write(title, canvas.height * (below ? 0.4 : 0.52), canvas.height * (below ? 0.38 : 0.52), 600);
  if (below) {
    c.fillStyle = '#9fe6d2';
    write(below, canvas.height * 0.2, canvas.height * 0.74, 500, 0.8);
  }
  const image = new CanvasTexture(canvas);
  image.colorSpace = SRGBColorSpace;
  image.anisotropy = 8;
  const material = new MeshStandardNodeMaterial({ map: image, roughness: 0.4 });
  // The letters glow in the evening. By day the sun is enough.
  material.emissiveNode = texture(image).rgb.mul(dusk.mul(0.5).add(0.05)) as never;
  const mesh = new Mesh(new PlaneGeometry(width, height), material);
  mesh.name = title;
  return mesh;
}
