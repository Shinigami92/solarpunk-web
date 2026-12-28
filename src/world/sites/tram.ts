import type { Vec3 } from '../surface.ts';
import type { Draft } from '../towers/draft.ts';
import { boards, brass, cells, coolLine, glow, shell, warmLine } from '../street/kinds.ts';
import { bolt, boltRing, fine, slab } from '../street/craft.ts';
import { ball, disc, hoop, lathe, TAU, pole } from '../street/shapes.ts';
import {
  band,
  bed,
  bedShape,
  drawPetal,
  DUSK,
  lay,
  LIFT,
  onPetal,
  PALE,
  ribbon,
  SAND,
  SEA,
  terrace,
  type Petal,
  type Site,
} from './common.ts';
import { roundBench, stand } from './details.ts';
import { EXIT, SWITCH, tramRoutes } from './routes.ts';

/** Half the distance between two rails. */
const GAUGE = 0.62;
/** The hall opens to the west, where the avenue passes. */
const HALL = { from: -1.02, to: 0.98, ribs: 11 } as const;
const PLATFORM = LIFT + 0.28;
/** One step on each side of the platform. */
const HALFWAY = LIFT + 0.14;
export const SIGNAL = 5.1;

/** Curve of a rib. It rises at the rim and reaches over the tracks. */
const rib = (a: number, t: number): readonly [r: number, y: number] => {
  const open = Math.cos((a - (HALL.from + HALL.to) / 2) * 1.12) ** 0.75;
  const reach = 6.5 + 9.8 * open;
  const high = 5.4 + 4.6 * open;
  return [
    17.1 + 0.9 * Math.sin(Math.PI * Math.min(1, t * 2.2)) - reach * t ** 1.55,
    LIFT +
      high * Math.sin((Math.PI / 2) * Math.min(1, t * 1.22)) ** 0.8 -
      1.4 * Math.max(0, t - 0.7) ** 1.3 * 2,
  ];
};
const onHall = (u: number, t: number, lift = 0): Vec3 => {
  const a = HALL.from + (HALL.to - HALL.from) * u;
  const [r, y] = rib(a, t);
  return [Math.cos(a) * r, y + lift, Math.sin(a) * r];
};

/** Half shell of ribs, glass and solar leaves over the platform. */
function hall(d: Draft): void {
  const across = d.by(30, 10, 5, 3);
  const rows = d.by(16, 8, 4, 3);
  const start = 0.26;
  const skin = (k: number): Vec3[] =>
    Array.from({ length: rows + 1 }, (_, j) =>
      onHall(k / across, start + ((1 - start) * j) / rows),
    );
  const lines = Array.from({ length: across + 1 }, (_, k) => skin(k));
  // Louvres let the breeze in below, solar cells cover the roof, and the rim stays bright.
  const low = Math.round(rows * 0.32);
  const high = rows - Math.max(1, Math.round(rows * 0.12));
  for (const [from, to] of [
    [low, high],
    [high, rows],
  ] as const) {
    for (const outside of [true, false]) {
      if (to === rows) shell(d);
      else if (outside) cells(d, 0.4);
      else boards(d, 0.3);
      d.grid(across, to - from, false, (i, j, p) => {
        const k = outside ? across - i : i;
        const [x, y, z] = lines[k]![from + j]!;
        p[0] = x;
        p[1] = y - (outside ? 0 : 0.07);
        p[2] = z;
        p[3] = (k / across) * 30;
        p[4] = (from + j) * 1.1;
      });
    }
  }
  if (d.lod < 2) {
    boards(d, 0.4);
    const count = d.by(7, 3, 1, 1);
    for (let k = 0; k < count; k++) {
      const t = start + (0.32 * (1 - start) * (k + 0.4)) / count;
      d.tube(
        Array.from({ length: across + 1 }, (_, i) => onHall(i / across, t, -0.02)),
        0.07,
        4,
        0.35,
      );
    }
  }
  const count = d.by(HALL.ribs, 7, 3, 2);
  const steps = d.by(18, 8, 4, 3);
  for (let k = 0; k < count; k++) {
    shell(d);
    const turn = HALL.from + ((HALL.to - HALL.from) * k) / (count - 1);
    pole(
      d,
      Array.from({ length: steps + 1 }, (_, i) =>
        onHall(k / (count - 1), i / steps, i ? -0.12 : -0.4),
      ),
      (t) => d.by(0.24, 0.24, 0.3, 0.4) * (1 - t * 0.72),
      d.by(7, 4, 3, 3),
      [-Math.sin(turn), 0, Math.cos(turn)],
    );
    if (d.lod > 0) continue;
    const [fx, , fz] = onHall(k / (count - 1), 0);
    d.use('iron', [0.62, 0.68, 0.66], 0.3, 0.4);
    lathe(
      d,
      fx,
      fz,
      [
        [0.46, -0.3],
        [0.46, LIFT + 0.07],
        [0.44, LIFT + 0.09],
        [0.34, LIFT + 0.1],
        [0.3, LIFT + 0.15],
        [0.285, LIFT + 0.46],
        [0.24, LIFT + 0.48],
      ],
      22,
    );
    boltRing(d, fx, LIFT + 0.09, fz, 0.39, 8, 0.024, turn);
    warmLine(d);
    d.tube(
      Array.from({ length: 13 }, (_, i) => {
        const t = 0.08 + (i / 12) * 0.88;
        return onHall(k / (count - 1), t, -0.13 - 0.25 * (1 - t * 0.72));
      }),
      0.024,
      3,
    );
  }
  if (d.lod > 1) return;
  shell(d);
  const n = d.by(40, 16, 4, 4);
  d.tube(
    Array.from({ length: n + 1 }, (_, i) => onHall(i / n, 1, -0.02)),
    0.14,
    d.by(6, 4, 3, 3),
  );
  if (d.lod > 0) return;
  coolLine(d);
  d.tube(
    Array.from({ length: 41 }, (_, i) => onHall(i / 40, 1.004, -0.16)),
    0.03,
    4,
  );
}

