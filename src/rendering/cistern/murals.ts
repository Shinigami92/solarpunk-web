import { CanvasTexture, SRGBColorSpace } from 'three/webgpu';
import { fbm2, Random } from '../../world/random.ts';

/**
 * Drawings for the mosaics. The shader lays them out in small stones, so they only need clear shapes
 * and strong colours. Gold is always the same tone, which lets the shader find it.
 */

const GOLD = '#ffc24a';
const NIGHT = '#0b2350';
const TAU = Math.PI * 2;

type Pen = CanvasRenderingContext2D;

export const PANEL = { width: 512, height: 562 } as const;
export const PANELS = 5;

const canvas = (width: number, height: number): readonly [HTMLCanvasElement, Pen] => {
  const element = document.createElement('canvas');
  element.width = width;
  element.height = height;
  return [element, element.getContext('2d')!];
};

function disc(pen: Pen, x: number, y: number, r: number, color: string): void {
  pen.fillStyle = color;
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
  pen.fill();
}

function shape(pen: Pen, color: string, points: readonly (readonly [number, number])[]): void {
  pen.fillStyle = color;
  pen.beginPath();
  points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
  pen.closePath();
  pen.fill();
}

function stroke(
  pen: Pen,
  color: string,
  width: number,
  points: readonly (readonly [number, number])[],
): void {
  pen.strokeStyle = color;
  pen.lineWidth = width;
  pen.lineCap = pen.lineJoin = 'round';
  pen.beginPath();
  points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
  pen.stroke();
}

/** Somebody in a long coat, seen from the side. `arm` is the angle of the raised arm. */
function person(pen: Pen, x: number, y: number, size: number, coat: string, arm: number, way = 1) {
  const s = size;
  shape(pen, coat, [
    [x - 0.2 * s, y],
    [x - 0.1 * s, y - 0.62 * s],
    [x + 0.1 * s, y - 0.62 * s],
    [x + 0.22 * s, y],
  ]);
  stroke(pen, coat, 0.1 * s, [
    [x, y - 0.55 * s],
    [x + way * Math.cos(arm) * 0.42 * s, y - 0.55 * s - Math.sin(arm) * 0.42 * s],
  ]);
  disc(pen, x, y - 0.76 * s, 0.12 * s, '#c98a5e');
  pen.fillStyle = '#3a2430';
  pen.beginPath();
  pen.arc(x, y - 0.79 * s, 0.125 * s, Math.PI, TAU);
  pen.fill();
}

function leaf(pen: Pen, x: number, y: number, long: number, turn: number, color: string): void {
  pen.save();
  pen.translate(x, y);
  pen.rotate(turn);
  pen.fillStyle = color;
  pen.beginPath();
  pen.moveTo(0, 0);
  pen.quadraticCurveTo(long * 0.5, -long * 0.32, long, 0);
  pen.quadraticCurveTo(long * 0.5, long * 0.32, 0, 0);
  pen.fill();
  pen.restore();
}

function tree(pen: Pen, x: number, y: number, size: number, rng: Random): void {
  stroke(pen, '#6d3f2a', size * 0.09, [
    [x, y],
    [x + size * 0.03, y - size * 0.5],
  ]);
  for (let i = 0; i < 9; i++) {
    const a = rng.range(0, TAU);
    const r = rng.range(0, 0.24) * size;
    disc(
      pen,
      x + Math.cos(a) * r,
      y - size * 0.68 + Math.sin(a) * r * 0.8,
      size * rng.range(0.13, 0.2),
      rng.pick(['#1f7d4a', '#2fa35c', '#58c06b', '#14613f']),
    );
  }
  for (let i = 0; i < 5; i++)
    disc(
      pen,
      x + rng.range(-0.26, 0.26) * size,
      y - size * rng.range(0.5, 0.86),
      size * 0.03,
      GOLD,
    );
}

function waves(pen: Pen, from: number, to: number, width: number): void {
  const tones = ['#0e5b78', '#17809a', '#2fb0b8', '#0b4768', '#7fdcd2'];
  for (let k = 0; from + k * 13 < to; k++) {
    const y = from + k * 13;
    const line: [number, number][] = [];
    for (let x = -10; x <= width + 10; x += 8)
      line.push([x, y + Math.sin(x * 0.045 + k * 1.3) * 5 + Math.sin(x * 0.11 + k) * 2]);
    stroke(pen, tones[(k * 3) % tones.length]!, 11, line);
  }
}

