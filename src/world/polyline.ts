/** Flat list of x and z pairs. */
export type Points = readonly (readonly [x: number, z: number])[];

export interface Polyline {
  x: Float64Array;
  z: Float64Array;
  /** Distance along the line at each point. */
  at: Float64Array;
  length: number;
}

export function toPolyline(points: Points): Polyline {
  const x = Float64Array.from(points, (point) => point[0]);
  const z = Float64Array.from(points, (point) => point[1]);
  const at = new Float64Array(points.length);
  for (let i = 1; i < points.length; i++) {
    at[i] = at[i - 1]! + Math.hypot(x[i]! - x[i - 1]!, z[i]! - z[i - 1]!);
  }
  return { x, z, at, length: at.at(-1) ?? 0 };
}

/** Smooth centripetal-like curve through all control points, resampled at an even spacing. */
export function smoothLine(control: Points, spacing: number): Polyline {
  const dense: [number, number][] = [];
  for (let i = 0; i < control.length - 1; i++) {
    const p1 = control[i]!;
    const p2 = control[i + 1]!;
    const p0 = control[i - 1] ?? [2 * p1[0] - p2[0], 2 * p1[1] - p2[1]];
    const p3 = control[i + 2] ?? [2 * p2[0] - p1[0], 2 * p2[1] - p1[1]];
    for (let s = 0; s < 32; s++) {
      const t = s / 32;
      const curve = (a: number, b: number, c: number, d: number): number =>
        0.5 *
        (2 * b +
          (c - a) * t +
          (2 * a - 5 * b + 4 * c - d) * t * t +
          (3 * b - a - 3 * c + d) * t ** 3);
      dense.push([curve(p0[0], p1[0], p2[0], p3[0]), curve(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  const last = control.at(-1)!;
  dense.push([last[0], last[1]]);
  return resample(toPolyline(dense), spacing);
}

export function resample(line: Polyline, spacing: number): Polyline {
  const count = Math.max(1, Math.round(line.length / spacing));
  const points: [number, number][] = [];
  let segment = 1;
  for (let i = 0; i <= count; i++) {
    const target = (line.length * i) / count;
    while (segment < line.at.length - 1 && line.at[segment]! < target) segment++;
    const from = line.at[segment - 1]!;
    const span = line.at[segment]! - from || 1;
    const t = Math.min(1, Math.max(0, (target - from) / span));
    points.push([
      line.x[segment - 1]! + (line.x[segment]! - line.x[segment - 1]!) * t,
      line.z[segment - 1]! + (line.z[segment]! - line.z[segment - 1]!) * t,
    ]);
  }
  return toPolyline(points);
}

/** Moves a line sideways. Positive values go to the right of its direction. */
export function offsetLine(line: Polyline, distance: number): Points {
  const points: [number, number][] = [];
  const last = line.x.length - 1;
  for (let i = 0; i <= last; i++) {
    const a = Math.max(0, i - 1);
    const b = Math.min(last, i + 1);
    const dx = line.x[b]! - line.x[a]!;
    const dz = line.z[b]! - line.z[a]!;
    const length = Math.hypot(dx, dz) || 1;
    points.push([line.x[i]! - (dz / length) * distance, line.z[i]! + (dx / length) * distance]);
  }
  return points;
}

export function distanceToSegment(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.min(1, Math.max(0, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
}