function platform(d: Draft): void {
  const n = d.by(30, 12, 5, 3);
  const [from, to] = [HALL.from + 0.06, HALL.to - 0.06];
  lay(d, PALE, 0.5);
  band(
    d,
    [
      [16.36, LIFT - 0.2],
      [16.36, HALFWAY],
      [16, HALFWAY],
      [16, PLATFORM],
      [14.25, PLATFORM],
      [14.2, PLATFORM - 0.04],
      [14.2, HALFWAY],
      [13.86, HALFWAY],
      [13.86, LIFT],
    ].map(([r, y]) => [r!, y!] as const),
    n,
    from,
    to,
  );
  if (d.lod > 1) return;
  const tactile = (r: number, wide: number): void =>
    band(
      d,
      [
        [r + wide, PLATFORM + 0.006],
        [r, PLATFORM + 0.006],
      ],
      n,
      from,
      to,
    );
  d.use('brass', [1, 0.82, 0.5], 0.1, 0.4);
  tactile(14.42, 0.16);
  for (const a of [from, to]) {
    lay(d, PALE, 0.5);
    const c = Math.cos(a);
    const s = Math.sin(a);
    const p = (r: number, y: number): Vec3 => [c * r, y, s * r];
    for (const [r0, r1, low, high] of [
      [13.86, 16.36, LIFT - 0.2, HALFWAY],
      [14.2, 16, HALFWAY, PLATFORM],
    ] as const) {
      if (a === from) d.quad(p(r0, low), p(r1, low), p(r1, high), p(r0, high));
      else d.quad(p(r1, low), p(r0, low), p(r0, high), p(r1, high));
    }
  }
  if (d.lod > 0) return;
  warmLine(d);
  band(
    d,
    [
      [14.19, PLATFORM - 0.1],
      [14.19, PLATFORM - 0.07],
    ].map(([r, y]) => [r!, y!] as const),
    n,
    from,
    to,
  );
  for (const [k, a] of SEATS.entries()) roundBench(d, 15.4, a, 1.25, PLATFORM, 1, k * 0.23);
}