function sky(pen: Pen, width: number, height: number, low: string, high: string): void {
  const steps = 12;
  const fade = pen.createLinearGradient(0, 0, 0, height);
  fade.addColorStop(0, high);
  fade.addColorStop(1, low);
  pen.fillStyle = fade;
  pen.fillRect(0, 0, width, height);
  // Bands, as if somebody had laid one row of stones after the other
  for (let k = 0; k < steps; k++) {
    pen.fillStyle = k % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(0,10,40,0.08)';
    pen.fillRect(0, (k * height) / steps, width, height / steps);
  }
}

function sun(pen: Pen, x: number, y: number, r: number, rays: number, long: number): void {
  for (let k = 0; k < rays; k++) {
    const a = (k / rays) * TAU;
    const far = r + long * (k % 2 ? 0.6 : 1);
    stroke(pen, k % 2 ? '#ff8f5a' : GOLD, 7, [
      [x + Math.cos(a) * (r + 8), y + Math.sin(a) * (r + 8)],
      [x + Math.cos(a) * far, y + Math.sin(a) * far],
    ]);
  }
  disc(pen, x, y, r, GOLD);
  disc(pen, x, y, r * 0.66, '#ff9d4d');
  disc(pen, x, y, r * 0.36, GOLD);
}

type Scene = (pen: Pen, w: number, h: number, rng: Random) => void;

