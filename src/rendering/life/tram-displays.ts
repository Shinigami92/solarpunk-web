import { attribute, float, texture, varying, vec2 } from 'three/tsl';
import { MeshStandardNodeMaterial, type Texture } from 'three/webgpu';
import { nameStops } from '../../world/life/stations.ts';
import { SECTION, SECTIONS, type Tram, type Trams } from '../../world/life/tram.ts';
import { doorOf } from '../../world/life/cabin.ts';
import { Moving, movingPosition } from './moving.ts';
import { paintDisplays } from './station-art.ts';
import { DESTINATION, DISPLAY, girth, PORTAL } from './tram-model.ts';
import { Weave, type P3, type WeaveMesh } from './weave.ts';

/** Which name a display shows. */
const NEXT = 0;
const END = 1;

/** Boards with letters of one kind of section. */
function buildBoards(cab: boolean): WeaveMesh {
  const w = new Weave([['cell', 3]]);
  /** `right` is the direction in which the letters run. */
  const board = (c: P3, right: P3, half: number, tall: number, shows: number): void =>
    w.grid(
      1,
      1,
      (t, s) => {
        const u = (s * 2 - 1) * half;
        return [c[0] + right[0] * u, c[1] + (1 - 2 * t) * tall, c[2] + right[2] * u];
      },
      (_, t, s) => [s, t, shows],
      { flip: true },
    );
  for (const side of [-1, 1]) {
    const { y, half, tall } = DESTINATION;
    board([side * (girth(y) + 0.032), y, doorOf(cab ? 0 : 1)], [0, 0, -side], half, tall, END);
    if (cab && side > 0) continue;
    // Whoever looks to +z has +x on the left.
    board(
      [0, PORTAL.y, side * PORTAL.z + side * 0.002],
      [-side, 0, 0],
      PORTAL.half,
      PORTAL.tall,
      NEXT,
    );
  }
  if (cab) {
    board([0, DISPLAY.y, DISPLAY.z - 0.001], [-1, 0, 0], DISPLAY.half, DISPLAY.tall, NEXT);
    board([0, 2.72, SECTION / 2 - 1.12], [1, 0, 0], 0.52, 0.065, END);
  }
  return w.build();
}

/** Glowing names in and on the trams near the player: the next stop inside, the last one outside. */
export class TramDisplays {
  readonly all: readonly [cabs: Moving, middles: Moving];
  private readonly rows: number[][];
  private readonly map: Texture;
  private readonly sim: Trams;

  constructor(sim: Trams) {
    this.sim = sim;
    const names = nameStops(sim.tracks);
    let row = 0;
    this.rows = names.map((line) => line.map(() => row++));
    this.map = paintDisplays(names.flat());
    const material = new MeshStandardNodeMaterial({ roughness: 0.35 });
    material.positionNode = movingPosition();
    const cell = attribute<'vec3'>('cell', 'vec3');
    const own = attribute<'vec4'>('own', 'vec4');
    const shown = own.x.mul(float(1).sub(cell.z)).add(own.y.mul(cell.z));
    const at = varying(vec2(cell.x, float(1).sub(shown.add(cell.y).div(row))));
    const letters = texture(this.map, at).rgb;
    material.colorNode = letters.mul(0.1) as never;
    material.emissiveNode = letters.mul(1.5) as never;
    const count = sim.trams.length;
    this.all = [
      new Moving(buildBoards(true), material, count * 2, 'tram-names-cabs'),
      new Moving(buildBoards(false), material, count * (SECTIONS - 2), 'tram-names-middles'),
    ];
    for (const { mesh } of this.all) mesh.castShadow = false;
  }

  put(
    kind: 0 | 1,
    copy: number,
    tram: Tram,
    x: number,
    y: number,
    z: number,
    yaw: number,
    pitch: number,
    shown: boolean,
  ): void {
    const { stops } = tram.track;
    const rows = this.rows[this.sim.tracks.indexOf(tram.track)]!;
    const next = rows[Math.max(0, stops.indexOf(tram.target))]!;
    const end = this.sim.leaves(tram) > 0 ? rows.at(-1)! : rows[0]!;
    this.all[kind].put(copy, x, y, z, yaw, pitch, 0, shown ? 1 : 0, next, end);
  }

  dispose(): void {
    this.map.dispose();
  }
}
