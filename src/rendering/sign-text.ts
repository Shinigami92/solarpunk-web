import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Mesh,
  MeshStandardNodeMaterial,
  SRGBColorSpace,
} from 'three/webgpu';
import { ARM, armsOf, distanceLabel } from '../world/street/signs.ts';
import type { Furniture } from '../world/street/furniture.ts';
import { NEAR_LAYER } from './layers.ts';

const SIZE = 1024;
const ROW = 80;
/** Columns of the picture: names on the left, distances in two columns on the right. */
const NAME = 460;
const DISTANCE = 150;
/** Where the words start and end on an arm, in metres from the post. */
const WORDS = { name: [0.15, 0.9], distance: [0.92, 1.165] } as const;
const LETTERS = 0.065;

interface Cell {
  x: number;
  y: number;
  width: number;
}

/** Paints every word once and tells where it is. */
function paintWords(names: readonly string[], distances: readonly string[]) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const context = canvas.getContext('2d');
  const cells = new Map<string, Cell>();
  const add = (word: string, cell: Cell): void => {
    cells.set(word, cell);
    if (!context) return;
    let size = 58;
    const font = (): string =>
      `600 ${size}px 'Avenir Next', 'Century Gothic', 'Segoe UI', sans-serif`;
    context.font = font();
    size = Math.min(size, (size * (cell.width - 16)) / context.measureText(word).width);
    context.font = font();
    context.fillText(word, cell.x + 8, cell.y + ROW / 2 + 2);
  };
  if (context) {
    // The colour stays the same where nothing is painted, so that the edges don't get dark.
    context.fillStyle = 'rgb(255 249 232 / 0.4%)';
    context.fillRect(0, 0, SIZE, SIZE);
    context.fillStyle = '#fff9e8';
    context.textBaseline = 'middle';
  }
  names.forEach((name, i) => add(name, { x: 0, y: i * ROW, width: NAME }));
  distances.forEach((distance, i) =>
    add(distance, { x: NAME + (i % 2) * DISTANCE, y: (i >> 1) * ROW, width: DISTANCE }),
  );
  return { canvas, cells };
}

/** The writing on all signposts of the city, on both sides of each arm. */
export function createSignTexts(furniture: readonly Furniture[]): Mesh {
  const arms = furniture
    .filter(({ kind }) => kind === 'post')
    .flatMap((post) =>
      armsOf(post.x, post.z).map((arm) => ({ post, arm, label: distanceLabel(arm.distance) })),
    );
  const { canvas, cells } = paintWords(
    [...new Set(arms.map(({ arm }) => arm.name))],
    [...new Set(arms.map(({ label }) => label))],
  );
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (const { post, arm, label } of arms) {
    const c = Math.cos(arm.angle);
    const s = Math.sin(arm.angle);
    // The arms sit slightly in front of the post, see `post` in `small.ts`.
    const x = post.x + Math.cos(post.angle) * ARM.side;
    const z = post.z + Math.sin(post.angle) * ARM.side;
    for (const side of [1, -1]) {
      const off = side * (ARM.thick + 0.004);
      for (const [word, [from, to]] of [
        [arm.name, WORDS.name],
        [label, WORDS.distance],
      ] as const) {
        const cell = cells.get(word)!;
        const first = position.length / 3;
        for (const [right, up] of [
          [0, -1],
          [1, -1],
          [1, 1],
          [0, 1],
        ] as const) {
          // Seen from behind, the tip is on the left.
          const along = side > 0 === right > 0 ? to : from;
          position.push(
            x + c * along - s * off,
            post.y + arm.height + up * LETTERS,
            z + s * along + c * off,
          );
          normal.push(-s * side, 0, c * side);
          uv.push((cell.x + right * cell.width) / SIZE, 1 - (cell.y + (up < 0 ? ROW : 0)) / SIZE);
        }
        index.push(first, first + 1, first + 2, first, first + 2, first + 3);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  geometry.setIndex(index);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  const material = new MeshStandardNodeMaterial({
    map,
    roughness: 0.7,
    transparent: true,
    // Readable in the evening too.
    emissive: 0xfff3d6,
    emissiveMap: map,
    emissiveIntensity: 0.25,
    depthWrite: false,
  });
  const mesh = new Mesh(geometry, material);
  mesh.name = 'sign texts';
  mesh.layers.set(NEAR_LAYER);
  mesh.receiveShadow = true;
  return mesh;
}