/** How the city was built, in five pictures from left to right. */
const SCENES: readonly Scene[] = [
  // People come over the water with one golden seed.
  (pen, w, h, rng) => {
    sky(pen, w, h, '#f0b48a', '#23406f');
    sun(pen, w * 0.5, h * 0.3, 46, 28, 74);
    shape(pen, '#1c4a55', [
      [0, h * 0.62],
      [w * 0.2, h * 0.5],
      [w * 0.42, h * 0.6],
      [w * 0.68, h * 0.48],
      [w, h * 0.6],
      [w, h * 0.72],
      [0, h * 0.72],
    ]);
    waves(pen, h * 0.68, h, w);
    pen.fillStyle = '#8a4a2c';
    pen.beginPath();
    pen.moveTo(w * 0.2, h * 0.7);
    pen.quadraticCurveTo(w * 0.5, h * 0.96, w * 0.82, h * 0.68);
    pen.lineTo(w * 0.76, h * 0.8);
    pen.quadraticCurveTo(w * 0.5, h * 0.93, w * 0.28, h * 0.81);
    pen.fill();
    person(pen, w * 0.36, h * 0.8, 108, '#c8483f', 0.2);
    person(pen, w * 0.5, h * 0.82, 120, '#e8e0c8', 1.2);
    person(pen, w * 0.64, h * 0.8, 104, '#2f8f86', 2.9, 1);
    disc(pen, w * 0.535, h * 0.6, 17, GOLD);
    leaf(pen, w * 0.535, h * 0.575, 26, -1.1, '#58c06b');
    leaf(pen, w * 0.535, h * 0.575, 26, -2.1, '#58c06b');
    void rng;
  },
  // They build the hall for the water first, column by column.
  (pen, w, h) => {
    sky(pen, w, h, '#3b6d8c', NIGHT);
    for (let k = 0; k < 4; k++) {
      const x = w * (0.14 + k * 0.24);
      const top = h * (k === 3 ? 0.56 : 0.34);
      shape(pen, '#efe6cf', [
        [x - 17, h * 0.8],
        [x - 14, top],
        [x + 14, top],
        [x + 17, h * 0.8],
      ]);
      pen.fillStyle = '#cdbb94';
      pen.fillRect(x - 26, top - 16, 52, 16);
      pen.fillRect(x - 26, h * 0.79, 52, 14);
      stroke(pen, '#b9a67f', 4, [
        [x, top + 8],
        [x, h * 0.78],
      ]);
      if (k < 2) {
        pen.strokeStyle = '#d9793f';
        pen.lineWidth = 20;
        pen.beginPath();
        pen.arc(x + w * 0.12, h * 0.33, w * 0.12, Math.PI, TAU);
        pen.stroke();
        pen.strokeStyle = '#efe6cf';
        pen.setLineDash([13, 17]);
        pen.stroke();
        pen.setLineDash([]);
      }
    }
    waves(pen, h * 0.83, h, w);
    person(pen, w * 0.74, h * 0.8, 96, '#c8483f', 1);
    person(pen, w * 0.95, h * 0.8, 96, '#e0b04f', 2.4);
    person(pen, w * 0.26, h * 0.8, 84, '#2f8f86', 1.3);
    stroke(pen, '#8a4a2c', 6, [
      [w * 0.78, h * 0.62],
      [w * 0.86, h * 0.42],
      [w * 0.92, h * 0.62],
    ]);
    disc(pen, w * 0.62, h * 0.17, 27, '#e8f4ff');
    for (let k = 0; k < 16; k++)
      disc(pen, w * ((k * 0.37) % 1), h * (0.04 + ((k * 0.21) % 0.2)), 4, k % 3 ? '#cfe6ff' : GOLD);
  },
  // Above it grow houses, and a garden on every roof.
  (pen, w, h, rng) => {
    sky(pen, w, h, '#ffe0ae', '#3f9fc0');
    sun(pen, w * 0.5, h * 0.2, 38, 24, 58);
    const tones = ['#e8dcc0', '#d9793f', '#efc48a', '#b8d8cf', '#f1eadb', '#c96a4a'];
    for (let k = 0; k < 7; k++) {
      const x = (k * w) / 7 - 6;
      const tall = h * (0.24 + 0.16 * Math.abs(Math.sin(k * 1.9 + 0.7)));
      const y = h * 0.82 - tall;
      pen.fillStyle = tones[k % tones.length]!;
      pen.fillRect(x, y, w / 7 + 8, tall);
      pen.fillStyle = '#1b4964';
      for (let r = 0; y + 22 + r * 36 < h * 0.79; r++)
        for (const c of [0.22, 0.6]) {
          pen.fillStyle = (r + k) % 3 ? '#1b4964' : GOLD;
          pen.beginPath();
          pen.roundRect(x + (w / 7) * c, y + 20 + r * 36, 15, 22, 7);
          pen.fill();
        }
      tree(pen, x + w / 14, y + 6, rng.range(66, 92), rng);
    }
    waves(pen, h * 0.87, h, w);
    pen.fillStyle = '#58c06b';
    pen.fillRect(0, h * 0.81, w, h * 0.04);
  },
  // The tower and the mirrors that follow the sun
  (pen, w, h, rng) => {
    sky(pen, w, h, '#ffbf87', '#1d3b78');
    sun(pen, w * 0.24, h * 0.24, 44, 26, 62);
    shape(pen, '#f1eadb', [
      [w * 0.52, h * 0.86],
      [w * 0.565, h * 0.2],
      [w * 0.62, h * 0.1],
      [w * 0.675, h * 0.2],
      [w * 0.72, h * 0.86],
    ]);
    for (let k = 0; k < 9; k++) {
      const y = h * (0.24 + k * 0.066);
      const half = w * (0.056 + k * 0.0048);
      stroke(pen, k % 2 ? '#2fa35c' : '#1f7d4a', 9, [
        [w * 0.62 - half, y],
        [w * 0.62 + half, y],
      ]);
      disc(pen, w * 0.62, y + 15, 5, GOLD);
    }
    for (const [x, y] of [
      [0.14, 0.76],
      [0.34, 0.8],
      [0.88, 0.78],
    ] as const) {
      stroke(pen, '#8a5a34', 7, [
        [w * x, h * 0.88],
        [w * x, h * y],
      ]);
      shape(pen, '#8fe0f0', [
        [w * x - 44, h * y + 20],
        [w * x + 18, h * y - 48],
        [w * x + 40, h * y - 28],
        [w * x - 22, h * y + 40],
      ]);
      stroke(pen, GOLD, 5, [
        [w * x, h * y],
        [w * (x < 0.5 ? 0.56 : 0.68), h * 0.3],
      ]);
    }
    pen.fillStyle = '#2f8f55';
    pen.fillRect(0, h * 0.86, w, h * 0.14);
    for (let k = 0; k < 9; k++)
      tree(pen, w * (0.04 + k * 0.115), h * (0.95 + (k % 2) * 0.04), 58, rng);
  },
  // Some leave for the stars. The one who stays waters the first flower.
  (pen, w, h, rng) => {
    sky(pen, w, h, '#35508f', '#070f2e');
    for (let k = 0; k < 60; k++)
      disc(pen, rng.range(0, w), rng.range(0, h * 0.66), rng.range(2, 5), k % 4 ? '#dcecff' : GOLD);
    stroke(pen, GOLD, 6, [
      [w * 0.7, h * 0.8],
      [w * 0.7, 0],
    ]);
    for (let k = 0; k < 4; k++) {
      const y = h * (0.1 + k * 0.17);
      const s = 1 - k * 0.13;
      disc(pen, w * 0.7, y, 25 * (1.2 - s * 0.35), '#8fe0f0');
      disc(pen, w * 0.7, y, 12, '#2fa35c');
    }
    pen.fillStyle = '#e8b06a';
    pen.beginPath();
    pen.ellipse(w * 0.27, h * 0.27, 84, 32, -0.12, 0, TAU);
    pen.fill();
    stroke(pen, '#c8483f', 6, [
      [w * 0.12, h * 0.29],
      [w * 0.42, h * 0.25],
    ]);
    pen.fillStyle = '#8a4a2c';
    pen.fillRect(w * 0.22, h * 0.335, 52, 13);
    pen.fillStyle = '#1f6d4a';
    pen.beginPath();
    pen.ellipse(w * 0.5, h * 1.02, w * 0.74, h * 0.24, 0, 0, TAU);
    pen.fill();
    person(pen, w * 0.3, h * 0.88, 132, '#e8e0c8', 0.05);
    stroke(pen, '#8fe0f0', 6, [
      [w * 0.42, h * 0.755],
      [w * 0.475, h * 0.79],
      [w * 0.49, h * 0.84],
    ]);
    stroke(pen, '#58c06b', 8, [
      [w * 0.51, h * 0.94],
      [w * 0.51, h * 0.84],
    ]);
    for (let k = 0; k < 7; k++)
      leaf(pen, w * 0.51, h * 0.83, 36, -Math.PI * (0.05 + k * 0.15), k % 2 ? GOLD : '#ff7f93');
    disc(pen, w * 0.51, h * 0.825, 9, GOLD);
  },
];

