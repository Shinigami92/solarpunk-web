import { CanvasTexture, SRGBColorSpace } from 'three/webgpu';

/** Part of the picture, in pixels from its upper left corner. */
export interface Cell {
  x: number;
  y: number;
  width: number;
  height: number;
}

const WIDTH = 2048;
const NAME = { width: 1024, height: 144 } as const;
const PLATE = { width: 1024, height: 288 } as const;
const GLASS = { width: 1536, height: 280 } as const;
export const ENAMEL = '#0d4040';
const CREAM = '#fff3d6';
const GOLD = '#e0a94e';
const FONT = "'Avenir Next', 'Century Gothic', 'Segoe UI', sans-serif";

/** Writes a word as large as its place allows. */
function write(
  context: CanvasRenderingContext2D,
  word: string,
  x: number,
  y: number,
  most: number,
  size: number,
  weight = 600,
): void {
  context.font = `${weight} ${size}px ${FONT}`;
  const wide = context.measureText(word).width;
  if (wide > most) context.font = `${weight} ${(size * most) / wide}px ${FONT}`;
  context.fillText(word, x, y);
}

/** Sun with rays, the sign of the tram line. */
function sun(context: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  context.beginPath();
  context.arc(x, y, r * 0.5, 0, Math.PI * 2);
  context.fill();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    context.beginPath();
    context.moveTo(x + Math.cos(a - 0.09) * r * 0.62, y + Math.sin(a - 0.09) * r * 0.62);
    context.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    context.lineTo(x + Math.cos(a + 0.09) * r * 0.62, y + Math.sin(a + 0.09) * r * 0.62);
    context.fill();
  }
}

/** Where the stops are on the map of a line, from 0 to 1 across the plate. */
export const mapPlace = (index: number, count: number): number =>
  0.07 + (0.86 * index) / Math.max(1, count - 1);
export const MAP_LINE = 0.63;

