import type { Vec3 } from '../surface.ts';
import type { Draft, Tint } from '../towers/draft.ts';
import { lerp } from '../random.ts';
import { ball, curve, disc, hoop, lathe, TAU } from '../street/shapes.ts';
import { CLIMBER } from './layout.ts';
import { rod } from './rod.ts';

/** The glass climber in its own frame: its floor lies at 0 and the tether stands to the south. */

const WHITE: Tint = [0.95, 0.93, 0.88];
const PEARL: Tint = [0.85, 0.9, 0.92];
const OAK: Tint = [0.86, 0.74, 0.6];
const WARM: Tint = [1, 0.72, 0.36];
const SEA: Tint = [0.42, 0.95, 0.9];

/** Outline of the glass, from the floor to the crown. */
const SHELL: readonly (readonly [r: number, y: number])[] = [
  [3.32, -0.02],
  [3.46, 0.7],
  [3.5, 1.5],
  [3.4, 2.4],
  [3.05, 3.3],
  [2.35, 4.05],
  [1.3, 4.55],
];
/** Half of the angle that the door takes. */
const DOOR = 0.33;
const NORTH = -Math.PI / 2;

const shellAt = (t: number): [r: number, y: number] => {
  const at = t * (SHELL.length - 1);
  const line = curve(
    SHELL.map(([r, y]): Vec3 => [r, y, 0]),
    24,
  );
  const i = Math.min(23, Math.floor((at / (SHELL.length - 1)) * 24));
  const f = (at / (SHELL.length - 1)) * 24 - i;
  return [lerp(line[i]![0], line[i + 1]![0], f), lerp(line[i]![1], line[i + 1]![1], f)];
};

