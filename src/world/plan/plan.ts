import { planBridges, type Bridge } from '../architecture/bridge.ts';
import { planQuays, type Quay } from '../architecture/quay.ts';
import { designBuilding } from '../architecture/styles.ts';
import { planSites } from '../sites/index.ts';
import { planFurniture, type Furniture } from '../street/furniture.ts';
import { placeLamps, type Lamp } from '../street/lamps.ts';
import { planSkybridges, type Skybridge } from '../towers/skybridge.ts';
import { clamp, lerp, smoothstep } from '../random.ts';
import { alignRoofs, buildLots, type Lot } from './buildings.ts';
import { layBeach, planBeach } from './beach.ts';
import { type Crossing, planCrossings } from './crossings.ts';
import { layPaths, type Path } from './paths.ts';
import { CELL, Raster, SIDE, stampSegment } from './raster.ts';
import { followStreets, limitSlopes, type Rising, STEEPEST_BRIDGE } from './slopes.ts';
import {
  buildStreets,
  buildWaterField,
  buildWaters,
  CLEARINGS,
  type Street,
  type Water,
  type WaterField,
} from './streets.ts';
import { openHouses } from '../rooms/houses.ts';
import { measureRoom, toWorld } from '../rooms/room.ts';
import { naturalHeight } from './terrain.ts';
import { SITES, TERRAIN_HALF } from './layout.ts';

export interface PlannedStreet extends Street {
  /** Height of the surface at each point. */
  y: Float32Array;
  /** 1 where the point is carried by a bridge. */
  bridge: Uint8Array;
}

/** Everything the renderer, the physics, the map and the game logic know about the city. */
export interface CityPlan {
  height: Raster;
  streetEdge: Raster;
  water: WaterField;
  waters: Water[];
  streets: PlannedStreet[];
  lots: Lot[];
  /** Green bridges between terraces of skyscrapers. */
  skybridges: Skybridge[];
  lamps: Lamp[];
  bridges: Bridge[];
  quays: Quay[];
  furniture: Furniture[];
  /** Footbridges and other ways over the water, besides the bridges of the streets. */
  crossings: Crossing[];
  /** Footpaths up to places on the hills. The height and the street edge know them already. */
  paths: Path[];
}

function smooth(values: Float32Array, radius: number): Float32Array {
  const result = new Float32Array(values.length);
  for (let i = 0; i < values.length; i++) {
    let sum = 0;
    let weight = 0;
    for (let j = -radius; j <= radius; j++) {
      const value = values[Math.min(values.length - 1, Math.max(0, i + j))]!;
      const w = radius + 1 - Math.abs(j);
      sum += value * w;
      weight += w;
    }
    result[i] = sum / weight;
  }
  return result;
}

/** The height of a street that follows the smoothed land. */
function profile(street: Street, natural: Raster): Rising {
  const { x, z } = street.line;
  const count = x.length;
  let y: Float32Array = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    y[i] = Math.max(1.5, natural.sample(x[i]!, z[i]!));
  }
  if (street.closed) y.fill(y.reduce((sum, value) => sum + value, 0) / count);
  else y = smooth(smooth(y, 6), 4);
  return { ...street, y };
}

/** Bridges rise in a gentle arch between their banks. */
function addBridges(street: Rising, water: WaterField): PlannedStreet {
  const { line, y } = street;
  const count = y.length;
  const bridge = Uint8Array.from(line.x, (x, i) =>
    water.edge.sample(x, line.z[i]!) < 1.5 ? 1 : 0,
  );
  for (let i = 0; i < count; i++) {
    if (!bridge[i]) continue;
    let end = i;
    while (end < count && bridge[end]) end++;
    const from = y[Math.max(0, i - 1)]!;
    const to = y[Math.min(count - 1, end)]!;
    const span = end - i + 1;
    const run = line.at[Math.min(count - 1, end)]! - line.at[Math.max(0, i - 1)]!;
    const room = STEEPEST_BRIDGE - Math.abs(to - from) / Math.max(run, 1);
    const arch = clamp((room * run) / Math.PI, 0.25, Math.min(1.6, span * 0.16));
    for (let j = i; j < end; j++) {
      const t = (j - i + 1) / span;
      const deck = Math.max(lerp(from, to, t), 2);
      y[j] = deck + Math.sin(t * Math.PI) * arch;
    }
    i = end;
  }
  return { ...street, bridge };
}

/** Evaluates the land at every second cell only. It is smooth enough to interpolate the rest. */
function sampleNaturalHeight(): Raster {
  const raster = new Raster();
  const { data } = raster;
  for (let iz = 0; iz < SIDE; iz += 2) {
    const row = iz * SIDE;
    for (let ix = 0; ix < SIDE; ix += 2) {
      data[row + ix] = naturalHeight(ix * CELL - TERRAIN_HALF, iz * CELL - TERRAIN_HALF);
    }
    for (let ix = 1; ix < SIDE; ix += 2) {
      data[row + ix] = (data[row + ix - 1]! + data[row + ix + 1]!) / 2;
    }
  }
  for (let iz = 1; iz < SIDE; iz += 2) {
    const row = iz * SIDE;
    for (let ix = 0; ix < SIDE; ix++) {
      data[row + ix] = (data[row + ix - SIDE]! + data[row + ix + SIDE]!) / 2;
    }
  }
  return raster;
}

