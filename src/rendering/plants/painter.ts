import {
  DataArrayTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGBAFormat,
  UnsignedByteType,
} from 'three/webgpu';
import { fbm2, Random } from '../../world/random.ts';

/**
 * Paints the leaf, flower and bark textures. The textures don't store colours but how a texel is
 * built, so that every species, season and growth state can mix its own colours in the shader:
 *
 * red: shade. Below 0.16 it is wood, above it is leaf or petal from dark to light
 * green: random value per leaf
 * blue: 1 on petals and fruits
 * alpha: coverage. The colours are premultiplied.
 *
 * A second texture has the slope of each leaf in red and green.
 */
export const LAYERS = [
  'plane',
  'olive',
  'cypress',
  'blossom',
  'jacaranda',
  'willow',
  'willowTip',
  'pine',
  'citrus',
  'laurel',
  'hydrangea',
  'oleander',
  'lavender',
  'fern',
  'broom',
  'ivy',
  'bougainvillea',
  'trailing',
  'trailingTip',
  'reed',
  'lilyPad',
  'lilyFlower',
  'lettuce',
  'bean',
  'wheat',
  'daisy',
  'poppy',
  'jacarandaLeaf',
  'cherryLeaf',
  'barkRough',
  'barkMottled',
  'barkFibre',
  'barkBanded',
] as const;
export type LayerName = (typeof LAYERS)[number];
export const layerId = (name: LayerName): number => LAYERS.indexOf(name);

const SIDE = 512;
const SLOPE_SIDE = 256;
/** Empty texels at the borders of the leaf textures. */
const BORDER = 5;
type Context = OffscreenCanvasRenderingContext2D;

const WOOD = 0.07;

const byte = (value: number): number => Math.max(0, Math.min(255, Math.round(value * 255)));

interface LeafStyle {
  length: number;
  /** Width as a share of the length. */
  width: number;
  shape: 'ovate' | 'lance' | 'palm' | 'ivy' | 'round' | 'petal' | 'ruffled';
  shade: number;
  petal?: boolean;
  veins?: number;
  tone?: number;
}

/** Draws on the shade and the slope canvas at the same time, in units from 0 to 1. */
class Painter {
  readonly rng: Random;
  private height = 1;
  private readonly shade: Context;
  private readonly slope: Context;

  constructor(seed: number) {
    this.rng = new Random(seed);
    const context = (side: number): Context => {
      const canvas = new OffscreenCanvas(side, side);
      const result = canvas.getContext('2d', { willReadFrequently: true })!;
      result.scale(side, side);
      result.lineCap = 'round';
      result.lineJoin = 'round';
      return result;
    };
    this.shade = context(SIDE);
    this.slope = context(SLOPE_SIDE);
  }

  /** For textures of narrow cards. From here on, y goes to `height` and leaves keep their shape. */
  stretch(height: number): void {
    this.height = height;
    this.each((c) => c.scale(1, 1 / height));
  }

  private each(draw: (context: Context, slope: boolean) => void): void {
    draw(this.shade, false);
    draw(this.slope, true);
  }

  twig(points: readonly (readonly [number, number])[], width: number, shade = WOOD): void {
    this.each((c, slope) => {
      c.strokeStyle = slope ? 'rgb(128,140,255)' : `rgb(${byte(shade)},${byte(0.5)},0)`;
      for (let i = 0; i < points.length - 1; i++) {
        c.lineWidth = Math.max(0.0035, width * (1 - (0.75 * i) / points.length));
        c.beginPath();
        c.moveTo(...points[i]!);
        c.lineTo(...points[i + 1]!);
        c.stroke();
      }
    });
  }

  private outline(shape: LeafStyle['shape'], w: number): Path2D {
    const path = new Path2D();
    path.moveTo(0, 0);
    if (shape === 'ovate') {
      path.bezierCurveTo(0.18, -w * 0.72, 0.62, -w * 0.62, 1, 0);
      path.bezierCurveTo(0.62, w * 0.62, 0.18, w * 0.72, 0, 0);
    } else if (shape === 'lance') {
      path.bezierCurveTo(0.25, -w * 0.6, 0.7, -w * 0.5, 1, 0);
      path.bezierCurveTo(0.7, w * 0.5, 0.25, w * 0.6, 0, 0);
    } else if (shape === 'round') {
      path.bezierCurveTo(0.05, -w * 0.75, 0.95, -w * 0.75, 1, 0);
      path.bezierCurveTo(0.95, w * 0.75, 0.05, w * 0.75, 0, 0);
    } else if (shape === 'petal') {
      path.bezierCurveTo(0.3, -w * 0.45, 0.85, -w * 0.85, 1, -w * 0.14);
      path.lineTo(0.93, 0);
      path.lineTo(1, w * 0.14);
      path.bezierCurveTo(0.85, w * 0.85, 0.3, w * 0.45, 0, 0);
    } else {
      // Lobed leaves and ruffled edges follow a radial profile around a point near the base.
      const lobes = shape === 'palm' ? 5 : shape === 'ivy' ? 5 : 11;
      const depth = shape === 'palm' ? 0.42 : shape === 'ivy' ? 0.3 : 0.1;
      const spread = shape === 'ruffled' ? 2.5 : 2.35;
      const steps = 44;
      for (let i = 0; i <= steps; i++) {
        const t = (i / steps) * 2 - 1;
        const angle = t * spread;
        const wave = Math.abs(Math.sin(((t + 1) / 2) * Math.PI * lobes));
        const teeth = shape === 'palm' ? 0.05 * Math.abs(Math.sin(t * 38)) : 0;
        const r =
          (0.62 - 0.2 * t * t) * (1 - depth + depth * wave ** (shape === 'palm' ? 1.3 : 1)) + teeth;
        path.lineTo(0.36 + Math.cos(angle) * r, Math.sin(angle) * r * w * 1.35);
      }
    }
    path.closePath();
    return path;
  }

