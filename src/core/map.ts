import type { MapPainter, MapView } from './bridge.ts';
import type { Director } from '../gameplay/director.ts';
import { DISTRICTS, HALF, SITES } from '../world/plan/layout.ts';
import { toCity } from '../world/plan/crossings.ts';
import type { CityPlan } from '../world/plan/plan.ts';
import { PORT } from '../world/life/skyport.ts';

const VIEW = HALF + 30;

/** Colours of the way on foot, by bicycle, with the wing and in the water. */
const WAY = ['#ffe9b8', '#ffb35c', '#ff9ad5', '#7fd8ff'] as const;

/** Side of the picture of the ground, in pixels. */
const GROUND = 900;

/** Paints the ground. Dormant blocks are grey, blooming ones get colours. */
function paintGround(
  context: OffscreenCanvasRenderingContext2D,
  plan: CityPlan,
  director: Director,
  view: MapView,
): void {
  const scale = (GROUND * view.zoom) / (2 * VIEW);
  const image = context.createImageData(GROUND, GROUND);
  for (let py = 0; py < GROUND; py++) {
    for (let px = 0; px < GROUND; px++) {
      const x = (px - GROUND / 2) / scale + view.x;
      const z = (py - GROUND / 2) / scale + view.z;
      const h = plan.height.sample(x, z);
      const bloom = director.bloom.at(x, z);
      const light =
        1 + (plan.height.sample(x - 5, z - 5) - plan.height.sample(x + 5, z + 5)) * 0.045;
      const pale = [30, 52, 54];
      const lush = [44, 112, 78];
      const street = plan.streetEdge.sample(x, z) < 0.5;
      for (let c = 0; c < 3; c++) {
        let value = pale[c]! + (lush[c]! - pale[c]!) * bloom;
        if (street) value = (bloom > 0.4 ? [150, 190, 168] : [84, 108, 106])[c]!;
        else if (h < 0) value = [34, 96, 122][c]!;
        else value *= light;
        image.data[(py * GROUND + px) * 4 + c] = value;
      }
      image.data[(py * GROUND + px) * 4 + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
}

/** Keeps the map inside its frame. */
export function clampView({ x, z, zoom }: MapView): MapView {
  const near = Math.min(10, Math.max(1, zoom));
  const room = VIEW * (1 - 1 / near);
  return {
    x: Math.min(room, Math.max(-room, x)),
    z: Math.min(room, Math.max(-room, z)),
    zoom: near,
  };
}

/** What the neighbours add to the map. */
export interface MapWishes {
  /** Those who hope for help and whom the player has seen. */
  friends: readonly Point[];
  /** Whether a wish decides about the golden mark, and where that is. */
  active: boolean;
  goal: Point | undefined;
}

interface Point {
  x: number;
  z: number;
}

/** The city like a glowing model, from above. */
export function createMapPainter(
  plan: CityPlan,
  director: Director,
  yaw: number,
  wishes: MapWishes,
): MapPainter {
  const ground = new OffscreenCanvas(GROUND, GROUND);
  const paint = ground.getContext('2d');
  let drawn: MapView | undefined;
  return (context, size, view, sharp, showWay) => {
    if (paint && (sharp || !drawn)) {
      paintGround(paint, plan, director, view);
      drawn = { ...view };
    }
    context.fillStyle = '#1e3436';
    context.fillRect(0, 0, size, size);
    if (drawn) {
      const side = (size * view.zoom) / drawn.zoom;
      const pixels = (size * view.zoom) / (2 * VIEW);
      const left = size / 2 + (drawn.x - view.x) * pixels - side / 2;
      const top = size / 2 + (drawn.z - view.z) * pixels - side / 2;
      context.drawImage(ground, left, top, side, side);
    }
    drawCity(context, size, plan, director, yaw, view, showWay, wishes);
  };
}

function drawCity(
  context: CanvasRenderingContext2D,
  size: number,
  plan: CityPlan,
  director: Director,
  yaw: number,
  view: MapView,
  showWay: boolean,
  wishes: MapWishes,
): void {
  const scale = (size * view.zoom) / (2 * VIEW);
  const atX = (x: number): number => (x - view.x) * scale + size / 2;
  const atZ = (z: number): number => (z - view.z) * scale + size / 2;
  // Symbols grow much less than the city, so that they spread out.
  const unit = (size / 900) * view.zoom ** 0.35;
  context.lineCap = 'butt';
  for (const crossing of plan.crossings) {
    const awake = director.bloom.at(crossing.x, crossing.z) > 0.4;
    context.fillStyle = context.strokeStyle = awake ? '#d8f0dc' : '#9fbab4';
    // Never thinner than what can be seen on the map of the whole city.
    context.lineWidth = Math.max(crossing.width * scale, 1.6 * unit);
    if (crossing.pads.length === 0) {
      const [ax, az] = toCity(crossing, crossing.start, 0);
      const [bx, bz] = toCity(crossing, crossing.end, 0);
      context.beginPath();
      context.moveTo(atX(ax), atZ(az));
      context.lineTo(atX(bx), atZ(bz));
      context.stroke();
    }
    for (const { x, z, r } of crossing.pads) {
      const [px, pz] = toCity(crossing, x, z);
      context.beginPath();
      context.arc(atX(px), atZ(pz), Math.max(r * scale, 0.8 * unit), 0, Math.PI * 2);
      context.fill();
    }
  }
  for (const lot of plan.lots) {
    if (lot.floors === 0) continue;
    context.save();
    context.translate(atX(lot.x), atZ(lot.z));
    context.rotate(lot.facing);
    const awake = director.bloom.at(lot.x, lot.z) > 0.4;
    // Skyscrapers stand out, because they are landmarks and carry the lifts.
    if (lot.roof === 'tower') context.fillStyle = awake ? '#b9ffe2' : '#8fb3ad';
    else context.fillStyle = awake ? '#e8b56e' : '#5b7674';
    const depth = lot.depth * scale;
    const width = lot.width * scale;
    context.fillRect(-depth / 2, -width / 2, depth, width);
    context.restore();
  }

  const { goals, progress, player, goal: next } = director.forMap();
  const goal = wishes.active ? wishes.goal : next;
  if (showWay) {
    context.lineCap = context.lineJoin = 'round';
    const legs = progress.journey.legs();
    // The last point may lie a few metres behind the player.
    const last = legs.at(-1)?.points;
    const end = last?.at(-1);
    if (last && end && Math.hypot(end[0] - player.x, end[1] - player.z) < 40) {
      last.push([player.x, player.z]);
    }
    for (const dark of [true, false]) {
      for (const { travel, points } of legs) {
        context.beginPath();
        points.forEach(([x, z], i) => {
          if (i === 0) context.moveTo(atX(x), atZ(z));
          else context.lineTo(atX(x), atZ(z));
        });
        context.lineWidth = (dark ? 4 : 1.9) * unit;
        context.strokeStyle = dark ? 'rgb(9 24 26 / 45%)' : WAY[travel];
        // The way through the air is dashed, because it doesn't follow the streets.
        context.setLineDash(travel === 2 && !dark ? [7 * unit, 4 * unit] : []);
        context.stroke();
      }
    }
    context.setLineDash([]);
  }
  const dot = (x: number, z: number, radius: number, fill: string, stroke = '#0c2224'): void => {
    context.beginPath();
    context.arc(atX(x), atZ(z), radius * unit, 0, Math.PI * 2);
    context.fillStyle = fill;
    context.fill();
    context.lineWidth = 1.5 * unit;
    context.strokeStyle = stroke;
    context.stroke();
  };
  for (const { id, x, z } of goals.hearts) {
    if (progress.hearts.has(id)) dot(x, z, 3.5, '#4fe0a0');
    else dot(x, z, 3.5, '#fffdf6');
  }
  for (const { id, x, z } of SITES) dot(x, z, 8, progress.sites.has(id) ? '#4fe0a0' : '#ffc04d');

  for (const { spec, done } of director.gardens.list) {
    const [x, y] = [atX(spec.x), atZ(spec.z)];
    const r = 8.5 * unit;
    context.beginPath();
    context.moveTo(x, y - r);
    context.lineTo(x + r * 0.72, y);
    context.lineTo(x, y + r);
    context.lineTo(x - r * 0.72, y);
    context.closePath();
    context.fillStyle = done ? '#4fe0a0' : '#8fe6ff';
    context.fill();
    context.stroke();
  }

  // Hearts for neighbours with a wish
  context.fillStyle = '#ff7d6b';
  for (const { x, z } of wishes.friends) {
    context.save();
    context.translate(atX(x), atZ(z));
    context.scale(unit * 0.95, unit * 0.95);
    context.beginPath();
    context.moveTo(0, 8);
    context.bezierCurveTo(-12, -1, -8, -9, -3.6, -8);
    context.bezierCurveTo(-1.6, -7.6, -0.4, -6, 0, -4.6);
    context.bezierCurveTo(0.4, -6, 1.6, -7.6, 3.6, -8);
    context.bezierCurveTo(8, -9, 12, -1, 0, 8);
    context.closePath();
    context.fill();
    context.lineWidth = 1.6;
    context.strokeStyle = '#fffdf6';
    context.stroke();
    context.restore();
  }

  // A small whale at the port of the airships
  context.save();
  context.translate(atX(PORT.x), atZ(PORT.z));
  context.scale(unit * 1.25, unit * 1.25);
  context.beginPath();
  context.arc(0, 0, 11, 0, Math.PI * 2);
  context.fillStyle = '#15383b';
  context.strokeStyle = '#fffdf6';
  context.lineWidth = 1.4;
  context.fill();
  context.stroke();
  context.fillStyle = '#fffdf6';
  context.beginPath();
  context.ellipse(-1.2, -0.6, 6, 3.3, 0, 0, Math.PI * 2);
  context.moveTo(3, -0.6);
  context.lineTo(8, -4.4);
  context.lineTo(7, -0.4);
  context.lineTo(8, 3.2);
  context.closePath();
  context.rect(-3.6, 3.6, 4.6, 1.5);
  context.fill();
  context.restore();

  context.textAlign = 'center';
  context.lineWidth = 4 * unit;
  context.lineJoin = 'round';
  context.strokeStyle = 'rgb(9 24 26 / 80%)';
  context.fillStyle = '#fffdf6';
  for (const { name, id, x, z, reach } of DISTRICTS) {
    context.font = `600 ${15 * unit}px 'Avenir Next', 'Century Gothic', 'Segoe UI', sans-serif`;
    const label = `${name} ${Math.round(progress.bloom(id) * 100)} %`;
    const y = atZ(z) - reach * scale * 0.42;
    context.strokeText(label, atX(x), y);
    context.fillText(label, atX(x), y);
  }

  if (goal) {
    // The golden mark, like in the picture
    const [x, y] = [atX(goal.x), atZ(goal.z)];
    for (const [r, style] of [
      [15, 'rgb(255 200 107 / 32%)'],
      [9, '#ffc86b'],
    ] as const) {
      context.beginPath();
      context.moveTo(x, y - r * unit);
      context.lineTo(x + r * unit, y);
      context.lineTo(x, y + r * unit);
      context.lineTo(x - r * unit, y);
      context.closePath();
      context.fillStyle = style;
      context.fill();
    }
    context.lineWidth = 2 * unit;
    context.strokeStyle = '#0c2224';
    context.stroke();
  }

  context.save();
  context.translate(atX(player.x), atZ(player.z));
  context.scale(unit, unit);
  context.rotate(-yaw);
  context.beginPath();
  context.moveTo(0, -11);
  context.lineTo(7, 8);
  context.lineTo(0, 4);
  context.lineTo(-7, 8);
  context.closePath();
  context.fillStyle = '#ff7a59';
  context.strokeStyle = '#fff';
  context.lineWidth = 2;
  context.fill();
  context.stroke();
  context.restore();
}
