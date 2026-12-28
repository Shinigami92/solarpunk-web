import { describe, expect, it } from 'vitest';
import { buildPart, LODS, lodTile, partsOf } from '../src/rendering/life/figure.ts';
import { Ranges } from '../src/rendering/life/part-pool.ts';
import { Pieces, tileVertices, VERTEX_FLOATS, type Paint } from '../src/rendering/life/pieces.ts';
import type { P3 } from '../src/rendering/life/weave.ts';
import type { Look } from '../src/world/life/actors.ts';
import {
  BODIES,
  BOTTOMS,
  createLook,
  FACE,
  HAIR_STYLES,
  has,
  SHOES,
  TOPS,
  type Role,
} from '../src/world/life/people.ts';
import { bone, BONES, CHAIR_AXLE, CHAIR_WHEEL, poseOf } from '../src/world/life/poses.ts';
import { Random } from '../src/world/random.ts';

const ROLES: readonly Role[] = ['walk', 'talk', 'sit', 'tend', 'stand', 'ride', 'row'];

const crowd = (count: number, role: Role, seed = 7): Look[] => {
  const rng = new Random(seed);
  return Array.from({ length: count }, () => createLook(rng, role));
};
const share = (looks: readonly Look[], test: (look: Look) => boolean): number =>
  looks.filter(test).length / looks.length;

describe('looks', () => {
  it('are the same for the same seed and take one number from the city', () => {
    expect(crowd(50, 'walk')).toEqual(crowd(50, 'walk'));
    const [a, b] = [new Random(3), new Random(3)];
    createLook(a, 'walk');
    b.next();
    expect(a.next()).toBe(b.next());
  });

  it('show women, men, old people and children with every kind of body', () => {
    const looks = crowd(2000, 'walk');
    for (let body = 0; body < BODIES.length; body++) {
      expect(share(looks, (look) => look.body === body)).toBeGreaterThan(0.04);
    }
    expect(share(looks, ({ face }) => face < FACE.man)).toBeGreaterThan(0.3);
    expect(share(looks, ({ face }) => face >= FACE.man && face < FACE.between)).toBeGreaterThan(
      0.3,
    );
    expect(share(looks, ({ stoop }) => stoop > 0)).toBeGreaterThan(0.1);
    // Hardly anybody looks like somebody else.
    const kinds = new Set(
      looks.map((l) => [l.body, l.face, l.style, l.top, l.bottom, l.skin].join()),
    );
    expect(kinds.size).toBeGreaterThan(1800);
  });

  it('give children a larger head and old people grey hair', () => {
    const looks = crowd(1000, 'walk');
    const children = looks.filter(({ body }) => BODIES[body] === 'child');
    const adults = looks.filter(({ body }) => BODIES[body] !== 'child');
    expect(Math.max(...children.map(({ scale }) => scale))).toBeLessThan(0.86);
    expect(Math.min(...children.map(({ head }) => head))).toBeGreaterThan(1.2);
    expect(children.every(({ beard }) => beard === 0)).toBe(true);
    expect(Math.max(...adults.map(({ head }) => head))).toBeLessThan(1.05);
    const old = adults.filter(({ stoop }) => stoop > 0);
    expect(old.every(({ hair }) => [7, 8, 9].includes(hair))).toBe(true);
  });

  it('fit to what people do', () => {
    const helped = (look: Look): boolean => has(look, 'chair') || has(look, 'cane');
    const bottoms = (looks: readonly Look[]): Set<string | undefined> =>
      new Set(looks.map(({ bottom }) => BOTTOMS[bottom]));
    for (const role of ['ride', 'row', 'tend'] as const) {
      const looks = crowd(300, role);
      expect([...bottoms(looks)].filter((name) => /skirt|bare/i.test(name!))).toEqual([]);
      expect(looks.some(helped)).toBe(false);
    }
    expect(crowd(300, 'tend').every(({ shoe }) => SHOES[shoe] === 'boots')).toBe(true);
    expect(crowd(200, 'sit').every((look) => has(look, 'seat'))).toBe(true);
    // Trams use these looks for their passengers, who only know how to stand and to sit.
    for (const role of ['sit', 'stand'] as const) expect(crowd(500, role).some(helped)).toBe(false);
    const looks = crowd(3000, 'walk');
    const rolling = looks.filter((look) => has(look, 'chair'));
    expect([...bottoms(rolling)].toSorted()).toEqual(['trousers', 'wide']);
    // The hands of these people are not free.
    const full = looks.filter((look) => has(look, 'parasol') || has(look, 'basket'));
    expect(full.some(helped)).toBe(false);
    const hats = new Set(
      looks.filter((look) => has(look, 'straw')).map(({ style }) => HAIR_STYLES[style]),
    );
    expect(['afro', 'bun', 'locks'].filter((name) => hats.has(name as 'afro'))).toEqual([]);
  });
});