/** Floor, frame, seats and the arms that hold the tether. */
export function buildClimber(d: Draft): void {
  const sides = d.by(56, 32, 16, 10);
  d.use('timber', OAK, 0.2, 0.4);
  disc(d, 0, 0, 0, 2.5, sides);
  // Around the boards the floor is glass, so that one can look straight down.
  d.use('ceramic', WHITE, 0.05, 0.5);
  lathe(
    d,
    0,
    0,
    [
      [2.5, 0.004],
      [2.42, 0.03],
      [2.34, 0.004],
    ],
    sides,
  );
  d.use('lightline', WARM, 0, 0.5);
  lathe(
    d,
    0,
    0,
    [
      [2.56, 0.012],
      [2.5, 0.012],
    ],
    sides,
  );
  d.use('ceramic', WHITE, 0.08, 0.4);
  // The belly, with a glowing eye that is seen from below
  lathe(
    d,
    0,
    0,
    [
      [0.7, -0.8],
      [1.5, -0.66],
      [2.3, -0.3],
      [2.56, -0.04],
      [2.56, 0.01],
    ],
    sides,
  );
  lathe(
    d,
    0,
    0,
    [
      [3.26, -0.1],
      [3.42, -0.24],
      [3.52, -0.1],
      [3.46, 0.02],
      [3.3, 0.05],
      [3.22, 0.02],
      [3.22, -0.06],
      [3.26, -0.1],
    ],
    sides,
  );
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * TAU;
    d.tube(
      [
        [Math.cos(a) * 2.4, -0.12, Math.sin(a) * 2.4],
        [Math.cos(a) * 3.32, -0.12, Math.sin(a) * 3.32],
      ],
      0.045,
      d.by(7, 5, 4, 3),
    );
  }
  d.use('lightline', SEA, 0, 0.4);
  lathe(
    d,
    0,
    0,
    [
      [0, -0.84],
      [0.7, -0.8],
    ],
    sides,
  );
  d.tube(hoop(0, -0.12, 0, 3.53, sides), 0.022, 5);
  // Slim ribs follow the glass. The door stays free.
  d.use('ceramic', WHITE, 0.08, 0.4);
  const ribs = 10;
  for (let i = 0; i < ribs; i++) {
    const a = NORTH + DOOR + 0.05 + (i / (ribs - 1)) * (TAU - 2 * DOOR - 0.1);
    rod(
      d,
      Array.from({ length: d.by(17, 10, 6, 4) }, (_, k): Vec3 => {
        const [r, y] = shellAt(k / (d.by(17, 10, 6, 4) - 1));
        return [Math.cos(a) * (r + 0.02), y, Math.sin(a) * (r + 0.02)];
      }),
      (t) => lerp(0.055, 0.035, t),
      d.by(8, 5, 4, 3),
    );
  }
  // A frame closes the glass above the door.
  const [lintel, high] = shellAt(0.52);
  const over = (r: number, y: number): Vec3[] =>
    Array.from({ length: 9 }, (_, k): Vec3 => {
      const a = NORTH + lerp(-DOOR - 0.05, DOOR + 0.05, k / 8);
      return [Math.cos(a) * r, y, Math.sin(a) * r];
    });
  d.tube(over(lintel + 0.03, high), 0.055, d.by(8, 5, 4, 3));
  d.use('lightline', SEA, 0, 0.4);
  d.tube(over(lintel - 0.03, high - 0.045), 0.012, 4);
  d.use('ceramic', WHITE, 0.08, 0.4);
  // The crown carries the motor.
  lathe(
    d,
    0,
    0,
    [
      [1.05, 4.43],
      [1.42, 4.44],
      [1.5, 4.6],
      [1.2, 4.95],
      [0.5, 5.2],
      [0, 5.26],
    ],
    sides,
  );
  d.use('lightline', WARM, 0, 0.5);
  d.tube(hoop(0, 4.5, 0, 1.44, sides), 0.03, 5);
  d.use('emissive', [1, 0.82, 0.55], 0.1, 0.5);
  lathe(
    d,
    0,
    0,
    [
      [0.05, 4.36],
      [1.1, 4.42],
    ],
    sides,
  );
  // Handrail at the front, two curved benches at the back
  d.use('timber', OAK, 0.2, 0.4);
  const railAt = (from: number, to: number, r: number, y: number): Vec3[] =>
    Array.from({ length: 13 }, (_, i): Vec3 => {
      const a = lerp(from, to, i / 12);
      return [Math.cos(a) * r, y, Math.sin(a) * r];
    });
  for (const side of [-1, 1]) {
    d.use('timber', OAK, 0.2, 0.4);
    d.tube(
      railAt(NORTH + side * (DOOR + 0.08), NORTH + side * 1.62, 3.14, 1.02),
      0.04,
      d.by(8, 5, 4, 3),
    );
    d.use('ceramic', WHITE, 0.1, 0.4);
    for (const a of [DOOR + 0.1, 0.76, 1.18, 1.6]) {
      const [c, s] = [Math.cos(NORTH + side * a), Math.sin(NORTH + side * a)];
      d.tube(
        [
          [c * 3.14, 0, s * 3.14],
          [c * 3.14, 1.02, s * 3.14],
        ],
        0.024,
        6,
      );
    }
    const mid = Math.PI / 2 + side * 0.72;
    d.use('timber', OAK, 0.2, 0.6);
    const seat = (r: number, y: number): Vec3[] => railAt(mid - 0.5, mid + 0.5, r, y);
    for (const r of [2.62, 2.76, 2.9, 3.04]) d.tube(seat(r, 0.46), 0.05, d.by(6, 5, 4, 3), 0.6);
    d.use('ceramic', WHITE, 0.1, 0.4);
    for (const a of [mid - 0.4, mid + 0.4])
      rod(
        d,
        [
          [Math.cos(a) * 2.6, 0.42, Math.sin(a) * 2.6],
          [Math.cos(a) * 2.9, 0.02, Math.sin(a) * 2.9],
        ],
        0.04,
        6,
      );
  }
  // Two arms and a collar of rollers at the tether
  const far = -CLIMBER.z;
  for (const [y, r] of [
    [3.55, 3.05],
    [-0.35, 3.3],
  ] as const) {
    d.use('ceramic', WHITE, 0.1, 0.4);
    if (y > 0) d.tube(hoop(0, y, far, r, sides), 0.17, d.by(10, 6, 4, 3));
    for (const side of [-1, 1]) {
      if (y < 0) continue;
      rod(
        d,
        curve(
          [
            // They grow out of the two ribs beside the south.
            [side * 0.93, y - 0.3, 2.93],
            [side * 1.3, y + 0.16, 3.7],
            [side * 1.62, y + 0.2, 4.7],
            [side * 1.62, y, far - Math.sqrt(r * r - 1.62 ** 2)],
          ],
          d.by(12, 7, 4, 3),
        ),
        (t) => 0.14 - 0.05 * Math.sin(t * Math.PI),
        d.by(12, 7, 4, 3),
      );
      ball(d, side * 0.93, y - 0.3, 2.95, 0.14, d.by(14, 9, 5, 4), 1);
    }
    if (y < 0) continue;
    d.use('lightline', SEA, 0, 0.4);
    d.tube(hoop(0, y - 0.17, far, r, sides), 0.03, 4);
    d.use('brass', [1, 0.93, 0.78], 0.15, 0.4);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU;
      ball(
        d,
        Math.cos(a) * (r - 0.12),
        y,
        far + Math.sin(a) * (r - 0.12),
        0.2,
        d.by(12, 8, 5, 4),
        1.2,
      );
    }
  }
}

