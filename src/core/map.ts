import type { MapPainter, MapView } from './bridge.ts';
import type { Director } from '../gameplay/director.ts';
import { DISTRICTS, HALF, SITES } from '../world/plan/layout.ts';
import type { CityPlan } from '../world/plan/plan.ts';

const VIEW = HALF + 30;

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

/** The city like a glowing model, from above. */
export function createMapPainter(plan: CityPlan, director: Director, yaw: number): MapPainter {
  const ground = new OffscreenCanvas(GROUND, GROUND);
  const paint = ground.getContext('2d');
  let drawn: MapView | undefined;
  return (context, size, view, sharp) => {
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
    drawCity(context, size, plan, director, yaw, view);
  };
}

function drawCity(
  context: CanvasRenderingContext2D,
  size: number,
  plan: CityPlan,
  director: Director,
  yaw: number,
  view: MapView,
): void {
  const scale = (size * view.zoom) / (2 * VIEW);
  const atX = (x: number): number => (x - view.x) * scale + size / 2;
  const atZ = (z: number): number => (z - view.z) * scale + size / 2;
  // Symbols grow much less than the city, so that they spread out.
  const unit = (size / 900) * view.zoom ** 0.35;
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

  const { goals, progress, player } = director.forMap();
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
