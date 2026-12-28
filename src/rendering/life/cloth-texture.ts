import {
  DataArrayTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  NoColorSpace,
  RepeatWrapping,
  RGBAFormat,
  UnsignedByteType,
} from 'three/webgpu';
import { BORDER_COUNT, PRINT_COUNT } from '../../world/life/people.ts';
import { clamp, hash, smoothstep } from '../../world/random.ts';

/** Printed patterns and embroidery, as distances to the edge of a shape. So edges stay sharp. */
const PRINT_SIDE = 128;
const RELIEF_SIDE = 256;
const TAU = Math.PI * 2;

/** Distances to two shapes in shares of a tile, negative inside. */
type Print = (x: number, y: number) => readonly [number, number];

const wrap = (v: number): number => v - Math.round(v);
const band = (v: number, half: number): number => Math.abs(v) - half;
/** Pointed oval from the origin along an angle. */
function leaf(x: number, y: number, angle: number, long: number, wide: number): number {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const along = (x * c + y * s) / long;
  const across = -x * s + y * c;
  if (along < 0 || along > 1) return Math.hypot(x, y) * 0.5 + 0.02;
  return Math.abs(across) - wide * Math.sin(along * Math.PI) ** 0.8;
}

const PRINTS: readonly Print[] = [
  () => [1, 1],
  // Sprigs with leaves and berries.
  (x, y) => {
    let a = 1;
    let b = 1;
    for (const [cx, cy, turn] of [
      [0.25, 0.28, 0.5],
      [0.75, 0.78, 2.4],
    ] as const) {
      const px = wrap(x - cx);
      const py = wrap(y - cy);
      const c = Math.cos(turn);
      const s = Math.sin(turn);
      const u = px * c + py * s;
      const v = -px * s + py * c;
      a = Math.min(a, Math.max(band(v - 0.02 * Math.sin(u * 9), 0.007), Math.abs(u) - 0.2));
      for (let i = -2; i <= 2; i++) {
        a = Math.min(
          a,
          leaf(u - i * 0.075, v, 0.95, 0.12, 0.024),
          leaf(u - i * 0.075, v, -0.95, 0.12, 0.024),
        );
      }
      b = Math.min(b, Math.hypot(u - 0.235, v) - 0.026, Math.hypot(u - 0.2, v - 0.05) - 0.017);
    }
    return [a, b];
  },
  // Suns.
  (x, y) => {
    let a = 1;
    let b = 1;
    for (const [cx, cy] of [
      [0.25, 0.25],
      [0.75, 0.75],
    ] as const) {
      const px = wrap(x - cx);
      const py = wrap(y - cy);
      const r = Math.hypot(px, py);
      const ray = (Math.abs((((Math.atan2(py, px) / TAU) * 12 + 100.5) % 1) - 0.5) / 12) * TAU * r;
      a = Math.min(a, Math.max(ray - 0.014 * (1.35 - r * 4), Math.abs(r - 0.155) - 0.048));
      b = Math.min(b, r - 0.078);
    }
    return [a, b];
  },
  // Waves like scales.
  (x, y) => {
    let a = 1;
    let b = 1;
    let top = -1;
    for (let row = -1; row <= 9; row++) {
      for (let column = -1; column <= 4; column++) {
        const cx = (column + (row % 2 ? 0.5 : 0)) / 4;
        const cy = row / 8;
        const r = Math.hypot(x - cx, y - cy);
        if (r > 0.136 || y < cy - 0.001 || row <= top) continue;
        if (y - cy < 0) continue;
        top = row;
        a = Math.min(band(r - 0.12, 0.009), band(r - 0.084, 0.008));
        b = r - 0.047;
      }
    }
    return [a, b];
  },
  // Honeycomb.
  (x, y) => {
    const px = x * 4;
    const py = y * 4 * 0.866 * (4 / (4 * 0.866)) * 1;
    let first = 9;
    let second = 9;
    let id = 0;
    for (let j = -1; j <= 5; j++) {
      for (let i = -1; i <= 5; i++) {
        const cx = i + (((j % 2) + 2) % 2) * 0.5;
        const d = Math.hypot(px - cx, (py - j) * 0.95);
        if (d < first) {
          second = first;
          first = d;
          id = hash((i + 4) % 4, (j + 4) % 4, 3) % 5;
        } else if (d < second) second = d;
      }
    }
    const edge = (second - first) / 8;
    return [edge - 0.012, id === 0 ? 0.034 - edge : 1];
  },
  // Woven diamonds.
  (x, y) => {
    const jag = 0.012 * Math.sign(Math.sin(y * TAU * 16));
    const px = Math.abs(wrap(x * 2) / 2) + jag;
    const py = Math.abs(wrap(y * 2) / 2);
    const r = px * 1.1 + py;
    return [Math.min(band(r - 0.185, 0.022), r - 0.06), band(r - 0.125, 0.011)];
  },
  // Stripes.
  (_, y) => [
    Math.min(band(wrap(y - 0.2), 0.085), band(wrap(y - 0.72), 0.04)),
    Math.min(band(wrap(y - 0.36), 0.011), band(wrap(y - 0.62), 0.011), band(wrap(y - 0.82), 0.011)),
  ],
  // Small flowers.
  (x, y) => {
    let a = 1;
    let b = 1;
    for (const [cx, cy, turn] of [
      [0.2, 0.2, 0],
      [0.7, 0.35, 0.5],
      [0.4, 0.7, 0.9],
      [0.9, 0.85, 0.2],
    ] as const) {
      const px = wrap(x - cx);
      const py = wrap(y - cy);
      const r = Math.hypot(px, py);
      const petal = Math.abs(Math.cos((Math.atan2(py, px) + turn) * 2.5));
      a = Math.min(a, r - 0.052 - 0.05 * petal ** 0.7);
      b = Math.min(b, r - 0.029);
    }
    return [Math.max(a, 0.012 - b), b];
  },
  // Checks. Both directions together are darker.
  (x, y) => [band(wrap(x * 2) / 2, 0.125), band(wrap(y * 2) / 2, 0.125)],
  // Rings and dots.
  (x, y) => {
    const p = Math.hypot(wrap(x * 2) / 2, wrap(y * 2) / 2);
    const q = Math.hypot(wrap(x * 2 + 0.5) / 2, wrap(y * 2 + 0.5) / 2);
    return [Math.min(band(p - 0.105, 0.016), q - 0.035), p - 0.045];
  },
];