  leaf(x: number, y: number, angle: number, style: LeafStyle): void {
    const { length, width, shape, petal = false, veins = 4 } = style;
    const { rng } = this;
    const tone = style.tone ?? rng.next();
    const path = this.outline(shape, width);
    const top = new Path2D();
    top.rect(-0.2, -2, 1.6, 2);
    const tiltX = rng.range(-0.3, 0.3);
    const tiltY = rng.range(-0.3, 0.3);
    const fold = petal ? 0.25 : 0.42;
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);
    this.each((c, slope) => {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.scale(length, length);
      if (slope) {
        for (const side of [1, -1]) {
          // The leaf folds along its midrib, so that both halves look in different directions.
          const nx = tiltX - sa * fold * side;
          const ny = tiltY + ca * fold * side;
          c.save();
          if (side < 0) c.clip(top);
          c.fillStyle = `rgb(${byte(0.5 + nx * 0.5)},${byte(0.5 - ny * 0.5)},255)`;
          c.fill(path);
          c.restore();
        }
        c.restore();
        return;
      }
      const color = (value: number): string =>
        `rgb(${byte(Math.max(0.19, value))},${byte(tone)},${petal ? 255 : 0})`;
      const gradient = c.createLinearGradient(0, 0, 1, 0);
      gradient.addColorStop(0, color(style.shade * 0.62));
      gradient.addColorStop(0.45, color(style.shade * 0.95));
      gradient.addColorStop(1, color(style.shade * 1.18));
      c.fillStyle = gradient;
      c.fill(path);
      c.save();
      c.clip(path);
      c.globalAlpha = 0.24;
      c.fillStyle = color(style.shade * 0.45);
      // This fills a shape on a canvas, not an array.
      // oxlint-disable-next-line unicorn/no-array-fill-with-reference-type
      c.fill(top);
      c.globalAlpha = petal ? 0.25 : 0.55;
      c.strokeStyle = color(style.shade * 1.45);
      c.lineWidth = 0.026;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(0.95, 0);
      c.stroke();
      c.lineWidth = 0.013;
      c.beginPath();
      for (let i = 1; i <= veins; i++) {
        const at = 0.1 + (0.7 * i) / (veins + 1);
        c.moveTo(at, 0);
        c.lineTo(at + 0.2, width * 0.55);
        c.moveTo(at, 0);
        c.lineTo(at + 0.2, -width * 0.55);
      }
      c.stroke();
      c.restore();
      c.restore();
    });
  }

  disc(x: number, y: number, radius: number, shade: number, petal: boolean, tone = 0.5): void {
    this.each((c, slope) => {
      if (slope) {
        const gradient = c.createRadialGradient(x, y, 0, x, y, radius);
        gradient.addColorStop(0, 'rgb(128,150,255)');
        gradient.addColorStop(1, 'rgb(128,190,255)');
        c.fillStyle = gradient;
      } else {
        const color = (value: number): string =>
          `rgb(${byte(Math.max(0.19, value))},${byte(tone)},${petal ? 255 : 0})`;
        const gradient = c.createRadialGradient(
          x - radius * 0.3,
          y - radius * 0.35,
          0,
          x,
          y,
          radius,
        );
        gradient.addColorStop(0, color(shade * 1.3));
        gradient.addColorStop(0.6, color(shade));
        gradient.addColorStop(1, color(shade * 0.6));
        c.fillStyle = gradient;
      }
      c.beginPath();
      c.arc(x, y, radius, 0, Math.PI * 2);
      c.fill();
    });
  }

  flower(x: number, y: number, radius: number, petals: number, shade: number, width = 0.8): void {
    const { rng } = this;
    const turn = rng.range(0, 7);
    const tone = rng.next();
    // Flowers rarely face the viewer exactly, so squash them a little.
    for (let i = 0; i < petals; i++) {
      this.leaf(x, y, turn + (i / petals) * Math.PI * 2, {
        length: radius * rng.range(0.88, 1.08),
        width,
        shape: 'petal',
        shade: shade * rng.range(0.86, 1.08),
        petal: true,
        veins: 0,
        tone,
      });
    }
  }

  /** Darkens the lower half, where stems shade each other and meet the ground. */
  shadeBase(amount: number): void {
    const c = this.shade;
    c.save();
    c.globalCompositeOperation = 'source-atop';
    const gradient = c.createLinearGradient(0, this.height, 0, this.height * 0.4);
    gradient.addColorStop(0, `rgba(0,0,0,${amount})`);
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = gradient;
    c.fillRect(0, 0, 1, this.height);
    c.restore();
  }

  read(): { shade: Uint8ClampedArray; slope: Uint8ClampedArray } {
    return {
      shade: this.shade.getImageData(0, 0, SIDE, SIDE).data,
      slope: this.slope.getImageData(0, 0, SLOPE_SIDE, SLOPE_SIDE).data,
    };
  }
}

type Point = [number, number];

