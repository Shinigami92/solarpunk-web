import { float, mix, texture, uv } from 'three/tsl';
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Mesh,
  MeshStandardNodeMaterial,
  type Node,
} from 'three/webgpu';
import {
  MAP_BOARD,
  NAME_BOARD,
  onStation,
  PANE_X,
  PANES,
  TOTEM,
  TOWARDS_BOARD,
} from '../../world/life/station-model.ts';
import type { Station } from '../../world/life/stations.ts';
import type { Vec3 } from '../../world/surface.ts';
import { NEAR_LAYER } from '../layers.ts';
import { MAP_LINE, mapPlace, paintStations, type Cell } from './station-art.ts';

/** Names, line maps and stained glass at all tram stops, in one mesh. */
export function createStationArt(stations: readonly Station[], dusk: Node<'float'>): Mesh {
  const lines = [...new Map(stations.map(({ line }) => [line.join(), line])).values()];
  const art = paintStations(
    [...new Set(stations.map(({ name }) => name))],
    [...new Set(stations.map(({ towards }) => towards))],
    lines,
  );
  const [width, height] = art.size;
  const position: number[] = [];
  const normal: number[] = [];
  const coordinates: number[] = [];
  const index: number[] = [];

  for (const station of stations) {
    const c = Math.cos(station.angle);
    const s = Math.sin(station.angle);
    /**
     * Picture on a flat board. The corners are in the frame of the platform: upper left, upper
     * right, lower right and lower left for whoever looks at it. `front` is where it looks to.
     */
    const put = (corners: readonly Vec3[], cell: Cell, front: Vec3): void => {
      const first = position.length / 3;
      corners.forEach(([a, y, b], k) => {
        position.push(station.x + a * c - b * s, station.y + y, station.z + a * s + b * c);
        normal.push(front[0] * c - front[2] * s, front[1], front[0] * s + front[2] * c);
        const right = k === 1 || k === 2 ? 1 : 0;
        const down = k > 1 ? 1 : 0;
        coordinates.push(
          (cell.x + 0.5 + right * (cell.width - 1)) / width,
          1 - (cell.y + 0.5 + down * (cell.height - 1)) / height,
        );
      });
      index.push(first, first + 2, first + 1, first, first + 3, first + 2);
    };
    /** Board in the wall at the back. Whoever looks at it from the track has +z on the left. */
    const board = (
      x: number,
      y: number,
      b: number,
      half: number,
      tall: number,
      cell: Cell,
    ): void => {
      const [a, up] = onStation(station, x, y, b);
      put(
        [
          [a, up + tall, b + half],
          [a, up + tall, b - half],
          [a, up - tall, b - half],
          [a, up - tall, b + half],
        ],
        cell,
        [1, 0, 0],
      );
    };
    const name = art.names.get(station.name)!;
    const towards = art.towards.get(station.towards)!;
    board(NAME_BOARD.x + 0.003, NAME_BOARD.y, 0, NAME_BOARD.half, NAME_BOARD.tall, name);
    board(
      NAME_BOARD.x + 0.003,
      TOWARDS_BOARD.y,
      0,
      TOWARDS_BOARD.half,
      TOWARDS_BOARD.tall,
      towards,
    );
    const { x, y, b, half, tall } = MAP_BOARD;
    board(x + 0.003, y, b, half, tall, art.plates.get(station.line.join())!);
    // A small sun marks this stop.
    const at = mapPlace(station.index, station.line.length);
    board(
      x + 0.006,
      y + tall * (1 - 2 * MAP_LINE),
      b + half * (1 - 2 * at),
      0.075,
      0.075,
      art.here,
    );
    for (const { from, to, low, high } of PANES) {
      const p = (z: number, up: number): Vec3 => onStation(station, PANE_X, up, z);
      put([p(to, high), p(from, high), p(from, low), p(to, low)], art.glass, [1, 0, 0]);
    }
    // The sign at the end of the platform can be read from both directions of the street.
    for (const side of [1, -1]) {
      const z = TOTEM.b + side * 0.03;
      const [a, up] = onStation(station, TOTEM.x, 0, TOTEM.b);
      const sign = (middle: number, high: number, wide: number, high2: number, cell: Cell): void =>
        put(
          [
            [middle - side * wide, up + high + high2, z],
            [middle + side * wide, up + high + high2, z],
            [middle + side * wide, up + high - high2, z],
            [middle - side * wide, up + high - high2, z],
          ],
          cell,
          [0, 0, side],
        );
      sign(a + TOTEM.half + 0.04, TOTEM.y, TOTEM.half, TOTEM.half * (144 / 1024), name);
      sign(a, TOTEM.disc, 0.345, 0.345, art.disc);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(coordinates), 2));
  geometry.setIndex(index);
  const material = new MeshStandardNodeMaterial({
    transparent: true,
    side: DoubleSide,
    depthWrite: false,
    roughness: 0.6,
  });
  const color = texture(art.map, uv());
  material.colorNode = color.rgb as never;
  material.opacityNode = color.a as never;
  // The lamps of the stop shine on the boards in the evening, and light comes through the glass.
  material.emissiveNode = color.rgb.mul(mix(float(0.22), 0.5, dusk)) as never;
  const mesh = new Mesh(geometry, material);
  mesh.name = 'station-art';
  mesh.layers.set(NEAR_LAYER);
  mesh.receiveShadow = true;
  return mesh;
}
