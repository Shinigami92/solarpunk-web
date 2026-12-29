import { describe, expect, it } from 'vitest';
import { createPlan } from '../src/world/plan/plan.ts';
import { SURFACES, SurfaceBuilder } from '../src/world/surface.ts';
import { BASE, boneWave, describeTower, FLOOR } from '../src/world/towers/design.ts';
import { Draft } from '../src/world/towers/draft.ts';
import { lightStrip } from '../src/world/towers/lights.ts';
import { columns, distanceTo, grow, locate, measure, spot } from '../src/world/towers/shape.ts';
import { balconies, storeys, technicalFloor } from '../src/world/towers/storeys.ts';

const plan = createPlan();
const designs = plan.lots.filter(({ roof }) => roof === 'tower').map((lot) => describeTower(lot));
const places = designs.flatMap((design) =>
  design.bodies
    .filter(({ skin }) => skin !== 'core')
    .flatMap((body) =>
      balconies(design, body).map(({ shape, seat }) => ({ design, body, shape, seat })),
    ),
);

describe('edges of plans', () => {
  it('find the way back from metres to a position', () => {
    for (const { bodies } of designs) {
      const shape = bodies[0]!.at(bodies[0]!.y0);
      const edge = measure(shape);
      for (const q of columns(3, 2)) expect(edge.on(edge.at(q))).toBeCloseTo(q, 6);
      expect(edge.on(edge.length * 1.25)).toBeGreaterThan(8);
      expect(edge.on(-1)).toBeLessThan(0);
    }
  });
});

describe('balconies of towers', () => {
  it('hang on most towers with flat glass, and are the same on every call', () => {
    const flat = designs.filter(({ family }) =>
      ['helix', 'exo', 'sail', 'blades'].includes(family),
    );
    const used = new Set(places.map(({ design }) => design));
    expect(flat.filter((design) => !used.has(design)).length).toBeLessThan(3);
    for (const { design, body } of places.slice(0, 40))
      expect(balconies(design, body)).toEqual(balconies(design, body));
  });

  it('leave the way of the lift free on the street side', () => {
    const s = spot();
    const wrong = places.filter(({ shape, seat }) => {
      const edge = measure(shape);
      return [-1, 0, 1].some((side) => {
        const { x, z, nx } = locate(
          shape,
          edge.on(edge.at(seat.q) + side * seat.half),
          seat.deep,
          s,
        );
        return nx > 0.6 && x > 0 && Math.abs(z) < 1.4;
      });
    });
    expect(wrong).toHaveLength(0);
  });

  it('stay inside their body and out of the gardens', () => {
    const s = spot();
    for (const { design, body, shape, seat } of places) {
      expect(seat.y).toBeGreaterThan(body.y0 + 1);
      expect(seat.y).toBeLessThan(body.y1 - FLOOR);
      const { x, z } = locate(shape, seat.q, seat.deep, s);
      const inside = design.terraces.filter(
        ({ y, slab, outline }) =>
          slab > 0 && seat.y > y - 1 && seat.y < y + 2.5 && distanceTo(outline, x, z) < -0.5,
      );
      expect(inside).toHaveLength(0);
    }
  });

  it('hang where the bones of an exo tower part', () => {
    for (const { design, body, shape, seat } of places) {
      if (design.family !== 'exo') continue;
      // Bones swing by 0.44 of their distance around the middle between two shares.
      const base = measure(design.bodies[0]!.at(BASE));
      const share = (((base.at(seat.q) - base.at(0.5)) / base.length) * 16 + 32) % 16;
      const wave = Math.cos(((seat.y + 1.5 - BASE) / boneWave(design.height)) * Math.PI * 2);
      const spacing = measure(shape).length / 16;
      for (let i = 0; i < 16; i++) {
        const bone = i + 0.5 + wave * 0.44 * (i % 2 ? 1 : -1);
        const away = Math.abs(((bone - share + 24) % 16) - 8);
        expect(away * spacing).toBeGreaterThan(seat.half * 0.62);
      }
      expect(body.skin).toBe('bones');
    }
  });

  it('do not cover the machines', () => {
    for (const { design, body, seat } of places) {
      const machines = technicalFloor(design, body);
      if (machines === undefined || body.skin === 'blade') continue;
      expect(Math.abs(seat.y - machines)).toBeGreaterThan(FLOOR);
    }
  });
});

describe('storeys', () => {
  it('stay close to the walls at every level of detail', () => {
    for (const design of designs) {
      for (const lod of [0, 1, 2] as const) {
        const out = new SurfaceBuilder();
        storeys(new Draft(out, lod, 0, 0, 0, 0), design);
        const { position } = out.build();
        let far = 0;
        for (let i = 0; i < position.length; i += 3) {
          const [x, y, z] = [position[i]!, position[i + 1]!, position[i + 2]!];
          // The crown has its own rules.
          if (y > design.height) continue;
          const near = design.bodies
            .filter(({ y0, y1 }) => y > y0 - 2 && y < y1 + 2)
            .map((body) =>
              distanceTo(grow(body.at(Math.min(body.y1, Math.max(body.y0, y))), 0), x, z),
            );
          far = Math.max(far, Math.min(...near));
        }
        // The distance ignores that walls curve out by up to a metre.
        expect(far).toBeLessThan(3.2);
      }
    }
  });

  it('draw nothing in the far distance', () => {
    const out = new SurfaceBuilder();
    for (const design of designs) storeys(new Draft(out, 3, 0, 0, 0, 0), design);
    expect(out.vertices).toBe(0);
  });
});

describe('strips of light on towers', () => {
  const strips = [0, 1, 2, 3].map((lod) => {
    const out = new SurfaceBuilder();
    const d = new Draft(out, lod, 0, 0, 0, 0);
    const width = lightStrip(d, [1, 1, 1], 0.5);
    d.quad([0, 0, 0], [0, 0, 1], [0, width, 1], [0, width, 0]);
    const { surface } = out.build();
    return { width, name: SURFACES[surface[0]!], dim: surface[2]! };
  });

  it('get wider and never brighter with the distance', () => {
    for (const [i, { width, name, dim }] of strips.entries()) {
      expect(name).toBe('lightline');
      // The material reads the wear as a dimmer, and 0 means a strip of something else.
      expect(dim).toBeGreaterThan(0);
      expect(dim).toBeLessThan(0.8);
      if (i === 0) continue;
      expect(width).toBeGreaterThan(strips[i - 1]!.width);
      expect(dim).toBeGreaterThanOrEqual(strips[i - 1]!.dim);
    }
  });

  it('are about a pixel wide where their level begins to matter', () => {
    // A pixel of a screen with 1080 rows covers 1.1 mm for each metre of distance.
    const pixel = (distance: number): number => distance * 0.0011;
    expect(strips[1]!.width).toBeGreaterThan(pixel(200));
    expect(strips[2]!.width).toBeGreaterThan(pixel(450));
    // None of them may look like a bar where the level starts.
    expect(strips[1]!.width).toBeLessThan(pixel(80) * 4);
    expect(strips[2]!.width).toBeLessThan(pixel(260) * 2.5);
  });
});