/** A bent line from one point in a direction, as the stem of a twig. */
function stem(rng: Random, x: number, y: number, angle: number, length: number, curl = 0.5) {
  const points: Point[] = [[x, y]];
  const turn = rng.range(-curl, curl);
  const steps = 7;
  for (let i = 1; i <= steps; i++) {
    const a = angle + (turn * i) / steps;
    const [px, py] = points[i - 1]!;
    points.push([px + (Math.cos(a) * length) / steps, py + (Math.sin(a) * length) / steps]);
  }
  return points;
}

const UP = -Math.PI / 2;

/** Leaves on both sides of several twigs that fan out from the bottom centre. */
function spray(
  p: Painter,
  options: {
    twigs: number;
    spread: number;
    perTwig: number;
    leaf: Omit<LeafStyle, 'shade'>;
    lean?: number;
    fill?: number;
    reach?: number;
  },
): void {
  const { rng } = p;
  const { twigs, spread, perTwig, leaf, lean = 0.9, fill = 14, reach = 0.72 } = options;
  // A darker layer behind gives depth and closes most holes.
  for (let i = 0; i < fill; i++) {
    const a = rng.range(0, Math.PI * 2);
    const r = Math.sqrt(rng.next()) * 0.3;
    p.leaf(0.5 + Math.cos(a) * r, 0.52 + Math.sin(a) * r, rng.range(0, 7), {
      ...leaf,
      length: leaf.length * rng.range(0.75, 1),
      shade: rng.range(0.3, 0.44),
    });
  }
  const order = Array.from({ length: twigs }, (_, i) => i).toSorted(() => rng.next() - 0.5);
  for (const i of order) {
    const t = twigs === 1 ? 0 : (i / (twigs - 1)) * 2 - 1;
    // Twigs at the sides are shorter, otherwise the border would cut their leaves off.
    const long = reach * (1 - 0.42 * t * t) * rng.range(0.82, 1.1);
    const line = stem(rng, 0.5, 0.97, UP + t * spread, long);
    p.twig(line, 0.012);
    for (let k = 0; k < perTwig; k++) {
      const at = 0.18 + (0.82 * (k + 1)) / perTwig;
      const f = Math.min(line.length - 1.001, at * (line.length - 1));
      const j = Math.floor(f);
      const a = line[j]!;
      const b = line[j + 1]!;
      const x = a[0] + (b[0] - a[0]) * (f - j);
      const y = a[1] + (b[1] - a[1]) * (f - j);
      const along = Math.atan2(b[1] - a[1], b[0] - a[0]);
      const side = k % 2 ? 1 : -1;
      const last = k === perTwig - 1;
      p.leaf(x, y, along + (last ? 0 : side * lean * rng.range(0.7, 1.25)), {
        ...leaf,
        length: leaf.length * rng.range(0.72, 1.1) * (last ? 1.05 : 1),
        shade: rng.range(0.5, 0.82),
      });
    }
  }
}