export function createPlan(): CityPlan {
  const natural = sampleNaturalHeight();
  const waters = buildWaters();
  const water = buildWaterField(waters);
  const rising = buildStreets(waters, water).map((street) => profile(street, natural));
  const before = rising.map(({ y }) => y.slice());
  limitSlopes(rising);
  followStreets(natural, rising, before);
  const streets = rising.map((street) => addBridges(street, water));

  const streetEdge = Raster.far();
  const weights = new Float32Array(SIDE * SIDE);
  const levels = new Float32Array(SIDE * SIDE);
  const strongest = new Float32Array(SIDE * SIDE);
  const shoulder = 9;
  for (const { line, width, y, bridge } of streets) {
    const half = width / 2;
    for (let s = 0; s < line.x.length - 1; s++) {
      const carried = bridge[s]! + bridge[s + 1]! > 0;
      const level = (y[s]! + y[s + 1]!) / 2;
      stampSegment(line, s, half + 24, (cell, distance) => {
        const edge = distance - half;
        if (edge < streetEdge.data[cell]!) streetEdge.data[cell] = edge;
        if (carried || edge > shoulder) return;
        const influence = 1 - smoothstep(0.5, shoulder, edge);
        const weight = influence * influence + 1e-5;
        weights[cell]! += weight;
        levels[cell]! += weight * level;
        strongest[cell] = Math.max(strongest[cell]!, influence);
      });
    }
  }

  const height = new Raster();
  for (let cell = 0; cell < height.data.length; cell++) {
    let h = natural.data[cell]!;
    if (weights[cell]! > 0) h = lerp(h, levels[cell]! / weights[cell]!, strongest[cell]!);
    height.data[cell] = h;
  }
  for (const { x, z, radius } of CLEARINGS) {
    const ring = streets.find(
      (s) => s.closed && Math.hypot(s.line.x[0]! - x - radius, s.line.z[0]! - z) < 0.1,
    );
    const level = ring ? ring.y[0]! : height.sample(x, z);
    const reach = Math.ceil((radius + 10) / CELL);
    const cx = Math.round((x + TERRAIN_HALF) / CELL);
    const cz = Math.round((z + TERRAIN_HALF) / CELL);
    for (let iz = cz - reach; iz <= cz + reach; iz++) {
      for (let ix = cx - reach; ix <= cx + reach; ix++) {
        const distance = Math.hypot(ix * CELL - TERRAIN_HALF - x, iz * CELL - TERRAIN_HALF - z);
        const cell = iz * SIDE + ix;
        const t = 1 - smoothstep(radius, radius + 8, distance);
        height.data[cell] = lerp(height.data[cell]!, level, t);
      }
    }
  }
  const ground = height.data.slice();
  for (let cell = 0; cell < height.data.length; cell++) {
    const index = water.index[cell]!;
    if (index < 0) continue;
    const { kind, bed } = waters[index]!;
    const edge = water.edge.data[cell]!;
    const bank = kind === 'river' ? smoothstep(-7, 2, edge) : smoothstep(-0.95, 0.8, edge);
    const land = height.data[cell]!;
    height.data[cell] = lerp(Math.min(bed, land), land < 0 ? land : Math.max(land, 1.4), bank);
  }
  // At a mouth, the cells of a canal can belong to the river. Its bank rises gently, so earth would
  // stand in the canal, in front of the walls.
  for (const { kind, line, halfWidth, bed } of waters) {
    if (kind === 'river') continue;
    for (let s = 0; s < line.x.length - 1; s++) {
      stampSegment(line, s, halfWidth, (cell, distance) => {
        const land = ground[cell]!;
        const bank = smoothstep(-0.95, 0.8, distance - halfWidth);
        const carved = lerp(Math.min(bed, land), land < 0 ? land : Math.max(land, 1.4), bank);
        height.data[cell] = Math.min(height.data[cell]!, carved);
      });
    }
  }

  const lots = buildLots(streets, { height, street: streetEdge, water });
  // Only now, so that the sand doesn't move a single house.
  layBeach(height, { water: water.edge, street: streetEdge, lots });
  // The great vine of the garden grows from roof to roof.
  alignRoofs(
    lots,
    SITES.find(({ id }) => id === 'garden')!,
    6,
  );
  const plan = {
    height,
    streetEdge,
    water,
    waters,
    streets,
    lots,
    skybridges: planSkybridges(lots),
    lamps: placeLamps(streets, { height, streetEdge, water, lots }),
    bridges: planBridges({ streets }),
    quays: planQuays({ waters, height, streetEdge }),
    crossings: [],
    paths: [],
  };
  openHouses(lots, height);
  const inland = [...planFurniture(plan), ...planSites(plan)];
  const furniture = [...inland, ...planBeach(plan, inland)];
  // Last of all, so that they find their places between everything else.
  const crossings = planCrossings({ ...plan, furniture });
  const { paths, lamps } = layPaths(plan);
  const doors = lots.flatMap((lot) => {
    if (!lot.room) return [];
    const { x1, door } = measureRoom(designBuilding(lot));
    return [toWorld({ lot }, [x1 + 1.9, 0, door.z])];
  });
  const atDoor = ({ x, z }: Lamp): boolean =>
    doors.some((door) => Math.hypot(door[0] - x, door[2] - z) < 1.4);
  return {
    ...plan,
    furniture: [...furniture, ...paths.flatMap(({ benches }) => benches)],
    lamps: [...plan.lamps, ...lamps].filter((lamp) => !atDoor(lamp)),
    crossings,
    paths,
  };
}
