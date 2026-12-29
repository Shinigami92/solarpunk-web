import type { Vec3 } from '../surface.ts';
import type { Draft } from '../towers/draft.ts';

/**
 * Round bar along a bent line. Its frame turns along with the line, so that it also keeps its
 * shape where the line passes the vertical. `Draft.tube` gets pinched there. Both ends are closed.
 */
export function rod(
  d: Draft,
  points: readonly Vec3[],
  radius: number | ((t: number) => number),
  sides = d.by(8, 5, 4, 3),
): void {
  const rows = points.length - 1;
  const frames: number[][] = [];
  let side: number[] = [];
  let long = 0;
  for (let j = 0; j <= rows; j++) {
    const a = points[Math.max(0, j - 1)]!;
    const b = points[Math.min(rows, j + 1)]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1;
    const [tx, ty, tz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l];
    if (j === 0) side = Math.abs(ty) > 0.8 ? [1, 0, 0] : [0, 1, 0];
    else long += Math.hypot(...points[j]!.map((value, n) => value - points[j - 1]![n]!));
    const off = side[0]! * tx + side[1]! * ty + side[2]! * tz;
    side = [side[0]! - tx * off, side[1]! - ty * off, side[2]! - tz * off];
    const m = Math.hypot(...side) || 1;
    const [x, y, z] = (side = side.map((value) => value / m)) as unknown as Vec3;
    frames.push([x, y, z, y * tz - z * ty, z * tx - x * tz, x * ty - y * tx, long]);
  }
  d.grid(sides, rows + 2, true, (i, row, p) => {
    const j = Math.min(rows, Math.max(0, row - 1));
    const f = frames[j]!;
    const end = row === 0 || row === rows + 2;
    const r = end ? 1e-3 : typeof radius === 'number' ? radius : radius(j / rows);
    const angle = (-i / sides) * Math.PI * 2;
    const [c, s] = [Math.cos(angle) * r, Math.sin(angle) * r];
    for (let n = 0; n < 3; n++) p[n] = points[j]![n]! + f[n]! * c + f[n + 3]! * s;
    p[3] = (i / sides) * r * 6.28;
    p[4] = f[6]!;
  });
}