const PAINT: Partial<Record<LayerName, (p: Painter) => void>> = {
  plane(p) {
    spray(p, {
      twigs: 11,
      spread: 1.3,
      perTwig: 15,
      leaf: { length: 0.082, width: 0.74, shape: 'palm', veins: 3 },
      lean: 1.05,
      fill: 20,
    });
  },
  olive(p) {
    spray(p, {
      twigs: 9,
      spread: 1.15,
      perTwig: 13,
      leaf: { length: 0.15, width: 0.25, shape: 'lance', veins: 0 },
      lean: 0.72,
      fill: 8,
    });
  },
  cypress(p) {
    const { rng } = p;
    for (let layer = 0; layer < 3; layer++) {
      for (let i = 0; i < 26; i++) {
        const x = rng.range(0.2, 0.8);
        const line = stem(rng, x, rng.range(0.55, 0.98), UP + (x - 0.5) * 0.9, 0.42, 0.35);
        for (let k = 1; k < line.length; k++) {
          for (const side of [-1, 1]) {
            p.leaf(line[k]![0], line[k]![1], UP + side * rng.range(0.25, 0.75), {
              length: 0.075 * (1.25 - k / 9),
              width: 0.36,
              shape: 'lance',
              shade: 0.3 + layer * 0.17 + rng.range(-0.05, 0.12),
              veins: 0,
            });
          }
        }
      }
    }
  },
  blossom(p) {
    const { rng } = p;
    for (let i = 0; i < 5; i++) {
      p.twig(stem(rng, 0.5, 0.95, UP + (i - 2) * 0.42, 0.75), 0.016);
    }
    for (let i = 0; i < 9; i++) {
      p.leaf(rng.range(0.25, 0.75), rng.range(0.25, 0.8), rng.range(0, 7), {
        length: 0.15,
        width: 0.5,
        shape: 'ovate',
        shade: rng.range(0.45, 0.7),
      });
    }
    for (let i = 0; i < 74; i++) {
      const a = rng.range(0, Math.PI * 2);
      const r = Math.sqrt(rng.next()) * 0.4;
      const front = i / 74;
      p.flower(0.5 + Math.cos(a) * r, 0.47 + Math.sin(a) * r, 0.062, 5, 0.42 + front * 0.42, 0.95);
      const { rng: random } = p;
      if (front > 0.4) {
        p.disc(0.5 + Math.cos(a) * r, 0.47 + Math.sin(a) * r, 0.009, 0.32, true, random.next());
      }
    }
  },
  jacaranda(p) {
    const { rng } = p;
    for (let i = 0; i < 5; i++) {
      const line = stem(rng, 0.5, 0.98, UP + (i - 2) * 0.36, 0.8, 0.3);
      p.twig(line, 0.012);
      for (let k = 0; k < 24; k++) {
        const f = rng.range(0.15, 0.999) * (line.length - 1);
        const [x, y] = line[Math.floor(f)]!;
        const reach = 0.11 * (1.25 - f / line.length);
        const a = rng.range(0, Math.PI * 2);
        const bx = x + Math.cos(a) * reach * 0.6;
        const by = y + Math.sin(a) * reach * 0.6;
        const shade = 0.4 + (k / 24) * 0.42;
        // Bell shaped flowers: a tube and an open mouth.
        p.leaf(x, y, a, {
          length: reach * 1.1,
          width: 0.42,
          shape: 'lance',
          shade: shade * 0.75,
          petal: true,
          veins: 0,
        });
        p.flower(bx, by, 0.036, 5, shade, 0.95);
      }
    }
  },
  jacarandaLeaf(p) {
    const { rng } = p;
    for (let i = 0; i < 9; i++) {
      const line = stem(rng, 0.5, 0.97, UP + (i - 4) * 0.3, 0.8, 0.5);
      p.twig(line, 0.007, 0.13);
      for (let k = 1; k < 26; k++) {
        const f = Math.min(line.length - 1.01, (k / 26) * (line.length - 1));
        const j = Math.floor(f);
        const a = line[j]!;
        const b = line[j + 1]!;
        const x = a[0] + (b[0] - a[0]) * (f - j);
        const y = a[1] + (b[1] - a[1]) * (f - j);
        const along = Math.atan2(b[1] - a[1], b[0] - a[0]);
        for (const side of [-1, 1]) {
          p.leaf(x, y, along + side * 0.95, {
            length: 0.085 * Math.sin((k / 26) * Math.PI) ** 0.5 + 0.015,
            width: 0.3,
            shape: 'lance',
            shade: rng.range(0.42, 0.82),
            veins: 0,
          });
        }
      }
    }
  },
  cherryLeaf(p) {
    spray(p, {
      twigs: 5,
      spread: 1,
      perTwig: 8,
      leaf: { length: 0.17, width: 0.5, shape: 'ovate', veins: 5 },
      fill: 8,
    });
  },
  willow: (p) => willowStrands(p, false),
  willowTip: (p) => willowStrands(p, true),
  pine(p) {
    const { rng } = p;
    for (let i = 0; i < 5; i++) p.twig(stem(rng, 0.5, 0.97, UP + (i - 2) * 0.42, 0.62), 0.014);
    // Open tufts of long needles. Sky between them keeps the crown from looking like round leaves.
    for (let layer = 0; layer < 2; layer++) {
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + rng.range(-0.3, 0.3);
        const r = (i % 3 === 0 ? 0.1 : 0.27) * rng.range(0.85, 1.1);
        const x = 0.5 + Math.cos(a) * r;
        const y = 0.52 + Math.sin(a) * r;
        const outwards = Math.atan2(y - 0.75, x - 0.5);
        for (let k = 0; k < 17; k++) {
          const turn = outwards + ((k + rng.range(-0.3, 0.3)) / 16 - 0.5) * 2.7;
          p.leaf(x, y, turn, {
            length: rng.range(0.15, 0.23),
            width: 0.062,
            shape: 'lance',
            shade: 0.36 + layer * 0.26 + rng.range(-0.08, 0.16),
            veins: 0,
          });
        }
      }
    }
  },
  citrus(p) {
    spray(p, {
      twigs: 8,
      spread: 1.15,
      perTwig: 12,
      leaf: { length: 0.125, width: 0.46, shape: 'ovate', veins: 3 },
      fill: 16,
    });
    p.disc(0.34, 0.42, 0.075, 0.68, true, 0.3);
    p.disc(0.66, 0.58, 0.07, 0.62, true, 0.7);
    p.leaf(0.3, 0.33, 0.6, { length: 0.15, width: 0.46, shape: 'ovate', shade: 0.72 });
  },
  laurel(p) {
    spray(p, {
      twigs: 9,
      spread: 1.2,
      perTwig: 13,
      leaf: { length: 0.112, width: 0.44, shape: 'ovate', veins: 3 },
      fill: 16,
    });
  },
  hydrangea(p) {
    const { rng } = p;
    for (let i = 0; i < 7; i++) {
      p.leaf(0.5, 0.52, (i / 7) * Math.PI * 2 + 0.2, {
        length: 0.46,
        width: 0.55,
        shape: 'ovate',
        shade: rng.range(0.42, 0.65),
        veins: 7,
      });
    }
    for (let i = 0; i < 95; i++) {
      const a = i * 2.39996;
      const r = Math.sqrt(1 - i / 95) * 0.3;
      p.flower(
        0.5 + Math.cos(a) * r,
        0.48 + Math.sin(a) * r,
        0.052,
        4,
        0.42 + (i / 95) * 0.45,
        1.05,
      );
    }
  },
  oleander(p) {
    const { rng } = p;
    spray(p, {
      twigs: 6,
      spread: 0.95,
      perTwig: 10,
      leaf: { length: 0.24, width: 0.19, shape: 'lance', veins: 0 },
      lean: 0.6,
      fill: 14,
    });
    // Three loose bunches, so that leaves show between the flowers.
    for (const [x, y] of [
      [0.33, 0.36],
      [0.66, 0.3],
      [0.52, 0.56],
    ] as const) {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + rng.range(-0.3, 0.3);
        const r = i === 0 ? 0 : 0.085;
        p.flower(
          x + Math.cos(a) * r,
          y + Math.sin(a) * r,
          rng.range(0.055, 0.07),
          5,
          rng.range(0.4, 0.95),
          0.9,
        );
      }
    }
  },
  lavender(p) {
    const { rng } = p;
    // The card is slim: a few stalks that can be told apart, each with rings of small flowers.
    p.stretch(2.5);
    for (let i = 0; i < 15; i++) {
      const x = rng.range(0.2, 0.8);
      p.leaf(x, 2.48, UP + (x - 0.5) * 1.1 + rng.range(-0.25, 0.25), {
        length: rng.range(0.55, 1.15),
        width: 0.075,
        shape: 'lance',
        shade: rng.range(0.32, 0.72),
        veins: 0,
      });
    }
    p.shadeBase(0.25);
    for (let i = 0; i < 6; i++) {
      const t = (i + 0.5) / 6;
      const line = stem(
        rng,
        0.3 + t * 0.4,
        2.48,
        UP + (t - 0.5) * 0.42,
        rng.range(1.85, 2.38),
        0.1,
      );
      p.twig(line, 0.018, 0.34);
      const tone = rng.next();
      const rings = 9;
      for (let k = 0; k < rings; k++) {
        // The lowest ring stands apart from the others.
        const at = k === 0 ? 0.62 : 0.69 + 0.31 * ((k - 1) / (rings - 2));
        const f = at * (line.length - 1.01);
        const j = Math.floor(f);
        const x = line[j]![0] + (line[j + 1]![0] - line[j]![0]) * (f - j);
        const y = line[j]![1] + (line[j + 1]![1] - line[j]![1]) * (f - j);
        const size = 1.15 - 0.55 * (k / rings);
        for (let n = 0; n < 7; n++) {
          const side = (n / 6) * 2 - 1;
          const front = 1 - Math.abs(side);
          p.leaf(x + side * 0.012, y + front * 0.012, UP + side * 1.25, {
            length: rng.range(0.05, 0.068) * size,
            width: 0.58,
            shape: 'ovate',
            shade: 0.4 + front * 0.2 + (n % 2) * 0.22 + rng.range(-0.06, 0.08),
            petal: true,
            veins: 1,
            tone: tone * 0.6 + rng.next() * 0.4,
          });
        }
      }
    }
  },
  fern(p) {
    const { rng } = p;
    const line: Point[] = [
      [0.5, 1],
      [0.505, 0.75],
      [0.495, 0.5],
      [0.505, 0.25],
      [0.5, 0.02],
    ];
    p.twig(line, 0.016, 0.28);
    // Few, clear pinnae with gaps. Finer ones melt into a flat blade from a few steps away.
    for (let k = 0; k < 19; k++) {
      const t = k / 19;
      const y = 0.95 - t * 0.92;
      const reach =
        0.46 * Math.sin(Math.min(1, t * 2.2 + 0.2) * (Math.PI / 2)) * (1 - t) ** 0.6 + 0.02;
      for (const side of [-1, 1]) {
        const angle = UP + side * (1.2 - t * 0.5);
        p.leaf(0.5, y, angle, {
          length: reach,
          width: Math.min(0.34, 0.04 / reach),
          shape: 'lance',
          shade: rng.range(0.42, 0.86),
          veins: 6,
          tone: rng.range(0.35, 0.65),
        });
      }
    }
  },
  broom(p) {
    const { rng } = p;
    for (let i = 0; i < 26; i++) {
      const t = (i + 0.5) / 26;
      const line = stem(
        rng,
        0.5 + (t - 0.5) * 0.25,
        0.99,
        UP + (t - 0.5) * 1.5,
        rng.range(0.65, 0.95),
        0.35,
      );
      p.twig(line, 0.009, 0.36);
      for (let k = 0; k < 10; k++) {
        const [x, y] = line[2 + Math.floor(rng.range(0, line.length - 2.01))]!;
        const px = x + rng.range(-0.035, 0.035);
        const py = y + rng.range(-0.05, 0.05);
        if (rng.chance(0.62)) p.flower(px, py, rng.range(0.022, 0.034), 4, rng.range(0.5, 0.9), 1);
        else
          p.leaf(px, py, rng.range(0, 7), {
            length: 0.05,
            width: 0.35,
            shape: 'lance',
            shade: rng.range(0.45, 0.8),
            veins: 0,
          });
      }
    }
  },
  ivy(p) {
    const { rng } = p;
    // Shoots of different length with leaves that hang over each other like roof tiles.
    const reach = [0.55, 0.92, 0.7, 0.98, 0.6];
    const shoots = reach.map((long, i) =>
      stem(rng, 0.5 + (i - 2) * 0.05, 0.96, UP + (i - 2) * 0.42, long * 0.76, 0.6),
    );
    for (const line of shoots) p.twig(line, 0.012);
    for (let i = 0; i < 46; i++) {
      const line = shoots[i % shoots.length]!;
      const [x, y] = line[1 + Math.floor((1 - (i / 46) ** 1.2) * (line.length - 1.01))]!;
      const px = Math.min(0.82, Math.max(0.18, x + rng.range(-0.085, 0.085)));
      const py = Math.min(0.78, Math.max(0.06, y + rng.range(-0.06, 0.05)));
      p.leaf(px, py, Math.PI / 2 + rng.range(-0.8, 0.8) + (px - 0.5) * -0.9, {
        length: rng.range(0.13, 0.21),
        width: 0.74,
        shape: 'ivy',
        shade: 0.32 + (i / 46) * 0.45 + rng.range(-0.05, 0.07),
        veins: 3,
      });
    }
  },
  bougainvillea(p) {
    const { rng } = p;
    for (let i = 0; i < 4; i++) p.twig(stem(rng, 0.5, 0.95, UP + (i - 1.5) * 0.6, 0.8, 0.9), 0.012);
    for (let i = 0; i < 62; i++) {
      const a = rng.range(0, Math.PI * 2);
      const r = Math.sqrt(rng.next()) * 0.39;
      const x = 0.5 + Math.cos(a) * r;
      const y = 0.48 + Math.sin(a) * r;
      const shade = 0.38 + (i / 62) * 0.45;
      if (rng.chance(0.3)) {
        p.leaf(x, y, rng.range(0, 7), { length: 0.13, width: 0.55, shape: 'ovate', shade });
        continue;
      }
      const turn = rng.range(0, 7);
      const tone = rng.next();
      for (let k = 0; k < 3; k++) {
        p.leaf(x, y, turn + (k * Math.PI * 2) / 3, {
          length: 0.085,
          width: 0.78,
          shape: 'ovate',
          shade: shade * rng.range(0.88, 1.1),
          petal: true,
          veins: 3,
          tone,
        });
      }
      p.disc(x, y, 0.008, 0.9, true, 0.95);
    }
  },
  trailing: (p) => trailingStrands(p, false),
  trailingTip: (p) => trailingStrands(p, true),
  reed(p) {
    const { rng } = p;
    for (let i = 0; i < 26; i++) {
      const x = rng.range(0.22, 0.78);
      p.leaf(x, 1, UP + (x - 0.5) * 0.9 + rng.range(-0.12, 0.12), {
        length: rng.range(0.55, 0.92),
        width: 0.045,
        shape: 'lance',
        shade: rng.range(0.36, 0.85),
        veins: 0,
      });
    }
    for (let i = 0; i < 5; i++) {
      const x = 0.28 + i * 0.11;
      const line = stem(rng, x, 1, UP + (x - 0.5) * 0.35, rng.range(0.86, 0.97), 0.08);
      p.twig(line, 0.008, 0.4);
      const [tx, ty] = line.at(-2)!;
      for (let k = 0; k < 26; k++) {
        p.leaf(tx + rng.range(-0.012, 0.012), ty + 0.07 - k * 0.0062, UP + rng.range(-0.6, 0.6), {
          length: 0.05,
          width: 0.25,
          shape: 'lance',
          shade: rng.range(0.45, 0.85),
          petal: true,
          veins: 0,
        });
      }
    }
  },
  lilyPad(p) {
    const { rng } = p;
    const draw = (x: number, y: number, r: number, shade: number, turn: number): void => {
      const tone = rng.next();
      // Narrow wedges make the radial veins and leave the typical notch.
      for (let i = 0; i < 26; i++) {
        p.leaf(x, y, turn + 0.16 + (i / 26) * (Math.PI * 2 - 0.42), {
          length: r * rng.range(0.97, 1.02),
          width: 0.34,
          shape: 'petal',
          shade: shade * rng.range(0.92, 1.08),
          veins: 0,
          tone,
        });
      }
    };
    draw(0.5, 0.5, 0.48, 0.62, 0.5);
  },
  lilyFlower(p) {
    const { rng } = p;
    for (let ring = 0; ring < 3; ring++) {
      const count = 9 - ring;
      for (let i = 0; i < count; i++) {
        const angle = UP + ((i + 0.5) / count - 0.5) * (2.9 - ring * 0.7);
        p.leaf(0.5, 0.9, angle, {
          length: 0.56 + ring * 0.09,
          width: 0.34,
          shape: 'ovate',
          shade: 0.52 + ring * 0.14 + rng.range(-0.04, 0.04),
          petal: true,
          veins: 2,
        });
      }
    }
  },
  lettuce(p) {
    const { rng } = p;
    p.leaf(0.5, 0.99, UP, { length: 0.97, width: 0.62, shape: 'ruffled', shade: 0.6, veins: 8 });
    for (let i = 0; i < 12; i++) {
      const y = 0.8 - i * 0.05;
      p.leaf(0.5, y, UP + (i % 2 ? 1 : -1) * rng.range(0.5, 0.8), {
        length: 0.33,
        width: 0.35,
        shape: 'ovate',
        shade: rng.range(0.62, 0.78),
        veins: 2,
        tone: 0.5,
      });
    }
  },
  bean(p) {
    const { rng } = p;
    spray(p, {
      twigs: 5,
      spread: 1,
      perTwig: 6,
      leaf: { length: 0.24, width: 0.62, shape: 'ovate', veins: 5 },
      fill: 9,
    });
    for (const [x, y] of [
      [0.36, 0.55],
      [0.43, 0.61],
      [0.63, 0.4],
      [0.68, 0.47],
      [0.6, 0.72],
    ] as const) {
      p.disc(x, y, 0.046, rng.range(0.5, 0.75), true, rng.next());
    }
  },
  wheat(p) {
    const { rng } = p;
    for (let i = 0; i < 34; i++) {
      const x = 0.06 + (0.88 * (i + rng.next())) / 34;
      const line = stem(rng, x, 1, UP + rng.range(-0.1, 0.1), rng.range(0.66, 0.84), 0.22);
      p.twig(line, 0.006, 0.42);
      if (rng.chance(0.6)) {
        p.leaf(x, 0.95, UP + rng.range(-0.4, 0.4), {
          length: rng.range(0.35, 0.6),
          width: 0.05,
          shape: 'lance',
          shade: rng.range(0.4, 0.7),
          veins: 0,
        });
      }
      const [tx, ty] = line.at(-1)!;
      for (let k = 0; k < 9; k++) {
        for (const side of [-1, 1]) {
          p.leaf(tx, ty + 0.05 - k * 0.013, UP + side * 0.42, {
            length: 0.036,
            width: 0.42,
            shape: 'ovate',
            shade: rng.range(0.5, 0.95),
            petal: true,
            veins: 0,
          });
        }
      }
    }
  },
  daisy(p) {
    meadow(p, (x, y, r, shade) => {
      p.flower(x, y, r * 1.12, 9, shade, 0.3);
      p.disc(x, y, r * 0.32, 0.6, true, 1);
    });
  },
  poppy(p) {
    meadow(p, (x, y, r, shade) => {
      p.flower(x, y, r * 0.95, 5, shade, 0.8);
      p.disc(x, y, r * 0.27, 0.2, true, 0);
    });
  },
};

