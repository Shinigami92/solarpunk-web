import { distanceToSegment } from '../polyline.ts';
import { DISTRICTS, SITES } from '../plan/layout.ts';
import type { CityPlan } from '../plan/plan.ts';
import { Raster, stampSegment } from '../plan/raster.ts';
import { buildTracks, GAUGE, TRACK, TURNOUT, type Track } from './tram.ts';

/** Half the width of the lawn that both tracks share. */
export const GREEN_HALF = 3.3;
/** Where the rails lie, in distances to the edge of the lawn. */
export const RAILS = [TRACK - GAUGE - GREEN_HALF, TRACK + GAUGE - GREEN_HALF] as const;
/** Paving on both sides that has to be left for people. */
const PASSAGE = 2.2;
/** Paving at a tram stop, to both sides of its middle. */
const STOP = 8;
/** A way across after this many points of a track, and its width in points. */
const CROSSING = 15;
const GAP = 3;
const SHORTEST = 4;
const REACH = GREEN_HALF + 6;

/** Which points of a track lie in grass. Crossings, squares, stops and bridges stay paved. */
function greenPoints(plan: CityPlan, track: Track): boolean[] {
  const others = plan.streets.filter(({ id }) => id !== track.id);
  const step = track.length / (track.x.length - 1);
  return Array.from(track.x, (x, i) => {
    const z = track.z[i]!;
    if (i % CROSSING < GAP) return false;
    if (Math.min(i * step, track.length - i * step) < TURNOUT) return false;
    if (track.stops.some((stop) => Math.abs(stop - i * step) < STOP + GREEN_HALF)) return false;
    if (plan.streetEdge.sample(x, z) > -GREEN_HALF - PASSAGE) return false;
    if (plan.water.edge.sample(x, z) < 8 || track.y[i]! > plan.height.sample(x, z) + 0.15) {
      return false;
    }
    if (DISTRICTS.some((d) => Math.hypot(d.x - x, d.z - z) < d.square + 8)) return false;
    if (SITES.some((s) => Math.hypot(s.x - x, s.z - z) < s.radius + 8)) return false;
    return !others.some(({ line, width }) => {
      const room = width / 2 + GREEN_HALF;
      for (let k = 1; k < line.x.length; k++) {
        const ax = line.x[k - 1]!;
        const az = line.z[k - 1]!;
        if (Math.abs(ax - x) > 40 || Math.abs(az - z) > 40) continue;
        if (distanceToSegment(x, z, ax, az, line.x[k]!, line.z[k]!) < room) return true;
      }
      return false;
    });
  });
}

export interface GreenTracks {
  /** Distance to the edge of the lawns in which trams run. Negative inside. */
  lawn: Raster;
  /** The same distance without the gaps in the lawn, to find the rails. Turnouts are left out. */
  line: Raster;
}

export function planGreenTracks(plan: CityPlan): GreenTracks {
  const lawn = Raster.far();
  const line = Raster.far();
  const stamp = (raster: Raster, track: Track, segment: number): void =>
    stampSegment(track, segment, REACH, (cell, distance) => {
      raster.data[cell] = Math.min(raster.data[cell]!, distance - GREEN_HALF);
    });
  for (const track of buildTracks(plan)) {
    const last = track.x.length - 1;
    const step = track.length / last;
    for (let i = 0; i < last; i++) {
      if (Math.min(i, last - i - 1) * step >= TURNOUT) stamp(line, track, i);
    }
    const green = greenPoints(plan, track);
    for (let from = 0; from <= last; from++) {
      if (!green[from]) continue;
      let to = from;
      while (green[to + 1]) to++;
      const end = to - from < SHORTEST ? from : to;
      for (let i = from; i < end; i++) stamp(lawn, track, i);
      from = to;
    }
  }
  return { lawn, line };
}