/** Springs, plates and screws of a buffer at the end of a track. The track comes from the back. */
function buffer(d: Draft): void {
  for (const z of [-0.5, 0.5]) {
    d.use('iron', [1.3, 1.35, 1.4], 0.15, 0.4);
    d.tube(
      [
        [-0.08, 0.6, z],
        [-0.2, 0.6, z],
        [-0.34, 0.6, z],
      ],
      0.05,
      10,
    );
    d.use('iron', [0.5, 0.55, 0.55], 0.3, 0.4);
    d.tube(
      [
        [-0.33, 0.6, z],
        [-0.36, 0.6, z],
        [-0.375, 0.6, z],
        [-0.378, 0.6, z],
      ],
      (t) => (t === 1 ? 0 : t > 0.8 ? 0.12 : 0.15),
      16,
    );
    slab(d, 0, 0, z, 0.3, 0.03, 0.14, 0, { bevel: 0.006 });
    fine(d, () => {
      // Coils of the spring
      for (const x of [-0.13, -0.17, -0.21, -0.25, -0.29])
        d.tube(hoop(x, 0.6, z, 0.062, 10, [0, 1, 0], [0, 0, 1]), 0.012, 4);
      for (const x of [-0.24, 0.24])
        for (const b of [-0.09, 0.09]) bolt(d, [x, 0.03, z + b], [0, 1, 0], 0.022);
    });
  }
  // Slanted stripes, as a warning
  d.use('plaster', [0.95, 0.93, 0.86], 0.15, 0.3);
  for (const side of [-1, 1])
    for (let k = -2; k <= 2; k++) {
      const x = side * 0.0925;
      const p = (z: number, y: number): Vec3 => [x, y, z];
      const [a, b, c, e] = [
        p(k * 0.28 - 0.11, 0.425),
        p(k * 0.28 + 0.03, 0.425),
        p(k * 0.28 + 0.11, 0.775),
        p(k * 0.28 - 0.03, 0.775),
      ];
      if (side < 0) d.quad(a, b, c, e);
      else d.quad(a, e, c, b);
    }
}

/** Clips with a screw on both sides of the rails. */
function railClips(d: Draft, points: readonly Vec3[]): void {
  d.use('iron', [0.55, 0.6, 0.6], 0.3, 0.4);
  let next = 0.4;
  let run = 0;
  for (let i = 1; i < points.length; i++) {
    const [ax, , az] = points[i - 1]!;
    const [bx, , bz] = points[i]!;
    const l = Math.hypot(bx - ax, bz - az);
    const c = (bx - ax) / l;
    const s = (bz - az) / l;
    for (; next < run + l; next += 0.9) {
      const t = next - run;
      for (const side of [-GAUGE, GAUGE])
        for (const e of [-0.085, 0.085]) {
          const x = ax + c * t - s * (side + e);
          const z = az + s * t + c * (side + e);
          fine(d, () => {
            d.block(x, LIFT, z, 0.045, LIFT + 0.026, 0.025, Math.atan2(s, c));
            bolt(d, [x, LIFT + 0.026, z], [0, 1, 0], 0.014);
          });
        }
    }
    run += l;
  }
}

/** Mast that holds a signal lantern exactly above a switch. */
function signal(d: Draft, a: number, hanging: boolean): void {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const at = (r: number, y: number): Vec3 => [c * r, y, s * r];
  shell(d);
  // The first lantern hangs from the roof of the hall.
  if (hanging) {
    const [x, , z] = at(12, 0);
    d.tube(
      [
        [x, LIFT + SIGNAL + 0.5, z],
        [x, LIFT + 8.9, z],
      ],
      0.05,
      4,
    );
  } else {
    const n = d.by(14, 6, 3, 2);
    d.tube(
      Array.from({ length: n + 1 }, (_, i) => {
        const t = i / n;
        const r = 16.1 - 4.1 * t ** 2.4;
        return at(r, LIFT + (SIGNAL + 1.1) * Math.sin((Math.PI / 2) * t) ** 0.9);
      }),
      (t) => 0.17 - 0.1 * t,
      d.by(7, 4, 3, 3),
    );
    const [x, , z] = at(16.1, 0);
    if (d.lod < 2)
      lathe(
        d,
        x,
        z,
        [
          [0.42, LIFT - 0.02],
          [0.38, LIFT + 0.12],
          [0.18, LIFT + 0.36],
        ],
        d.by(22, 7, 4, 4),
      );
    if (d.lod === 0) boltRing(d, x, LIFT + 0.12, z, 0.35, 6, 0.024, a);
  }
  if (d.lod > 1) return;
  brass(d);
  const [tx, , tz] = at(12, 0);
  d.tube(
    [
      [tx, LIFT + SIGNAL + 1.1, tz],
      [tx, LIFT + SIGNAL + 0.45, tz],
    ],
    0.03,
    4,
  );
  lathe(
    d,
    tx,
    tz,
    [
      // The shade is closed from below.
      [0.05, LIFT + SIGNAL + 0.32],
      [0.52, LIFT + SIGNAL + 0.28],
      [0.4, LIFT + SIGNAL + 0.42],
      [0.05, LIFT + SIGNAL + 0.52],
    ],
    d.by(20, 8, 4, 4),
  );
}

