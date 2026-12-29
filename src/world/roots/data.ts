import { buildMushroom } from '../cistern/growth.ts';
import type { SurfaceMesh } from '../surface.ts';
import { buildCave, buildFine, buildPillars, hangThreads, type StoneMesh } from './cave.ts';
import {
  buildFlower,
  buildFrame,
  buildIsland,
  buildPlate,
  buildPointed,
  buildRound,
  buildStrand,
  type PetalMesh,
} from './forms.ts';
import { gatherGlow } from './glow.ts';
import type { VeinMesh } from './tubes.ts';

/** Everything about the root hall that takes a moment to calculate. */
export interface RootsData {
  cave: StoneMesh;
  pillars: VeinMesh;
  fine: VeinMesh;
  strand: VeinMesh;
  island: VeinMesh;
  frame: VeinMesh;
  flower: PetalMesh;
  round: PetalMesh;
  pointed: PetalMesh;
  mushrooms: SurfaceMesh[];
  plate: SurfaceMesh;
  threads: Float32Array;
  glow: Float32Array;
}

export const createRootsData = (): RootsData => ({
  cave: buildCave(),
  pillars: buildPillars(),
  fine: buildFine(),
  strand: buildStrand(),
  island: buildIsland(),
  frame: buildFrame(),
  flower: buildFlower(),
  round: buildRound(),
  pointed: buildPointed(),
  mushrooms: ([0, 1, 2] as const).map(buildMushroom),
  plate: buildPlate(),
  threads: hangThreads(),
  glow: gatherGlow(),
});
