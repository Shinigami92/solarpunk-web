import { describe, expect, it } from 'vitest';
import { GREEN_HALF, planGreenTracks } from '../src/world/life/greens.ts';
import { buildTracks, sampleTrack } from '../src/world/life/tram.ts';
import { SITES } from '../src/world/plan/layout.ts';
import { createPlan } from '../src/world/plan/plan.ts';

const plan = createPlan();
const { lawn, line } = planGreenTracks(plan);

describe('green tracks', () => {
  it('cover a large part of the lines and leave ways across', () => {
    for (const track of buildTracks(plan)) {
      const green = Array.from(track.x, (x, i) => lawn.sample(x, track.z[i]!) < -1);
      const share = green.filter(Boolean).length / green.length;
      expect(share).toBeGreaterThan(0.4);
      expect(share).toBeLessThan(0.85);
      let longest = 0;
      let run = 0;
      for (const inside of green) longest = Math.max(longest, (run = inside ? run + 1 : 0));
      expect((longest * track.length) / track.x.length).toBeLessThan(45);
    }
  });

  it('stay within the street, away from other streets and sites', () => {
    for (const street of plan.streets) {
      if (street.tram) continue;
      const { x, z } = street.line;
      for (let i = 0; i < x.length; i++) {
        expect(lawn.sample(x[i]!, z[i]!)).toBeGreaterThan(0);
      }
    }
    for (const { x, z } of SITES) expect(lawn.sample(x, z)).toBeGreaterThan(5);
    lawn.data.forEach((edge, cell) => {
      if (edge < 0 && plan.streetEdge.data[cell]! > -1) throw new Error(`grass at cell ${cell}`);
    });
  });

  it('knows where the rails are', () => {
    const pose = { x: 0, y: 0, z: 0, dx: 1, dz: 0 };
    let off = 0;
    let count = 0;
    for (const track of buildTracks(plan)) {
      for (let at = 90; at < track.length - 90; at += 3) {
        sampleTrack(track, at, 1, pose);
        count++;
        if (Math.abs(line.sample(pose.x, pose.z) + GREEN_HALF - 2.15) > 0.12) off++;
      }
    }
    expect(off / count).toBeLessThan(0.05);
  });
});
