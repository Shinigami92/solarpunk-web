import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Mesh,
  MeshStandardNodeMaterial,
  SRGBColorSpace,
} from 'three/webgpu';
import type { CityPlan } from '../world/plan/plan.ts';
import {
  ENAMEL,
  nameStreets,
  PLATE,
  platesOf,
  type Plate,
  type StreetName,
} from '../world/street/names.ts';
import { NEAR_LAYER } from './layers.ts';

/** The picture with all plates: columns and rows of cells with the shape of a plate. */
const COLUMNS = 5;
const CELL = { width: 408, height: 66 };
const CREAM = '#fff6e0';
/** Bevelled corners, in metres. */
const CORNER = 0.035;

function paintPlates(streets: readonly StreetName[]) {
  const rows = Math.ceil((streets.length + 1) / COLUMNS);
  const canvas = document.createElement('canvas');
  canvas.width = COLUMNS * CELL.width;
  canvas.height = rows * CELL.height;
  const context = canvas.getContext('2d');
  const cells = new Map<string, readonly [x: number, y: number]>();
  if (context) {
    // The free cells stay cream. The edges and the holders take their colour from there.
    context.fillStyle = CREAM;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.textAlign = 'center';
    context.textBaseline = 'middle';
  }
  for (const [i, { name, district }] of streets.entries()) {
    const x = (i % COLUMNS) * CELL.width;
    const y = Math.floor(i / COLUMNS) * CELL.height;
    cells.set(name, [x, y]);
    if (!context) continue;
    context.fillStyle = ENAMEL[district];
    context.fillRect(x, y, CELL.width, CELL.height);
    context.strokeStyle = CREAM;
    context.lineWidth = 3;
    context.beginPath();
    context.roundRect(x + 7, y + 7, CELL.width - 14, CELL.height - 14, 9);
    context.stroke();
    let size = 41;
    const font = (): string =>
      `600 ${size}px 'Avenir Next', 'Century Gothic', 'Segoe UI', sans-serif`;
    context.font = font();
    size = Math.min(size, (size * (CELL.width - 44)) / context.measureText(name).width);
    context.font = font();
    context.fillStyle = CREAM;
    context.fillText(name, x + CELL.width / 2, y + CELL.height / 2 + 2);
  }
  return { canvas, cells };
}

/** Enamel plates with the names of the streets, on top of the signposts at their corners. */
export function createStreetPlates(plan: CityPlan): Mesh {
  const names = [...nameStreets(plan.streets).values()];
  const posts = plan.furniture
    .filter(({ kind }) => kind === 'post')
    .map((post) => ({ post, plates: platesOf(post, names) }));
  const shown = new Set(posts.flatMap(({ plates }) => plates.map(({ name }) => name)));
  // Parts of one way along the water share a plate.
  const streets = [...new Map(names.map((street) => [street.name, street])).values()].filter(
    ({ name }) => shown.has(name),
  );
  const { canvas, cells } = paintPlates(streets);
  const plain = [(canvas.width - 20) / canvas.width, 20 / canvas.height] as const;

  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  type Corner = readonly [x: number, y: number, z: number, u: number, v: number];
  const face = (corners: readonly Corner[], n: readonly [number, number, number]): void => {
    const first = position.length / 3;
    for (const [x, y, z, u, v] of corners) {
      position.push(x, y, z);
      normal.push(...n);
      uv.push(u, v);
    }
    for (let i = 2; i < corners.length; i++) index.push(first, first + i - 1, first + i);
  };

  const { half, high, thick } = PLATE;
  const outline = [
    [-half + CORNER, -high],
    [half - CORNER, -high],
    [half, -high + CORNER],
    [half, high - CORNER],
    [half - CORNER, high],
    [-half + CORNER, high],
    [-half, high - CORNER],
    [-half, -high + CORNER],
  ] as const;
  const addPlate = (post: { x: number; y: number; z: number }, plate: Plate): void => {
    const c = Math.cos(plate.angle);
    const s = Math.sin(plate.angle);
    const cell = cells.get(plate.name)!;
    const at = (along: number, up: number, off: number): readonly [number, number, number] => [
      post.x + c * along - s * off,
      post.y + plate.height + up,
      post.z + s * along + c * off,
    ];
    for (const side of [1, -1]) {
      // Seen from behind, the plate starts at its other end.
      const corners = outline.map(([a, up]): Corner => [
        ...at(a * side, up, thick * side),
        (cell[0] + (a / half + 1) * 0.5 * CELL.width) / canvas.width,
        1 - (cell[1] + (1 - up / high) * 0.5 * CELL.height) / canvas.height,
      ]);
      face(corners, [-s * side, 0, c * side]);
    }
    for (const [i, [a, up]] of outline.entries()) {
      const [b, to] = outline[(i + 1) % outline.length]!;
      const length = Math.hypot(b - a, to - up);
      const [na, nu] = [(to - up) / length, (a - b) / length];
      face(
        [
          [...at(a, up, thick), ...plain],
          [...at(a, up, -thick), ...plain],
          [...at(b, to, -thick), ...plain],
          [...at(b, to, thick), ...plain],
        ],
        [c * na, nu, s * na],
      );
    }
  };
  /** The thin rod that holds the plates, from the tip of the post up to a small knob. */
  const addRod = (post: { x: number; y: number; z: number }, top: number): void => {
    const r = 0.022;
    for (let i = 0; i < 6; i++) {
      const [a, b] = [(i / 6) * Math.PI * 2, ((i + 1) / 6) * Math.PI * 2];
      const side = (angle: number, y: number): Corner => [
        post.x + Math.cos(angle) * r,
        post.y + y,
        post.z + Math.sin(angle) * r,
        ...plain,
      ];
      const middle = (a + b) / 2;
      face(
        [side(b, 2.9), side(a, 2.9), side(a, top), side(b, top)],
        [Math.cos(middle), 0, Math.sin(middle)],
      );
      face(
        [side(b, top), side(a, top), [post.x, post.y + top + 0.03, post.z, ...plain]],
        [0, 1, 0],
      );
    }
  };
  for (const { post, plates } of posts) {
    if (plates.length === 0) continue;
    for (const plate of plates) addPlate(post, plate);
    addRod(post, plates.at(-1)!.height + high + 0.03);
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
    roughness: 0.35,
    // Readable in the evening too.
    emissive: 0xfff3d6,
    emissiveMap: map,
    emissiveIntensity: 0.16,
  });
  const mesh = new Mesh(geometry, material);
  mesh.name = 'street plates';
  mesh.layers.set(NEAR_LAYER);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