/** All five pictures side by side. */
export function paintPictures(): CanvasTexture {
  const { width, height } = PANEL;
  const [element, pen] = canvas(width * PANELS, height);
  SCENES.forEach((scene, k) => {
    pen.save();
    pen.beginPath();
    pen.rect(k * width, 0, width, height);
    pen.clip();
    pen.translate(k * width, 0);
    scene(pen, width, height, new Random(70 + k));
    // A border of blue and gold
    pen.strokeStyle = '#123a63';
    pen.lineWidth = 26;
    pen.strokeRect(0, 0, width, height);
    pen.restore();
  });
  const map = new CanvasTexture(element);
  map.colorSpace = SRGBColorSpace;
  return map;
}

export const DOME_SIZE = 2048;
/** Metres of the hall that the drawing of the dome covers. */
export const DOME_SPAN = 27;

/** Night sky with a wreath of leaves, seen from below. */
export function paintDome(): CanvasTexture {
  const n = DOME_SIZE;
  const [element, pen] = canvas(n, n);
  const scale = n / DOME_SPAN;
  const c = n / 2;
  const fade = pen.createRadialGradient(c, c, 1.8 * scale, c, c, 13.5 * scale);
  fade.addColorStop(0, '#2c86a6');
  fade.addColorStop(0.25, '#124a86');
  fade.addColorStop(0.62, '#0c2560');
  fade.addColorStop(1, '#0a3a4c');
  pen.fillStyle = fade;
  pen.fillRect(0, 0, n, n);
  const rng = new Random(909);
  // Drifts of paler blue, like clouds in a clear night
  for (let k = 0; k < 900; k++) {
    const a = rng.range(0, TAU);
    const r = rng.range(2.4, 13) * scale;
    const x = c + Math.cos(a) * r;
    const y = c + Math.sin(a) * r;
    if (fbm2(x / 230, y / 230, 12, 3) < 0.06) continue;
    pen.globalAlpha = 0.16;
    disc(pen, x, y, rng.range(16, 44), rng.pick(['#2f7fb0', '#1c5fa8', '#4a4fb8']));
  }
  pen.globalAlpha = 1;
  // Rays around the eye
  for (let k = 0; k < 48; k++) {
    const a = (k / 48) * TAU;
    const long = (k % 2 ? 3.1 : 3.9) * scale;
    stroke(pen, k % 2 ? '#ffe6a8' : GOLD, k % 2 ? 6 : 10, [
      [c + Math.cos(a) * 2.35 * scale, c + Math.sin(a) * 2.35 * scale],
      [c + Math.cos(a) * long, c + Math.sin(a) * long],
    ]);
  }
  const ring = (r: number, width: number, color: string): void => {
    pen.strokeStyle = color;
    pen.lineWidth = width * scale;
    pen.beginPath();
    pen.arc(c, c, r * scale, 0, TAU);
    pen.stroke();
  };
  // Stars in circles, large ones between small ones
  for (const [r, count, size] of [
    [4.6, 16, 0.2],
    [5.5, 32, 0.1],
    [7.4, 32, 0.12],
    [8.3, 16, 0.24],
    [9.2, 48, 0.1],
  ] as const)
    for (let k = 0; k < count; k++) {
      const a = ((k + (r > 8 ? 0.5 : 0)) / count) * TAU;
      const x = c + Math.cos(a) * r * scale;
      const y = c + Math.sin(a) * r * scale;
      const s = size * scale;
      const points: [number, number][] = [];
      for (let i = 0; i < 16; i++) {
        const q = (i / 16) * TAU + a;
        const far = i % 2 ? s * 0.38 : s;
        points.push([x + Math.cos(q) * far, y + Math.sin(q) * far]);
      }
      shape(pen, GOLD, points);
    }
  ring(6.4, 0.16, '#7fdcd2');
  ring(10.1, 0.1, GOLD);
  // A wreath that winds around the whole room, above the arches
  const vine = (a: number): number => 11.35 + 0.28 * Math.sin(a * 20);
  const stem: [number, number][] = [];
  for (let k = 0; k <= 720; k++) {
    const a = (k / 720) * TAU;
    stem.push([c + Math.cos(a) * vine(a) * scale, c + Math.sin(a) * vine(a) * scale]);
  }
  stroke(pen, '#1c6b45', 0.09 * scale, stem);
  const greens = ['#1f7d4a', '#2fa35c', '#58c06b', '#8ad47a', '#176b52'];
  for (let k = 0; k < 440; k++) {
    const a = (k / 440) * TAU + rng.range(-0.004, 0.004);
    const x = c + Math.cos(a) * vine(a) * scale;
    const y = c + Math.sin(a) * vine(a) * scale;
    const side = k % 2 ? 1 : -1;
    const long = rng.range(0.5, 0.82) * scale;
    leaf(pen, x, y, long, a + Math.PI / 2 + side * rng.range(0.5, 1.05), rng.pick(greens));
    // A light vein in the middle
    pen.globalAlpha = 0.5;
    leaf(pen, x, y, long * 0.8, a + Math.PI / 2 + side * 0.78, '#c8f0a0');
    pen.globalAlpha = 1;
    leaf(pen, x, y, long * 0.76, a + Math.PI / 2 + side * 0.72, rng.pick(greens));
  }
  for (let k = 0; k < 40; k++) {
    const a = ((k + 0.5) / 40) * TAU;
    const far = vine(a) + (k % 2 ? 0.34 : -0.3);
    const x = c + Math.cos(a) * far * scale;
    const y = c + Math.sin(a) * far * scale;
    const tones = [
      ['#ff8f7a', '#ffc0a0'],
      ['#ffe0b0', '#fff4dc'],
      ['#c79bff', '#e6d0ff'],
    ][k % 3]!;
    for (let i = 0; i < 12; i++)
      leaf(pen, x, y, (i % 2 ? 0.34 : 0.46) * scale, (i / 12) * TAU, tones[i % 2]!);
    disc(pen, x, y, 0.12 * scale, GOLD);
  }
  for (let k = 0; k < 130; k++) {
    const a = rng.range(0, TAU);
    const far = vine(a) + rng.range(-0.75, 0.75);
    disc(pen, c + Math.cos(a) * far * scale, c + Math.sin(a) * far * scale, 0.055 * scale, GOLD);
  }
  ring(12.55, 0.1, GOLD);
  ring(12.85, 0.3, '#0d5a78');
  for (let k = 0; k < 160; k++) {
    const a = (k / 160) * TAU;
    disc(
      pen,
      c + Math.cos(a) * 12.85 * scale,
      c + Math.sin(a) * 12.85 * scale,
      0.09 * scale,
      k % 2 ? '#7fdcd2' : GOLD,
    );
  }
  ring(13.15, 0.1, GOLD);
  const map = new CanvasTexture(element);
  map.colorSpace = SRGBColorSpace;
  return map;
}