/** Embroidered bands. The hem is at y = 0. */
const BORDERS: readonly Print[] = [
  (x, y) => {
    const px = Math.abs(wrap(x * 2) / 2);
    const zig = Math.max((y - 0.62) * 0.4, px * 0.9 - (0.62 - y) * 0.45, 0.24 - y);
    return [
      Math.min(band(y - 0.12, 0.05), zig, band(y - 0.93, 0.035)),
      Math.hypot(Math.abs(px - 0.25), (y - 0.62) * 0.8) - 0.045,
    ];
  },
  (x, y) => {
    const wave = 0.5 + 0.17 * Math.sin(x * TAU * 2);
    return [
      Math.min(band(y - 0.08, 0.04), band((y - wave) * 0.75, 0.05), band(y - 0.93, 0.04)),
      Math.hypot(wrap(x * 2 - 0.75) / 2, (y - 0.62) * 0.75) - 0.055,
    ];
  },
  (x, y) => {
    const stem = 0.48 + 0.1 * Math.sin(x * TAU);
    let a = Math.min(band((y - stem) * 0.8, 0.022), band(y - 0.06, 0.03), band(y - 0.94, 0.03));
    for (let i = 0; i < 4; i++) {
      const px = wrap(x - i / 4);
      a = Math.min(a, leaf(px, (y - stem) * 0.8, i % 2 ? 1.0 : -1.0, 0.27, 0.052));
    }
    return [a, Math.hypot(wrap(x - 0.125), (y - 0.78) * 0.8) - 0.045];
  },
  (x, y) => {
    const px = wrap(x * 2) / 2;
    const r = Math.hypot(px, (y - 0.18) * 0.8);
    const ray =
      (Math.abs((((Math.atan2(y - 0.18, px) / TAU) * 14 + 100) % 1) - 0.5) / 14) * TAU * r;
    return [
      Math.min(
        band(y - 0.08, 0.05),
        Math.max(ray - 0.02, band(r - 0.3, 0.075), 0.2 - y),
        band(y - 0.95, 0.03),
      ),
      Math.max(r - 0.16, 0.19 - y),
    ];
  },
];