/**
 * Strands run from edge to edge, so that cards can be chained. The cards are narrow, so the leaves
 * are drawn too wide here. In the last card every strand ends in a point at its own height.
 */
function willowStrands(p: Painter, tip: boolean): void {
  const { rng } = p;
  const strands = 4;
  for (let i = 0; i < strands; i++) {
    const x = 0.14 + (0.72 * (i + 0.5)) / strands;
    const end = tip ? [0.62, 0.97, 0.4, 0.8][i]! : 1;
    p.twig(
      [
        [x, 0],
        [x + 0.02, 0.33 * end],
        [x - 0.016, 0.66 * end],
        [x, end],
      ],
      0.016,
      0.12,
    );
    const count = Math.round(19 * end);
    for (let k = 0; k < count; k++) {
      const t = k / count;
      const y = ((k + rng.next() * 0.6) / count) * end;
      const side = k % 2 ? 1 : -1;
      const young = tip ? 1 - 0.75 * t ** 1.5 : 1;
      p.leaf(x, y - 0.02, Math.PI / 2 - side * rng.range(0.55, 0.95) * young, {
        length: rng.range(0.13, 0.2) * (0.35 + 0.65 * young),
        width: 0.26,
        shape: 'lance',
        shade: rng.range(0.36, 0.9),
        veins: 0,
      });
    }
  }
}

