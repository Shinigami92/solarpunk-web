import {
  Color,
  Mesh,
  MeshStandardNodeMaterial,
  PlaneGeometry,
  type PerspectiveCamera,
  type Scene,
  type WebGPURenderer,
} from 'three/webgpu';
import type { Atmosphere } from '../../src/rendering/atmosphere.ts';
import { PeopleView } from '../../src/rendering/life/people.ts';
import { Actors } from '../../src/world/life/actors.ts';
import { OUTFITS, wearing, type Outfit } from '../../src/world/life/people.ts';
import { clip, type ClipName } from '../../src/world/life/poses.ts';

interface Sample {
  outfit: Outfit;
  clip: ClipName;
  wears: number;
  right?: ClipName;
  left?: number;
  scale?: number;
}

const SAMPLES: Sample[] = [
  { outfit: 'tunic', clip: 'walk', wears: wearing('short', 'scarf') },
  { outfit: 'robe', clip: 'walk', wears: wearing('bob', 'parasol'), right: 'parasol' },
  { outfit: 'jacket', clip: 'walk', wears: wearing('curls', 'pack') },
  { outfit: 'tunic', clip: 'walk', wears: wearing('hood', 'cape') },
  { outfit: 'robe', clip: 'walk', wears: wearing('bun', 'basket'), left: 1 },
  { outfit: 'jacket', clip: 'idle', wears: wearing('short', 'straw', 'apron') },
  { outfit: 'robe', clip: 'talk', wears: wearing('curls') },
  { outfit: 'tunic', clip: 'listen', wears: wearing('bob') },
  { outfit: 'jacket', clip: 'tend', wears: wearing('bob', 'straw', 'apron') },
  { outfit: 'robe', clip: 'sit', wears: wearing('bob', 'scarf') },
  { outfit: 'tunic', clip: 'idle', wears: wearing('bun', 'pack'), right: 'wave' },
  { outfit: 'jacket', clip: 'look', wears: wearing('short', 'cape') },
  { outfit: 'jacket', clip: 'cycle', wears: wearing('short', 'scarf') },
  { outfit: 'tunic', clip: 'paddle', wears: wearing('straw', 'short') },
  { outfit: 'tunic', clip: 'walk', wears: wearing('curls'), scale: 0.66 },
];

/** All outfits and clips next to each other on an empty plane. */
export function createLineup(renderer: WebGPURenderer, scene: Scene, atmosphere: Atmosphere) {
  const ground = new Mesh(
    new PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2),
    new MeshStandardNodeMaterial({ color: new Color(0xb9a98c), roughness: 0.9 }),
  );
  ground.receiveShadow = true;
  const actors = new Actors();
  const people = new PeopleView(renderer, actors, atmosphere.dusk);
  scene.add(ground, people.group);
  const slots = SAMPLES.map(({ outfit, wears, scale = 1 }, i) =>
    actors.add({
      outfit: OUTFITS.indexOf(outfit),
      skin: (i * 3) % 8,
      hair: (i * 5) % 8,
      palette: i % 16,
      wears,
      scale,
      width: 1,
    }),
  );
  let phase = 0;
  return (camera: PerspectiveCamera, delta: number): void => {
    phase += delta * 0.95;
    SAMPLES.forEach(({ clip: name, right, left = 0 }, i) => {
      const slot = slots[i]!;
      const own = name === 'cycle' ? phase : phase * 0.13 + i * 0.21;
      actors.place(slot, (i - (SAMPLES.length - 1) / 2) * 1.15, 0, 0, 0.35);
      actors.animate(
        slot,
        clip('walk'),
        phase + i * 0.13,
        clip(name),
        own,
        name === 'walk' ? 0 : 1,
      );
      actors.gesture(slot, 0, right ? clip(right) : 0, right ? 1 : 0, left);
    });
    people.update(camera, delta);
  };
}