/** Curved glass from one angle to another. */
function pane(d: Draft, from: number, to: number, steps: number, top = 1): void {
  const rows = 12;
  d.grid(steps, rows, false, (i, j, p) => {
    const [r, y] = shellAt((j / rows) * top);
    const a = lerp(to, from, i / steps);
    p[0] = Math.cos(a) * r;
    p[1] = y;
    p[2] = Math.sin(a) * r;
    p[3] = i / steps;
    p[4] = j / rows;
  });
}

export function buildClimberGlass(d: Draft): void {
  d.use('glass', [1, 1, 1], 0, 0.5);
  lathe(
    d,
    0,
    0,
    [
      [3.23, -0.012],
      [2.54, -0.012],
    ],
    48,
  );
  pane(d, NORTH + DOOR, NORTH + TAU - DOOR, 48);
  // Above the door
  d.grid(8, 5, false, (i, j, p) => {
    const [r, y] = shellAt(lerp(0.52, 1, j / 5));
    const a = lerp(NORTH + DOOR, NORTH - DOOR, i / 8);
    p[0] = Math.cos(a) * r;
    p[1] = y;
    p[2] = Math.sin(a) * r;
  });
}

/** One of the two leaves of the door. They slide around the glass. */
export function buildDoor(d: Draft, side: 1 | -1): void {
  d.use('glass', [1, 1, 1], 0, 0.5);
  d.grid(5, 8, false, (i, j, p) => {
    const [r, y] = shellAt((j / 8) * 0.52);
    const [a, b] = side > 0 ? [DOOR, 0] : [0, -DOOR];
    const angle = NORTH + lerp(a, b, i / 5);
    p[0] = Math.cos(angle) * (r + 0.05);
    p[1] = y;
    p[2] = Math.sin(angle) * (r + 0.05);
  });
}

/** Tether above the socket: a bundle of dark ribbons with the rails of the climbers. */
export function buildTether(d: Draft, from: number, to: number, parts: number): void {
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU + Math.PI / 6;
    d.use('ceramic', [0.42, 0.46, 0.5], 0.1, 0.3);
    const at = (t: number, off: number): Vec3 => {
      const y = lerp(from, to, t);
      return [Math.cos(a) * 1.15 - Math.sin(a) * off, y, Math.sin(a) * 1.15 + Math.cos(a) * off];
    };
    for (let i = 0; i < parts; i++) {
      const [t0, t1] = [i / parts, (i + 1) / parts];
      d.quad(at(t0, 0.55), at(t0, -0.55), at(t1, -0.55), at(t1, 0.55), 0, t0 * (to - from));
      d.quad(at(t0, -0.55), at(t0, 0.55), at(t1, 0.55), at(t1, -0.55), 0, t0 * (to - from));
    }
    d.use('lightline', k ? SEA : WARM, 0, 0.3 + k * 0.2);
    d.tube([at(0, 0), at(1, 0)], 0.09, 4);
  }
  d.use('ceramic', PEARL, 0.1, 0.3);
  d.tube(
    [
      [0, from, 0],
      [0, to, 0],
    ],
    0.42,
    d.by(12, 8, 5, 4),
  );
}