export const tram: Site = {
  draw(stage) {
    const { d, rng, spot } = stage;
    terrace(d, stage.reach, [PALE, SAND, PALE, DUSK, PALE], [10, 9.8, 3.2, 3]);
    if (d.lod < 2) {
      // Star in the middle, where both long tracks cross
      for (let k = 0; k < 8; k++) {
        lay(d, k % 2 ? SAND : SEA, 0.2 + k * 0.07);
        const a = 0.3 + ((k + 0.5) / 8) * TAU;
        ribbon(
          d,
          Array.from({ length: d.by(19, 6, 1, 1) }, (_, i): Vec3 => {
            const r = 3.4 + 6 * (i / (d.by(19, 6, 1, 1) - 1));
            return [Math.cos(a) * r, LIFT + 0.004, Math.sin(a) * r];
          }),
          (t) => 0.04 + 0.85 * Math.sin(Math.PI * t) ** 0.8,
        );
      }
      const beds = tramRoutes.filter(({ id }) => id !== 'in');
      for (const { points } of beds) {
        d.use('slate', [0.36, 0.42, 0.48], 0.15, 0.4);
        ribbon(d, points, GAUGE + 0.3, 0.01);
      }
      for (const { points } of beds) {
        d.use('iron', [1.5, 1.55, 1.6], 0.02, 0.4);
        for (const side of [-GAUGE, GAUGE]) ribbon(d, points, 0.055, 0.022, side);
      }
      for (const { points } of tramRoutes) {
        d.use('slate', [0.16, 0.2, 0.24], 0.05, 0.4);
        ribbon(d, points, 0.2, 0.016);
      }
      for (const i of [0, 1, 2, 3]) {
        const a = SWITCH(i);
        const [x, z] = [Math.cos(a) * 12, Math.sin(a) * 12];
        brass(d);
        band(
          d,
          [
            [1.5, LIFT + 0.028],
            [1.4, LIFT + 0.028],
          ],
          d.by(36, 14, 4, 4),
          0,
          TAU,
          x,
          z,
        );
      }
      // Buffers stop the tracks that lead nowhere.
      for (const { id, points } of beds) {
        if (!id.endsWith('end')) continue;
        const [x, , z] = points.at(-1)!;
        const [bx, , bz] = points.at(-2)!;
        const a = Math.atan2(z - bz, x - bx);
        d.use('ceramic', [1, 0.42, 0.34], 0.1, 0.3);
        d.block(x, LIFT + 0.42, z, 0.09, LIFT + 0.78, 0.72, a, true);
        d.use('iron', [0.8, 0.84, 0.88], 0.2, 0.3);
        for (const side of [-0.5, 0.5])
          d.block(x - Math.sin(a) * side, LIFT, z + Math.cos(a) * side, 0.16, LIFT + 0.45, 0.08, a);
        if (d.lod === 0) buffer(spot(x, z, a));
      }
      if (d.lod === 0) for (const { points } of beds) railClips(d, points);
    }
    hall(d);
    platform(d);
    for (const i of [0, 1, 2, 3]) {
      const a = SWITCH(i);
      signal(d, a, i === 0);
      stand(spot(Math.cos(a) * 12, Math.sin(a) * 12, a, LIFT + 0.02), 'track', 0.2 + i * 0.2);
    }
    // Gate through which the line leaves for the avenue
    const c = Math.cos(EXIT);
    const s = Math.sin(EXIT);
    for (const sign of [-1, 1]) {
      const petal: Petal = {
        x: c * 15.6 - s * sign * 2.1,
        z: s * 15.6 + c * sign * 2.1,
        angle: EXIT + (sign * Math.PI) / 2,
        spine: (t) => [0.5 * Math.sin(Math.PI * t) - 1.9 * t ** 3, LIFT + 6.4 * t],
        width: 1.5,
        cup: 0.14,
      };
      drawPetal(
        d,
        petal,
        d.by(4, 2, 1, 1),
        d.by(10, 4, 2, 1),
        () => shell(d),
        () => cells(d, 0.3),
        () => warmLine(d),
      );
      if (d.lod > 0) continue;
      glow(d);
      const [x, y, z] = onPetal(petal, 0, 0.98);
      ball(d, x, y, z, 0.12, 8);
    }
    for (const [r0, r1, from, to] of BEDS) bed(stage, r0, r1, from, to, 'cherry', 0.66);
    if (d.lod > 1) return;
    // Clock of the station, on a slender stand in front of the hall
    shell(d);
    const [cx, cz] = CLOCK;
    d.tube(
      [
        [cx, LIFT, cz],
        [cx, LIFT + 3.4, cz],
      ],
      (t) => 0.12 - 0.05 * t,
      d.by(8, 4, 3, 3),
    );
    brass(d);
    const [u, v]: [Vec3, Vec3] = [
      [0, 1, 0],
      [Math.SQRT1_2, 0, Math.SQRT1_2],
    ];
    d.tube(hoop(cx, LIFT + 3.95, cz, 0.55, d.by(28, 10, 4, 4), u, v), 0.06, d.by(6, 3, 3, 3));
    if (d.lod > 0) return;
    for (const [angle, long] of [
      [0.6, 0.3],
      [2.4, 0.46],
    ] as const)
      d.tube(
        [
          [cx, LIFT + 3.95, cz],
          [
            cx + Math.sin(angle) * long * v[0],
            LIFT + 3.95 + Math.cos(angle) * long,
            cz + Math.sin(angle) * long * v[2],
          ],
        ],
        0.022,
        4,
      );
    warmLine(d);
    d.tube(hoop(cx, LIFT + 3.95, cz, 0.48, 28, u, v), 0.018, 3);
    lay(d, PALE, rng.next());
    disc(d, cx, LIFT + 0.03, cz, 0.4, 16);
  },
  shape(b) {
    b.ring(0, 0, 15.1, 0.9, HALL.from + 0.06, HALL.to - 0.06, 10, 0, PLATFORM, true);
    b.ring(0, 0, 15.11, 1.25, HALL.from + 0.06, HALL.to - 0.06, 10, 0, HALFWAY, true);
    for (let k = 0; k < HALL.ribs; k++) {
      const a = HALL.from + ((HALL.to - HALL.from) * k) / (HALL.ribs - 1);
      b.add(Math.cos(a) * 17.2, Math.sin(a) * 17.2, 0.35, 0.22, 0, 3.6, false, a);
    }
    for (const a of SEATS) {
      b.add(Math.cos(a) * 15.45, Math.sin(a) * 15.45, 0.26, 1.35, 0, PLATFORM + 0.46, true, a);
      b.add(Math.cos(a) * 15.75, Math.sin(a) * 15.75, 0.08, 1.35, 0, PLATFORM + 0.95, false, a);
    }
    for (const i of [1, 2, 3])
      b.add(Math.cos(SWITCH(i)) * 16.1, Math.sin(SWITCH(i)) * 16.1, 0.17, 0.17, 0, 4.6);
    for (const sign of [-1, 1])
      b.add(
        Math.cos(EXIT) * 15.6 - Math.sin(EXIT) * sign * 2.3,
        Math.sin(EXIT) * 15.6 + Math.cos(EXIT) * sign * 2.3,
        0.6,
        0.14,
        0,
        LIFT + 4,
        false,
        EXIT,
      );
    for (const { id, points } of tramRoutes) {
      if (!id.endsWith('end')) continue;
      const [x, , z] = points.at(-1)!;
      const [bx, , bz] = points.at(-2)!;
      b.add(x, z, 0.12, 0.7, 0, LIFT + 0.78, false, Math.atan2(z - bz, x - bx));
    }
    b.add(...CLOCK, 0.1, 0.1, 0, LIFT + 3.4);
    for (const [r0, r1, from, to] of BEDS) bedShape(b, r0, r1, from, to);
  },
};

const SEATS = [-0.75, -0.3, 0.05, 0.62] as const;
const CLOCK = [4.2, 14] as const;
const BEDS = [[15.6, 16.8, 1.2, 1.62]] as const;