/** Height of a piece of a strand, in widths of its card. */
const STRAND = 2.7;

function trailingStrands(p: Painter, tip: boolean): void {
  const { rng } = p;
  p.stretch(STRAND);
  const strands = 5;
  for (let i = 0; i < strands; i++) {
    const x = 0.16 + (0.68 * (i + 0.5)) / strands;
    const sway = rng.range(-0.05, 0.05);
    const end = STRAND * (tip ? [0.55, 0.97, 0.72, 0.86, 0.38][i]! : 1);
    // It ends where it starts, so that the pieces of a strand join.
    const at = (y: number): number => x + sway * Math.sin((y / STRAND) * Math.PI * 2);
    p.twig(
      Array.from({ length: 9 }, (_, k): Point => [at((end * k) / 8), (end * k) / 8]),
      0.014,
      0.3,
    );
    const count = Math.round(end / 0.088);
    for (let k = 0; k < count; k++) {
      const y = ((k + rng.next() * 0.7) / count) * end;
      const young = tip ? 1 - 0.55 * (y / end) ** 2.5 : 1;
      const side = k % 2 ? 1 : -1;
      if (rng.chance(0.025)) {
        p.flower(at(y) + side * 0.05, y, 0.05, 5, rng.range(0.6, 0.9), 0.95);
        continue;
      }
      p.leaf(at(y), y, Math.PI / 2 - side * rng.range(0.35, 1.15), {
        length: rng.range(0.15, 0.24) * young,
        width: rng.range(0.6, 0.8),
        shape: 'ovate',
        shade: rng.range(0.36, 0.88),
        veins: 2,
      });
    }
  }
}