function paintMap(context: CanvasRenderingContext2D, cell: Cell, line: readonly string[]): void {
  const { x, y, width, height } = cell;
  context.save();
  context.beginPath();
  context.rect(x, y, width, height);
  context.clip();
  context.translate(x, y);
  context.fillStyle = CREAM;
  context.textAlign = 'left';
  write(context, `${line[0]!} – ${line.at(-1)!}`, 84, 40, width - 110, 34);
  context.fillStyle = GOLD;
  sun(context, 46, 37, 26);
  // The line swings like the brass line on the floor of the platforms.
  const wave = (t: number): number => height * MAP_LINE + 5 * Math.sin(t * Math.PI * 4);
  context.strokeStyle = GOLD;
  context.lineWidth = 9;
  context.beginPath();
  for (let i = 0; i <= 80; i++) {
    const t = 0.07 + (0.86 * i) / 80;
    if (i === 0) context.moveTo(t * width, wave(t));
    else context.lineTo(t * width, wave(t));
  }
  context.stroke();
  line.forEach((name, i) => {
    const t = mapPlace(i, line.length);
    context.fillStyle = CREAM;
    context.beginPath();
    context.arc(t * width, wave(t), 14, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = ENAMEL;
    context.beginPath();
    context.arc(t * width, wave(t), 7, 0, Math.PI * 2);
    context.fill();
    // Names lean, so that long ones have space.
    context.save();
    context.translate(t * width + 4, wave(t) - 18);
    context.rotate(-0.72);
    context.fillStyle = CREAM;
    const last = i > line.length - 3;
    context.textAlign = last ? 'right' : 'left';
    if (last) {
      context.translate(-22, 48);
    }
    // They end before the frame of the plate.
    const room = ((1 - t) * width - 44) / Math.cos(0.72);
    write(context, name, 0, 0, last ? 190 : Math.min(330, room), 34);
    context.restore();
  });
  context.restore();
}

/** Stained glass: a rising sun between hills and reeds, held by lead. */
function paintGlass(context: CanvasRenderingContext2D, { x, y, width, height }: Cell): void {
  context.save();
  context.beginPath();
  context.rect(x, y, width, height);
  context.clip();
  context.translate(x, y);
  const middle = width / 2;
  const base = height * 1.08;
  const hues = ['#f2b84b', '#ee9a4d', '#f6d27a', '#e8794f', '#f4c561', '#ef8a5a'];
  context.lineJoin = 'round';
  const lead = (wide: number): void => {
    context.strokeStyle = '#1c2522';
    context.lineWidth = wide;
    context.stroke();
  };
  // Rays of the sun, cut by arcs
  const count = 22;
  for (let ring = 3; ring >= 0; ring--) {
    const r0 = ring * 190 + 70;
    const r1 = r0 + 190;
    for (let i = 0; i < count; i++) {
      const a0 = Math.PI + (i / count) * Math.PI;
      const a1 = Math.PI + ((i + 1) / count) * Math.PI;
      context.beginPath();
      context.arc(middle, base, r1, a0, a1);
      context.arc(middle, base, r0, a1, a0, true);
      context.closePath();
      const sky = ['#f6d27a', '#9fd4c4', '#5fb6ad', '#3f9a9e'][ring]!;
      context.globalAlpha = 0.86;
      context.fillStyle = (i + ring) % 2 === 0 ? hues[(i * 5 + ring) % hues.length]! : sky;
      if (ring > 1 && (i + ring) % 2 === 0) context.fillStyle = '#7cc6b4';
      context.fill();
      context.globalAlpha = 1;
      lead(5);
    }
  }
  context.beginPath();
  context.arc(middle, base, 70, 0, Math.PI * 2);
  context.fillStyle = '#fff0b8';
  context.fill();
  lead(6);
  // Hills on both sides
  for (const side of [-1, 1]) {
    for (const [far, high, hue] of [
      [1, 0.62, '#2f8f6b'],
      [0.98, 0.4, '#5aa84a'],
      [1.02, 0.2, '#1f7060'],
    ] as const) {
      context.beginPath();
      context.moveTo(middle + side * middle * far, height * (1 - high));
      context.bezierCurveTo(
        middle + side * middle * 0.75,
        height * (0.96 - high),
        middle + side * middle * 0.5,
        height * 0.98,
        middle + side * 150,
        height * 1.02,
      );
      context.lineTo(middle + side * middle * 1.1, height * 1.1);
      context.closePath();
      context.globalAlpha = 0.9;
      context.fillStyle = hue;
      context.fill();
      context.globalAlpha = 1;
      lead(6);
    }
    // Flowers with whiplash stems
    for (const [at, high, hue] of [
      [0.9, 0.24, '#e8637a'],
      [0.74, 0.42, '#f3e6c4'],
      [0.58, 0.6, '#d9537a'],
    ] as const) {
      const fx = middle + side * middle * at;
      const fy = height * high;
      context.beginPath();
      context.moveTo(middle + side * middle * (at + 0.12), height);
      context.quadraticCurveTo(fx + side * 90, fy + 60, fx, fy);
      lead(7);
      for (let k = 0; k < 5; k++) {
        const a = -Math.PI / 2 + ((k - 2) / 5) * 2.6;
        context.beginPath();
        context.ellipse(fx + Math.cos(a) * 20, fy + Math.sin(a) * 20, 21, 11, a, 0, Math.PI * 2);
        context.fillStyle = hue;
        context.fill();
        lead(3.5);
      }
    }
  }
  context.strokeStyle = '#1c2522';
  context.lineWidth = 14;
  context.strokeRect(0, 0, width, height);
  context.restore();
}

export interface StationArt {
  map: CanvasTexture;
  size: readonly [width: number, height: number];
  names: ReadonlyMap<string, Cell>;
  /** Small plates that tell where the trams go. */
  towards: ReadonlyMap<string, Cell>;
  plates: ReadonlyMap<string, Cell>;
  glass: Cell;
  disc: Cell;
  here: Cell;
}

/** Everything written or painted at the stops, once each. */
export function paintStations(
  names: readonly string[],
  ends: readonly string[],
  lines: readonly (readonly string[])[],
): StationArt {
  const canvas = document.createElement('canvas');
  const cells: Cell[] = [];
  let y = 0;
  let x = 0;
  let row = 0;
  /** Fills the picture from left to right. */
  const take = (width: number, height: number): Cell => {
    if (x + width > WIDTH) {
      y += row;
      x = row = 0;
    }
    const cell = { x, y, width, height };
    x += width;
    row = Math.max(row, height);
    cells.push(cell);
    return cell;
  };
  const nameCells = new Map(names.map((name) => [name, take(NAME.width, NAME.height)]));
  const endCells = new Map(ends.map((name) => [name, take(NAME.width / 2, 64)]));
  const plateCells = new Map(lines.map((line) => [line.join(), take(PLATE.width, 474)]));
  const glass = take(GLASS.width, GLASS.height);
  const disc = take(256, 256);
  const here = take(96, 96);
  canvas.width = WIDTH;
  canvas.height = y + row;
  const context = canvas.getContext('2d');
  if (context) {
    context.textBaseline = 'middle';
    context.fillStyle = ENAMEL;
    for (const cell of [...nameCells.values(), ...endCells.values(), ...plateCells.values()]) {
      context.fillRect(cell.x, cell.y, cell.width, cell.height);
    }
    for (const [name, cell] of nameCells) {
      context.fillStyle = CREAM;
      context.textAlign = 'center';
      write(context, name, cell.x + cell.width / 2, cell.y + cell.height / 2 + 4, 740, 88);
      context.fillStyle = GOLD;
      for (const side of [-1, 1]) {
        sun(context, cell.x + cell.width / 2 + side * 445, cell.y + cell.height / 2, 38);
      }
    }
    for (const [name, cell] of endCells) {
      context.fillStyle = CREAM;
      context.textAlign = 'center';
      const text = `Trams to ${name}`;
      write(context, text, cell.x + cell.width / 2, cell.y + 34, cell.width - 40, 42);
    }
    for (const line of lines) paintMap(context, plateCells.get(line.join())!, line);
    paintGlass(context, glass);
    // The sign on the mast: a tram below the sun
    context.save();
    context.translate(disc.x + 128, disc.y + 128);
    context.fillStyle = ENAMEL;
    context.beginPath();
    context.arc(0, 0, 122, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = GOLD;
    sun(context, 0, -62, 34);
    context.fillStyle = CREAM;
    context.beginPath();
    context.roundRect(-46, -16, 92, 88, [30, 30, 12, 12]);
    context.fill();
    context.fillStyle = ENAMEL;
    context.beginPath();
    context.roundRect(-34, -2, 68, 34, [18, 18, 4, 4]);
    context.fill();
    for (const side of [-1, 1]) {
      context.beginPath();
      context.arc(side * 26, 52, 8, 0, Math.PI * 2);
      context.fill();
    }
    context.strokeStyle = CREAM;
    context.lineWidth = 7;
    context.beginPath();
    context.moveTo(-58, 88);
    context.lineTo(58, 88);
    context.stroke();
    context.restore();
    // Mark for the stop on the map
    context.fillStyle = '#ff8a5c';
    sun(context, here.x + 48, here.y + 48, 44);
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return {
    map,
    size: [WIDTH, y + row],
    names: nameCells,
    towards: endCells,
    plates: plateCells,
    glass,
    disc,
    here,
  };
}

/** Rows of glowing letters for the displays in the trams. */
export function paintDisplays(names: readonly string[]): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 96 * names.length;
  const context = canvas.getContext('2d');
  if (context) {
    context.fillStyle = '#060504';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = '#ffb347';
    context.textBaseline = 'middle';
    context.textAlign = 'center';
    names.forEach((name, i) => write(context, name, 384, i * 96 + 50, 720, 70));
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}
