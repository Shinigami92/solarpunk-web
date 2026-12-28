import { Vector3, type PerspectiveCamera, type Scene, type WebGPURenderer } from 'three/webgpu';
import { uniform } from 'three/tsl';
import type { Node } from 'three/webgpu';
import type { Atmosphere } from '../../src/rendering/atmosphere.ts';
import { CityLife } from '../../src/rendering/life/index.ts';
import { LampLight } from '../../src/rendering/lamp-light.ts';
import { createMaterialLibrary } from '../../src/rendering/materials/index.ts';
import { PlantField } from '../../src/rendering/plants/field.ts';
import { createPlantLibrary } from '../../src/rendering/plants/library.ts';
import type { Prepass } from '../../src/rendering/pipeline.ts';
import {
  createFieldTexture,
  createGreenTexture,
  createTerrainMaterial,
} from '../../src/rendering/terrain.ts';
import { createWater } from '../../src/rendering/water.ts';
import { Wake } from '../../src/rendering/wake.ts';
import { City } from '../../src/world/city.ts';

export interface LabCity {
  life: CityLife;
  ground(x: number, z: number): number;
  load(x: number, z: number): boolean;
  update(camera: PerspectiveCamera, player: Vector3, delta: number): number;
}

/** The real city with its real materials, and the life of the city in it. */
export async function createLabCity(
  renderer: WebGPURenderer,
  scene: Scene,
  atmosphere: Atmosphere,
  prepass: Prepass,
  query: URLSearchParams,
): Promise<LabCity> {
  const bloom = Number(query.get('bloom') ?? 1);
  const awake = uniform(0.48 + 0.52 * bloom) as unknown as Node<'float'>;
  const city = await City.create();
  const surfaces = await createMaterialLibrary(renderer, { size: 1024, anisotropy: 8 });
  const fields = createFieldTexture(city.plan);
  const greens = createGreenTexture(city.plan);
  const { dusk } = atmosphere;
  city.setMaterials({
    terrain: createTerrainMaterial({ surfaces, fields, greens, awake, dusk }),
    structures: surfaces.createSurfaceMaterial({ awake, dusk }),
  });
  scene.add(city.group, new LampLight(city.plan, fields, awake, dusk));
  let plants: PlantField | undefined;
  if (!query.has('noplants')) {
    plants = new PlantField(await createPlantLibrary(renderer, { awake }));
    city.onPlants = (key, placements) => plants!.setChunk(key, placements);
    scene.add(plants.group);
  }
  scene.add(
    createWater(atmosphere, {
      steps: 16,
      depth: prepass.depth as never,
      awake,
      wake: new Wake(),
    }),
  );
  const started = performance.now();
  const life = new CityLife(renderer, city.plan, {
    awake: () => uniform(bloom) as unknown as Node<'float'>,
    dusk,
  });
  console.info('life built in', performance.now() - started);
  if (!query.has('nolife')) scene.add(life.group);
  return {
    life,
    ground: (x, z) => city.plan.height.sample(x, z),
    load(x, z) {
      city.update(x, z, 6);
      return city.settled(x, z);
    },
    update(camera, player, delta) {
      plants?.update(camera, delta);
      const start = performance.now();
      if (!query.has('nolife')) life.update(camera, player, delta, 1, () => bloom);
      return performance.now() - start;
    },
  };
}
