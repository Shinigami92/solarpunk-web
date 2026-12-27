import { Weave, type P3 } from './weave.ts';

type Extra = (point: P3, row: number, column: number) => readonly number[];

/** Box with sharp edges, for wood and frames. Twelve triangles. */
export function box(weave: Weave, c: P3, half: P3, extra: Extra, tilt = 0): void {
  const cos = Math.cos(tilt);
  const sin = Math.sin(tilt);
  const faces: [P3, P3][] = [
    [
      [1, 0, 0],
      [0, 1, 0],
    ],
    [
      [-1, 0, 0],
      [0, 0, 1],
    ],
    [
      [0, 1, 0],
      [0, 0, 1],
    ],
    [
      [0, -1, 0],
      [1, 0, 0],
    ],
    [
      [0, 0, 1],
      [1, 0, 0],
    ],
    [
      [0, 0, -1],
      [0, 1, 0],
    ],
  ];
  for (const [n, u] of faces) {
    const w: P3 = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
    weave.grid(
      1,
      1,
      (t, s) => {
        const a = t * 2 - 1;
        const b = s * 2 - 1;
        const x = (n[0] + u[0] * a + w[0] * b) * half[0];
        const y = (n[1] + u[1] * a + w[1] * b) * half[1];
        const z = (n[2] + u[2] * a + w[2] * b) * half[2];
        // The tilt leans it back around the x axis.
        return [c[0] + x, c[1] + y * cos - z * sin, c[2] + y * sin + z * cos];
      },
      extra,
      { flip: true },
    );
  }
}

/** Round bar through points. */
export function pipe(
  weave: Weave,
  points: readonly P3[],
  radius: number,
  extra: Extra,
  rows = 8,
  sides = 6,
): void {
  const last = points.length - 1;
  const at = (t: number): P3 => {
    const f = Math.min(Math.max(t, 0), 1) * last;
    const i = Math.min(Math.floor(f), last - 1);
    const k = f - i;
    const p = (n: number): P3 => points[Math.min(Math.max(n, 0), last)]!;
    const [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    const mix = (n: 0 | 1 | 2): number =>
      b[n] +
      0.5 *
        k *
        (c[n] -
          a[n] +
          k * (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n] + k * (3 * (b[n] - c[n]) + d[n] - a[n])));
    return [mix(0), mix(1), mix(2)];
  };
  weave.tube(
    rows,
    sides,
    (t) => {
      const a = at(t - 0.02);
      const b = at(t + 0.02);
      const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1;
      const d: P3 = [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l];
      // Any axis that is square to the way.
      const helper: P3 = Math.abs(d[0]) > 0.8 ? [0, 0, 1] : [1, 0, 0];
      const dot = helper[0] * d[0] + helper[1] * d[1] + helper[2] * d[2];
      const w: P3 = [helper[0] - d[0] * dot, helper[1] - d[1] * dot, helper[2] - d[2] * dot];
      const k = radius / (Math.hypot(w[0], w[1], w[2]) || 1);
      const side: P3 = [w[0] * k, w[1] * k, w[2] * k];
      const u: P3 = [
        side[1] * d[2] - side[2] * d[1],
        side[2] * d[0] - side[0] * d[2],
        side[0] * d[1] - side[1] * d[0],
      ];
      return { c: at(t), u, w: side };
    },
    extra,
  );
}
