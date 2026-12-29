import { CanvasTexture, SRGBColorSpace } from 'three/webgpu';
import type { RootPlan } from '../../core/bridge.ts';
import { PLAN_LAKE } from './from-above.ts';

const SIZE = 1024;
const COLORS = ['#ffb545', '#4f9dff'] as const;

/** The plan on the stone at the shore. It is painted again only when something has changed. */
export class PlanPicture {
  readonly texture: CanvasTexture;
  private readonly paint: CanvasRenderingContext2D;
  private last = '';

  constructor() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SIZE;
    this.paint = canvas.getContext('2d')!;
    this.texture = new CanvasTexture(canvas);
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.anisotropy = 8;
  }

  show(plan: RootPlan): void {
    // The place of the player is on the plan in the corner of the screen, not in the stone.
    const key = JSON.stringify({ ...plan, player: 0 });
    if (key === this.last) return;
    this.last = key;
    this.draw(plan);
    this.texture.needsUpdate = true;
  }

  private draw(plan: RootPlan): void {
    const { paint } = this;
    paint.setTransform(1, 0, 0, 1, 0, 0);
    paint.fillStyle = '#000';
    paint.fillRect(0, 0, SIZE, SIZE);
    paint.setTransform(SIZE / 2, 0, 0, SIZE / 2, SIZE / 2, SIZE / 2);
    paint.lineCap = 'round';
    // The shore
    paint.strokeStyle = '#1d3b45';
    paint.lineWidth = 0.012;
    paint.beginPath();
    paint.arc(0, 0, PLAN_LAKE, 0, Math.PI * 2);
    paint.stroke();
    for (const way of plan.ways) this.way(plan, way);
    for (const { x, y, light, hinted } of plan.islands) {
      paint.fillStyle = light ? '#ffe2a0' : '#0c1a1e';
      paint.strokeStyle = light ? '#ffd27a' : '#8fc3b6';
      paint.lineWidth = 0.014;
      paint.shadowColor = light ? '#ffb545' : 'transparent';
      paint.shadowBlur = light ? 40 : 0;
      paint.beginPath();
      paint.arc(x, y, 0.062, 0, Math.PI * 2);
      paint.fill();
      paint.stroke();
      paint.shadowBlur = 0;
      if (!hinted) continue;
      paint.strokeStyle = '#ffffff';
      paint.beginPath();
      paint.arc(x, y, 0.098, 0, Math.PI * 2);
      paint.stroke();
    }
  }

  private way(plan: RootPlan, way: RootPlan['ways'][number]): void {
    const { paint } = this;
    const { from, to, strands, left, oneWay, color, open, hinted } = way;
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    paint.save();
    paint.translate(from.x, from.y);
    paint.rotate(Math.atan2(to.y - from.y, to.x - from.x));
    const [a, b] = [0.075, strands === 0 ? length : length - 0.075];
    if (strands === 0) {
      paint.setLineDash([0.012, 0.035]);
      paint.strokeStyle = '#4d6a68';
      paint.lineWidth = 0.014;
      paint.beginPath();
      paint.moveTo(a, 0);
      paint.lineTo(b, 0);
      paint.stroke();
      paint.restore();
      return;
    }
    const tone = COLORS[color]!;
    for (let k = 0; k < strands; k++) {
      const y = strands === 2 ? (k ? 0.026 : -0.026) : 0;
      const lit = k < strands - left;
      paint.globalAlpha = lit ? 1 : open || plan.asleep ? 0.62 : 0.4;
      paint.strokeStyle = lit ? '#fff0c8' : hinted ? '#ffffff' : tone;
      paint.shadowColor = tone;
      paint.shadowBlur = lit ? 30 : 0;
      paint.lineWidth = lit ? 0.026 : 0.017;
      paint.beginPath();
      paint.moveTo(a, y);
      paint.lineTo(b, y);
      paint.stroke();
      paint.shadowBlur = 0;
      if (plan.turns) this.signs(a, b, y, color, lit);
    }
    if (oneWay) {
      paint.globalAlpha = left > 0 ? 1 : 0.5;
      paint.fillStyle = '#ffffff';
      for (const t of [0.36, 0.64]) {
        const x = a + (b - a) * t;
        paint.beginPath();
        paint.moveTo(x + 0.036, 0);
        paint.lineTo(x - 0.026, 0.04);
        paint.lineTo(x - 0.01, 0);
        paint.lineTo(x - 0.026, -0.04);
        paint.fill();
      }
    }
    paint.restore();
  }

  /** Round buds on golden roots, pointed leaves on blue ones. */
  private signs(a: number, b: number, y: number, color: number, lit: boolean): void {
    const { paint } = this;
    paint.fillStyle = lit ? '#fff0c8' : COLORS[color]!;
    for (const t of [0.14, 0.5, 0.86]) {
      const x = a + (b - a) * t;
      paint.beginPath();
      if (color === 0) paint.arc(x, y, 0.021, 0, Math.PI * 2);
      else {
        paint.moveTo(x, y - 0.042);
        paint.lineTo(x + 0.014, y);
        paint.lineTo(x, y + 0.042);
        paint.lineTo(x - 0.014, y);
      }
      paint.fill();
    }
  }
}
