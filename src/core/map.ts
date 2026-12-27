import type { Director } from '../gameplay/director.ts';
import { DISTRICTS, HALF, SITES } from '../world/plan/layout.ts';
import type { CityPlan } from '../world/plan/plan.ts';

const VIEW = HALF + 30;

/** Paints the city like a glowing model. Dormant blocks are grey, blooming ones get colours. */
export function drawMap(
  context: CanvasRenderingContext2D,
  size: number,
  plan: CityPlan,
  director: Director,
  yaw: number,
): void {
  const scale = size / (2 * VIEW);
  const at = (value: number): number => (value + VIEW) * scale;
  const image = context.createImageData(size, size);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const x = px / scale - VIEW;
      const z = py / scale - VIEW;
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
        image.data[(py * size + px) * 4 + c] = value;
      }
      image.data[(py * size + px) * 4 + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);

  for (const lot of plan.lots) {
    if (lot.floors === 0) continue;
    context.save();
    context.translate(at(lot.x), at(lot.z));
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
    context.arc(at(x), at(z), radius, 0, Math.PI * 2);
    context.fillStyle = fill;
    context.fill();
    context.lineWidth = 1.5;
    context.strokeStyle = stroke;
    context.stroke();
  };
  for (const { id, x, z } of goals.hearts) {
    if (progress.hearts.has(id)) dot(x, z, 3.5, '#4fe0a0');
    else dot(x, z, 3.5, '#fffdf6');
  }
  for (const { id, x, z } of SITES) dot(x, z, 8, progress.sites.has(id) ? '#4fe0a0' : '#ffc04d');

  context.textAlign = 'center';
  context.lineWidth = 4;
  context.lineJoin = 'round';
  context.strokeStyle = 'rgb(9 24 26 / 80%)';
  context.fillStyle = '#fffdf6';
  for (const { name, id, x, z, reach } of DISTRICTS) {
    context.font = "600 15px 'Avenir Next', 'Century Gothic', 'Segoe UI', sans-serif";
    const label = `${name} ${Math.round(progress.bloom(id) * 100)} %`;
    const y = at(z) - reach * scale * 0.42;
    context.strokeText(label, at(x), y);
    context.fillText(label, at(x), y);
  }

  context.save();
  context.translate(at(player.x), at(player.z));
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
