import { SurfaceBuilder, type SurfaceMesh } from '../surface.ts';
import { Draft } from '../towers/draft.ts';
import { buildClimber, buildClimberGlass, buildDoor, buildTether } from './climber.ts';
import { buildIsland } from './island.ts';
import { ISLAND, LINE, SKY_HIGH } from './layout.ts';
import { buildCauseway, buildPier } from './pier.ts';
import { buildSky, buildSkyGlass } from './sky.ts';
import { buildTower } from './tower.ts';
import { buildTrain, buildTrainDoor, buildTrainGlass, buildTrainPane } from './train.ts';

type Paint = (d: Draft) => void;

const draw = (lod: number, paint: Paint): SurfaceMesh => {
  const out = new SurfaceBuilder();
  paint(new Draft(out, lod, 0, 0, 0, 0));
  return out.build();
};

/** The causeway comes in pieces, so that those behind the player are not drawn. */
export const PIECES = 8;
const pieces = (lod: number): SurfaceMesh[] =>
  Array.from({ length: PIECES }, (_, i) => {
    const long = (LINE.to - LINE.from) / PIECES;
    return draw(lod, (d) => buildCauseway(d, LINE.from + i * long, LINE.from + (i + 1) * long));
  });

/** What stands at the beach. It is needed long before the rest. */
export const createPierData = () => ({
  pier: draw(0, buildPier),
  /** Section with a nose of glass, and the one between the two. */
  sections: [draw(0, (d) => buildTrain(d, true)), draw(0, (d) => buildTrain(d, false))],
  panes: [draw(0, (d) => buildTrainGlass(d, true)), draw(0, (d) => buildTrainGlass(d, false))],
  leaves: [draw(0, (d) => buildTrainDoor(d, 1)), draw(0, (d) => buildTrainDoor(d, -1))],
  leafPanes: [draw(0, (d) => buildTrainPane(d, 1)), draw(0, (d) => buildTrainPane(d, -1))],
});

/** Everything out at sea. */
export const createSeaData = () => ({
  causeway: pieces(1),
  island: draw(0, buildIsland),
  tower: draw(1, buildTower),
  climber: draw(0, buildClimber),
  glass: draw(0, buildClimberGlass),
  doors: [draw(0, (d) => buildDoor(d, 1)), draw(0, (d) => buildDoor(d, -1))],
  tether: draw(0, (d) => buildTether(d, ISLAND.stageHigh + 8.4, 3600, 24)),
});

/** The garden in the sky. */
export const createSkyData = () => ({
  garden: draw(0, buildSky),
  glass: draw(0, buildSkyGlass),
  climber: draw(0, buildClimber),
  shell: draw(0, buildClimberGlass),
  doors: [draw(0, (d) => buildDoor(d, 1)), draw(0, (d) => buildDoor(d, -1))],
  tether: draw(0, (d) => buildTether(d, -SKY_HIGH / 2, 34, 24)),
});

export type PierData = ReturnType<typeof createPierData>;
export type SeaData = ReturnType<typeof createSeaData>;
export type SkyData = ReturnType<typeof createSkyData>;
export type PartOfWay = 'pier' | 'sea' | 'sky';
export interface DataOf {
  pier: PierData;
  sea: SeaData;
  sky: SkyData;
}

export function createData<K extends PartOfWay>(part: K): DataOf[K] {
  const made = { pier: createPierData, sea: createSeaData, sky: createSkyData };
  return made[part]() as DataOf[K];
}