function meadow(p: Painter, bloom: (x: number, y: number, r: number, shade: number) => void): void {
  const { rng } = p;
  for (let i = 0; i < 52; i++) {
    const x = rng.range(0.08, 0.92);
    p.leaf(x, 1, UP + rng.range(-0.4, 0.4) + (x - 0.5) * 0.5, {
      length: rng.range(0.35, 0.78),
      width: 0.035,
      shape: 'lance',
      shade: rng.range(0.38, 0.85),
      veins: 0,
    });
  }
  p.shadeBase(0.45);
  for (let i = 0; i < 12; i++) {
    const x = 0.12 + (0.76 * (i + rng.next())) / 12;
    const line = stem(rng, x, 1, UP + (x - 0.5) * 0.4, rng.range(0.5, 0.86), 0.25);
    p.twig(line, 0.007, 0.4);
    const [tx, ty] = line.at(-1)!;
    bloom(Math.min(0.93, Math.max(0.07, tx)), ty, rng.range(0.045, 0.068), rng.range(0.6, 0.85));
  }
}

/** Bark is computed from noise that repeats, with the slope taken from the same height. */
function paintBark(name: LayerName, shade: Uint8Array, slope: Uint8Array, seed: number): void {
  const side = SLOPE_SIDE;
  const height = new Float32Array(side * side);
  const mottle = new Float32Array(side * side);
  // Blend two shifted copies, so that both edges meet.
  const wrap = (sample: (u: number, v: number) => number, u: number, v: number): number => {
    const a = sample(u, v) * (1 - u) + sample(u - 1, v) * u;
    const b = sample(u, v - 1) * (1 - u) + sample(u - 1, v - 1) * u;
    return a * (1 - v) + b * v;
  };
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const u = x / side;
      const v = y / side;
      const i = y * side + x;
      let h: number;
      let m = wrap((a, b) => fbm2(a * 4, b * 4, seed + 5, 3), u, v) + 0.5;
      if (name === 'barkMottled') {
        // Plane trees drop their bark in plates and show pale young bark below.
        const plates = wrap((a, b) => fbm2(a * 5, b * 3.4, seed, 3), u, v);
        const second = wrap((a, b) => fbm2(a * 7 + 3, b * 5, seed + 9, 3), u, v);
        const level = (plates > 0.06 ? 0.5 : 0) + (second > 0.1 ? 0.5 : 0);
        m = level;
        h = 0.5 + level * 0.3 + wrap((a, b) => fbm2(a * 24, b * 18, seed + 3, 2), u, v) * 0.25;
      } else if (name === 'barkBanded') {
        const bands = wrap((a, b) => fbm2(a * 3, b * 26, seed, 2), u, v);
        h = 0.6 + Math.min(0, bands + 0.06) * 1.9;
      } else {
        const stretch = name === 'barkFibre' ? 2 : 4.5;
        const ridges = wrap((a, b) => Math.abs(fbm2(a * 12, b * stretch, seed, 3)), u, v);
        h =
          Math.min(1, ridges * 3.2) * 0.8 +
          wrap((a, b) => fbm2(a * 30, b * 16, seed + 3, 2), u, v) * 0.3;
      }
      height[i] = h;
      mottle[i] = m;
    }
  }
  const at = (x: number, y: number): number =>
    height[((y + side) % side) * side + ((x + side) % side)]!;
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const i = (y * side + x) * 4;
      slope[i] = byte(0.5 + (at(x - 1, y) - at(x + 1, y)) * 1.6);
      slope[i + 1] = byte(0.5 + (at(x, y + 1) - at(x, y - 1)) * 1.6);
      slope[i + 2] = 255;
      slope[i + 3] = 255;
    }
  }
  const half = SIDE / side;
  for (let y = 0; y < SIDE; y++) {
    for (let x = 0; x < SIDE; x++) {
      const i = Math.floor(y / half) * side + Math.floor(x / half);
      const o = (y * SIDE + x) * 4;
      shade[o] = byte(0.02 + 0.12 * Math.min(1, Math.max(0, height[i]!)));
      shade[o + 1] = byte(Math.min(1, Math.max(0, mottle[i]!)));
      shade[o + 2] = 0;
      shade[o + 3] = 255;
    }
  }
}