function pack(data: Uint8Array<ArrayBuffer>, side: number, layers: number): DataArrayTexture {
  const texture = new DataArrayTexture(data, side, side, layers);
  texture.format = RGBAFormat;
  texture.type = UnsignedByteType;
  texture.colorSpace = NoColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/** Layers 0 to `PRINT_COUNT` - 1 are prints, then come the borders. */
export function paintPrints(): DataArrayTexture {
  const side = PRINT_SIDE;
  const all = [...PRINTS.slice(0, PRINT_COUNT), ...BORDERS.slice(0, BORDER_COUNT)];
  const data = new Uint8Array(side * side * 4 * all.length);
  let at = 0;
  for (const print of all) {
    for (let j = 0; j < side; j++) {
      for (let i = 0; i < side; i++) {
        const [a, b] = print((i + 0.5) / side, (j + 0.5) / side);
        data[at++] = clamp((0.5 - a * 7) * 255, 0, 255);
        data[at++] = clamp((0.5 - b * 7) * 255, 0, 255);
        data[at++] = 0;
        data[at++] = 255;
      }
    }
  }
  return pack(data, side, all.length);
}

export const RELIEF = { wrinkles: 0, knit: 1 } as const;

/** Slopes in red and green, and the height in blue. */
export function paintReliefs(): DataArrayTexture {
  const side = RELIEF_SIDE;
  const heights: ((x: number, y: number) => number)[] = [
    // Soft ridges in changing directions, as in cloth that has been worn for a day.
    (x, y) => {
      const bend = 0.12 * Math.sin(TAU * (y + 0.3)) + 0.07 * Math.sin(TAU * (2 * x + y));
      const ridge = (v: number, sharp: number): number =>
        (1 - Math.abs(Math.sin(v * Math.PI))) ** sharp;
      const a =
        ridge(3 * y + x + bend * 2.2, 1.5) *
        (0.5 + 0.5 * Math.sin(TAU * (x + 0.4 * Math.sin(TAU * y))));
      const b = ridge(4 * y - 2 * x + bend * 3, 1.7) * (0.5 + 0.5 * Math.sin(TAU * (x - y + 0.2)));
      const c = ridge(6 * y + x - bend * 4, 1.5) * (0.5 + 0.5 * Math.sin(TAU * (2 * x + y + 0.6)));
      return a * 0.6 + b * 0.5 + c * 0.24;
    },
    // Stitches like small arrows, eight in a row.
    (x, y) => {
      const u = ((x * 8) % 1) - 0.5;
      const v = y * 10 + Math.abs(u) * 1.1;
      const strand = Math.abs(Math.sin(v * Math.PI));
      return (
        (strand ** 0.7 * 0.7 + 0.3) *
        smoothstep(0.5, 0.36, Math.abs(u)) *
        smoothstep(0, 0.1, Math.abs(u))
      );
    },
  ];
  const strength = [13, 5];
  const data = new Uint8Array(side * side * 4 * heights.length);
  heights.forEach((height, layer) => {
    const h = new Float32Array(side * side);
    for (let j = 0; j < side; j++)
      for (let i = 0; i < side; i++) h[j * side + i] = height(i / side, j / side);
    for (let j = 0; j < side; j++) {
      for (let i = 0; i < side; i++) {
        const read = (a: number, b: number): number =>
          h[((j + b + side) % side) * side + ((i + a + side) % side)]!;
        const o = (layer * side * side + j * side + i) * 4;
        data[o] = clamp(128 + (read(-1, 0) - read(1, 0)) * strength[layer]! * 64, 0, 255);
        data[o + 1] = clamp(128 + (read(0, -1) - read(0, 1)) * strength[layer]! * 64, 0, 255);
        data[o + 2] = clamp(h[j * side + i]! * 255, 0, 255);
        data[o + 3] = 255;
      }
    }
  });
  return pack(data, side, heights.length);
}
