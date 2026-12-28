import {
  BEARDS,
  BODIES,
  BOTTOMS,
  HAIR_STYLES,
  has,
  SHOES,
  TOPS,
  WEAR,
  type BodyName,
  type Bottom,
  type Top,
  type Wear,
} from '../../world/life/people.ts';
import type { Look } from '../../world/life/actors.ts';
import { BONES, type BoneName } from '../../world/life/poses.ts';
import { BODY, type Body } from './body.ts';
import { buildArms, buildBelt, buildBottom, buildShoes, buildTop, SLEEVES } from './garments.ts';
import { buildHair } from './hair.ts';
import { buildBeard, buildHead, buildNeck, FACES } from './head.ts';
import { Pieces, type Tile } from './pieces.ts';
import { buildThing } from './things.ts';

/** Levels of detail: portraits, people close by, across the square, at the end of the street. */
export const LODS = 4;
export const lodTile = (lod: number): Tile => (lod < 2 ? 8 : 4);

const SEATED = Object.fromEntries(
  Object.entries(BODY).map(([name, body]) => [name, { ...body, seated: true }]),
) as Record<BodyName, Body>;

const swaps = BONES.map((name) => {
  const other = name.endsWith('L')
    ? `${name.slice(0, -1)}R`
    : name.endsWith('R')
      ? `${name.slice(0, -1)}L`
      : name;
  return BONES.indexOf(other as BoneName);
});

/** Air between the chest and the outermost layer of a top. Straps and bags lie on it. */
const LAYER: Record<Top, number> = {
  tee: 0.011,
  shirt: 0.0135,
  rolled: 0.0135,
  sweater: 0.019,
  jacket: 0.029,
  vest: 0.016,
  tunic: 0.016,
  robe: 0.024,
  dress: 0.012,
  sundress: 0.011,
  tank: 0.008,
  overalls: 0.018,
  blouse: 0.015,
};
/** Tops that can be tucked in. All others hang over the belt. */
const TUCKED: ReadonlySet<Top> = new Set(['tee', 'shirt', 'rolled', 'tank', 'blouse']);

/** Clothes that hang over the legs. They have another shape when somebody sits. */
const HANGS: ReadonlySet<string> = new Set([
  'tunic',
  'robe',
  'dress',
  'sundress',
  'skirt',
  'longSkirt',
]);

/**
 * Names of all parts of a person. People with the same part share it, so there are far fewer parts
 * than people.
 */
export function partsOf(look: Look): string[] {
  const body = BODIES[look.body] ?? 'lean';
  const top = TOPS[look.top] ?? 'tee';
  const bottom: Bottom = BOTTOMS[look.bottom] ?? 'trousers';
  const shoe = SHOES[look.shoe] ?? 'shoes';
  const style = HAIR_STYLES[look.style] ?? 'short';
  const beard = BEARDS[look.beard] ?? 'none';
  const flat = has(look, 'straw') || has(look, 'short');
  const boots = shoe === 'boots';
  const tucked =
    TUCKED.has(top) && (has(look, 'belt') || bottom === 'skirt' || bottom === 'longSkirt');
  const cut = (name: string): string => (has(look, 'seat') && HANGS.has(name) ? `${body}~` : body);
  const parts = [
    `head ${look.face}`,
    `neck ${body} ${look.face > 11 && look.face < 16 ? 1 : 0}`,
    `hair ${style} ${flat ? 1 : 0} ${body}`,
    `top ${top} ${cut(top)} ${tucked ? 1 : 0}`,
    `arms ${SLEEVES[top]} ${body}`,
    `bottom ${bottom} ${cut(bottom)} ${boots ? 1 : 0} ${top === 'tunic' ? 1 : 0}`,
    `shoes ${shoe} ${body} ${shoe === 'sneakers' && look.palette % 5 > 1 ? 1 : 0}`,
  ];
  if (beard !== 'none' && beard !== 'stubble') parts.push(`beard ${beard} ${look.face}`);
  const ease = LAYER[top];
  for (const name of Object.keys(WEAR) as Wear[]) {
    if (!has(look, name) || name === 'short' || name === 'seat') continue;
    if (name === 'belt') {
      if (tucked) parts.push(`belt ${body} 0.0155`);
    } else if (name === 'glasses') parts.push(`thing ${name} ${body} ${look.face} 0`);
    else parts.push(`thing ${name} ${body} 0 ${ease}`);
  }
  return parts;
}

/** Builds one part from its name, as tiles that are ready for the GPU. Empty if nothing shows. */
export function buildPart(name: string, lod: number): Float32Array {
  const w = new Pieces(lodTile(lod), (bone) => swaps[bone] ?? bone);
  const [kind, a = '', b = '', c = '', d = ''] = name.split(' ');
  const bodyOf = (key: string): Body =>
    key.endsWith('~') ? SEATED[key.slice(0, -1) as BodyName] : BODY[key as BodyName];
  switch (kind) {
    case 'head':
      buildHead(w, FACES[Number(a)]!, lod);
      break;
    case 'neck':
      buildNeck(w, bodyOf(a), lod, Number(b));
      break;
    case 'hair':
      buildHair(w, a as (typeof HAIR_STYLES)[number], b === '1', bodyOf(c), lod);
      break;
    case 'beard':
      buildBeard(w, FACES[Number(b)]!, a as 'full', lod);
      break;
    case 'top':
      buildTop(w, bodyOf(b), a as Top, c === '1', lod);
      break;
    case 'arms':
      buildArms(w, bodyOf(b), Number(a), lod);
      break;
    case 'bottom':
      buildBottom(w, bodyOf(b), a as Bottom, c === '1', lod, d === '1');
      break;
    case 'shoes':
      buildShoes(w, bodyOf(b), a as (typeof SHOES)[number], lod, c === '1');
      break;
    case 'belt':
      buildBelt(w, bodyOf(a), Number(b), lod);
      break;
    case 'thing':
      buildThing(w, a as Wear, bodyOf(b), FACES[Number(c)]!, Number(d), lod);
  }
  return w.build();
}
