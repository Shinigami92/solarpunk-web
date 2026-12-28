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
import { NEAR_LAYER } from '../../src/rendering/layers.ts';
import { PeopleView } from '../../src/rendering/life/people.ts';
import { Actors } from '../../src/world/life/actors.ts';
import {
  BODIES,
  BOTTOMS,
  FACE,
  HAIR_STYLES,
  SHOES,
  TOPS,
  wearing,
  type BodyName,
  type HairStyle,
  type Top,
} from '../../src/world/life/people.ts';
import { clip, type ClipName } from '../../src/world/life/poses.ts';

interface Sample {
  body: BodyName;
  face: number;
  style: HairStyle;
  top: Top;
  clip: ClipName;
  wears?: number;
  right?: ClipName;
  left?: number;
  scale?: number;
}

const { woman, man, between, oldWoman, oldMan, child } = FACE;
const SAMPLES: Sample[] = [
  { body: 'lean', face: man, style: 'short', top: 'tunic', clip: 'walk', wears: wearing('scarf') },
  {
    body: 'slim',
    face: woman,
    style: 'bob',
    top: 'robe',
    clip: 'walk',
    wears: wearing('parasol'),
    right: 'parasol',
  },
  {
    body: 'broad',
    face: man + 1,
    style: 'curls',
    top: 'tee',
    clip: 'walk',
    wears: wearing('pack'),
  },
  {
    body: 'curvy',
    face: woman + 1,
    style: 'headscarf',
    top: 'blouse',
    clip: 'walk',
    wears: wearing('cape'),
  },
  {
    body: 'heavy',
    face: woman + 4,
    style: 'bun',
    top: 'dress',
    clip: 'walk',
    wears: wearing('basket'),
    left: 1,
  },
  {
    body: 'stout',
    face: man + 3,
    style: 'short',
    top: 'rolled',
    clip: 'idle',
    wears: wearing('straw', 'apron'),
  },
  { body: 'curvy', face: woman + 2, style: 'locks', top: 'sundress', clip: 'talk' },
  { body: 'lean', face: between, style: 'tousled', top: 'sweater', clip: 'listen' },
  {
    body: 'broad',
    face: man + 4,
    style: 'swept',
    top: 'overalls',
    clip: 'tend',
    wears: wearing('straw'),
  },
  {
    body: 'slim',
    face: woman + 3,
    style: 'long',
    top: 'robe',
    clip: 'sit',
    wears: wearing('seat'),
  },
  { body: 'lean', face: between + 1, style: 'afro', top: 'jacket', clip: 'idle', right: 'wave' },
  { body: 'stout', face: oldMan, style: 'fringe', top: 'vest', clip: 'look' },
  { body: 'curvy', face: oldWoman, style: 'braid', top: 'shirt', clip: 'cycle' },
  { body: 'broad', face: man + 2, style: 'crop', top: 'tank', clip: 'paddle' },
  {
    body: 'stout',
    face: oldMan + 1,
    style: 'bald',
    top: 'jacket',
    clip: 'caneRest',
    wears: wearing('cane'),
  },
  {
    body: 'slim',
    face: woman + 5,
    style: 'wavy',
    top: 'shirt',
    clip: 'rollRest',
    wears: wearing('chair', 'belt'),
  },
  { body: 'child', face: child, style: 'pigtails', top: 'tee', clip: 'walk', scale: 0.66 },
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
  const slots = SAMPLES.map(({ body, face, style, top, wears = 0, scale = 1 }, i) =>
    actors.add({
      body: BODIES.indexOf(body),
      face,
      style: HAIR_STYLES.indexOf(style),
      beard: 0,
      top: TOPS.indexOf(top),
      bottom: ['robe', 'dress', 'sundress'].includes(top) ? BOTTOMS.indexOf('bare') : 0,
      shoe: i % SHOES.length,
      skin: (i * 3) % 10,
      hair: (i * 5) % 8,
      palette: i % 16,
      print: i % 10,
      border: i % 4,
      wears,
      scale,
      width: 1,
      legs: 1,
      stoop: 0,
      head: scale < 0.8 ? 1.3 : 1,
      seed: (i * 0.37) % 1,
    }),
  );
  let phase = 0;
  return (camera: PerspectiveCamera, delta: number): void => {
    // People are only drawn for cameras that see this layer.
    camera.layers.enable(NEAR_LAYER);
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