describe('parts of people', () => {
  it('are whole tiles of finite numbers in every level of detail', () => {
    const names = new Set<string>();
    for (const role of ROLES)
      for (const look of crowd(40, role)) for (const name of partsOf(look)) names.add(name);
    expect(names.size).toBeGreaterThan(150);
    const broken: string[] = [];
    for (let lod = 0; lod < LODS; lod++) {
      const size = tileVertices(lodTile(lod)) * VERTEX_FLOATS;
      for (const name of names) {
        // The first level is slow to build, a part of it is enough.
        if (lod === 0 && name.length % 3 > 0) continue;
        const data = buildPart(name, lod);
        let fine = data.length % size === 0 && data.every(Number.isFinite);
        for (let at = 0; at < data.length; at += VERTEX_FLOATS) {
          const [x, y, z] = [data[at]!, data[at + 1]!, data[at + 2]!];
          if (Math.abs(x) > 1.1 || y < -0.1 || y > 2.4 || Math.abs(z) > 1.1) fine = false;
          const bones = data[at + 4]!;
          if ([bones % 32, (bones >> 5) % 32, bones >> 10].some((b) => b >= BONES.length))
            fine = false;
        }
        if (!fine) broken.push(`${name} ${lod}`);
      }
    }
    expect(broken).toEqual([]);
  }, 60_000);

  it('get simpler with the distance', () => {
    const looks = crowd(30, 'walk');
    const triangles = Array.from({ length: LODS }, (_, lod) => {
      const quads = lodTile(lod) ** 2;
      const floats = tileVertices(lodTile(lod)) * VERTEX_FLOATS;
      return (
        looks.reduce(
          (sum, look) =>
            sum +
            partsOf(look).reduce((n, name) => n + buildPart(name, lod).length / floats, 0) *
              quads *
              2,
          0,
        ) / looks.length
      );
    });
    expect(triangles[0]).toBeLessThan(60_000);
    expect(triangles[1]).toBeLessThan(20_000);
    expect(triangles[2]).toBeLessThan(1800);
    expect(triangles[3]).toBeLessThan(900);
  }, 60_000);

  it('have closed surfaces that always look outwards', () => {
    const paint: Paint = () => ({ skin: [0, 0, 0, 0, 0, 0], region: 0 });
    for (const turn of [1, -1]) {
      const pieces = new Pieces(8, (b) => b);
      const ball = (t: number, s: number): P3 => {
        const a = s * Math.PI * 2 * turn;
        const ring = Math.sin(t * Math.PI);
        return [Math.cos(a) * ring, Math.cos(t * Math.PI), Math.sin(a) * ring];
      };
      pieces.grid(8, 8, ball, paint, { closed: true });
      const data = pieces.build();
      let inwards = 0;
      let seen = 0;
      for (let at = 0; at < data.length; at += VERTEX_FLOATS) {
        // The first number of a packed normal follows x.
        const x = Math.floor(data[at + 3]! / 4096) / 4095 - 0.5;
        if (Math.abs(data[at]!) < 0.3) continue;
        seen++;
        if (Math.sign(x) !== Math.sign(data[at]!)) inwards++;
      }
      expect(seen).toBeGreaterThan(30);
      expect(inwards).toBe(0);
    }
  });

  it('show the whole shoe below trousers, with a sock that closes the gap', () => {
    const heights = (name: string, lod: number): number[] =>
      Array.from(buildPart(name, lod)).filter((_, i) => i % VERTEX_FLOATS === 1);
    const wrong: string[] = [];
    for (const lod of [0, 1])
      for (const body of BODIES)
        for (const bottom of ['trousers', 'wide']) {
          const hem = Math.min(...heights(`bottom ${bottom} ${body} 0 0`, lod));
          for (const shoe of SHOES.filter((name) => name !== 'boots')) {
            const top = Math.max(...heights(`shoes ${shoe} ${body} 0`, lod));
            if (hem < 0.09 || top < hem + 0.03) wrong.push(`${lod} ${bottom} ${body} ${shoe}`);
          }
        }
    expect(wrong).toEqual([]);
  });

  it('cut other skirts for people who sit', () => {
    const dress = {
      ...crowd(1, 'sit')[0]!,
      top: TOPS.indexOf('dress'),
      bottom: BOTTOMS.indexOf('bare'),
    };
    const standing = { ...dress, wears: 0 };
    const name = (look: Look): string => partsOf(look).find((part) => part.startsWith('top'))!;
    expect(name(dress)).not.toBe(name(standing));
    const depth = (part: string): number => {
      const data = buildPart(part, 1);
      let most = 0;
      for (let at = 0; at < data.length; at += VERTEX_FLOATS) most = Math.max(most, data[at + 2]!);
      return most;
    };
    // The cloth lies on the thighs instead of standing out in front of them.
    expect(depth(name(dress))).toBeLessThan(0.2);
    expect(depth(name(standing))).toBeGreaterThan(0.22);
  });
});

describe('ranges of the vertex pool', () => {
  it('hand out free places and join them again', () => {
    const ranges = new Ranges(100);
    const [a, b, c] = [ranges.take(40), ranges.take(30), ranges.take(30)];
    expect([a, b, c]).toEqual([0, 40, 70]);
    expect(ranges.take(1)).toBe(-1);
    ranges.give(a, 40);
    ranges.give(c, 30);
    expect(ranges.take(50)).toBe(-1);
    ranges.give(b, 30);
    expect(ranges.free).toEqual([[0, 100]]);
  });
});

describe('wheelchairs', () => {
  it('turn their wheels in the same way while they roll and rest', () => {
    /** A point of the wheel in the world. The wheels are relative to the chest, as the arms are. */
    const rim = (name: 'roll' | 'rollRest', phase: number, point: P3): number[] => {
      const pose = poseOf(name, phase);
      return [pose[bone('prop')]!, pose[bone('chest')]!].reduce<number[]>(
        ([x, y, z], m) =>
          [0, 4, 8].map((row) => m[row]! * x! + m[row + 1]! * y! + m[row + 2]! * z! + m[row + 3]!),
        point,
      );
    };
    for (const phase of [0, 0.2, 0.55, 0.9]) {
      const [a, b] = [
        rim('roll', phase, [0.27, 0, -0.06]),
        rim('rollRest', phase, [0.27, 0, -0.06]),
      ];
      a.forEach((value, i) => expect(value).toBeCloseTo(b[i]!, 4));
      expect(Math.hypot(a[1]! - CHAIR_AXLE[1], a[2]! - CHAIR_AXLE[2])).toBeCloseTo(CHAIR_WHEEL, 4);
    }
  });
});