export interface LeafTextures {
  shade: DataArrayTexture;
  slope: DataArrayTexture;
}

/** Hands the main thread back between the layers, so that the loading screen keeps moving. */
const breathe = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

export async function paintTextures(): Promise<LeafTextures> {
  const shade = new Uint8Array(SIDE * SIDE * 4 * LAYERS.length);
  const slope = new Uint8Array(SLOPE_SIDE * SLOPE_SIDE * 4 * LAYERS.length);
  for (const [index, name] of LAYERS.entries()) {
    const shadeLayer = shade.subarray(index * SIDE * SIDE * 4, (index + 1) * SIDE * SIDE * 4);
    const slopeLayer = slope.subarray(
      index * SLOPE_SIDE * SLOPE_SIDE * 4,
      (index + 1) * SLOPE_SIDE * SLOPE_SIDE * 4,
    );
    const paint = PAINT[name];
    if (!paint) {
      paintBark(name, shadeLayer, slopeLayer, 77 + index);
      continue;
    }
    const painter = new Painter(500 + index);
    paint(painter);
    const image = painter.read();
    // Textures repeat, so whatever touches a border would show again on the other side.
    const open = name.startsWith('willow') || name.startsWith('trailing') || name === 'fern';
    for (let i = 0; i < image.shade.length; i += 4) {
      const x = (i / 4) % SIDE;
      const edge = x < BORDER || x >= SIDE - BORDER || (!open && i < BORDER * SIDE * 4);
      const a = edge ? 0 : image.shade[i + 3]!;
      shadeLayer[i] = (image.shade[i]! * a) / 255;
      shadeLayer[i + 1] = (image.shade[i + 1]! * a) / 255;
      shadeLayer[i + 2] = (image.shade[i + 2]! * a) / 255;
      shadeLayer[i + 3] = a;
    }
    for (let i = 0; i < image.slope.length; i += 4) {
      const covered = image.slope[i + 3]! > 0;
      slopeLayer[i] = covered ? image.slope[i]! : 128;
      slopeLayer[i + 1] = covered ? image.slope[i + 1]! : 128;
      slopeLayer[i + 2] = 255;
      slopeLayer[i + 3] = 255;
    }
    if (index % 6 === 5) await breathe();
  }
  const pack = (data: Uint8Array<ArrayBuffer>, side: number): DataArrayTexture => {
    const texture = new DataArrayTexture(data, side, side, LAYERS.length);
    texture.format = RGBAFormat;
    texture.type = UnsignedByteType;
    texture.wrapS = texture.wrapT = RepeatWrapping;
    texture.magFilter = LinearFilter;
    texture.minFilter = LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = 4;
    texture.needsUpdate = true;
    return texture;
  };
  return { shade: pack(shade, SIDE), slope: pack(slope, SLOPE_SIDE) };
}
