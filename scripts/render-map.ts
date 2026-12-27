/** Draws the city plan from above, to check the layout by eye: node scripts/render-map.ts [file] */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { crc32, deflateSync } from 'node:zlib';
import { lotsOverlap, type Lot } from '../src/world/plan/buildings.ts';
import { DISTRICTS, HALF, SITES, START } from '../src/world/plan/layout.ts';
import { createPlan } from '../src/world/plan/plan.ts';

const file = process.argv[2] ?? '.screenshots/map.png';
const SIZE = 1500;
const VIEW = HALF + 40;
const started = performance.now();
const plan = createPlan();
const elapsed = performance.now() - started;

const pixels = Buffer.alloc((SIZE * 3 + 1) * SIZE);
const toWorld = (p: number): number => ((p + 0.5) / SIZE) * 2 * VIEW - VIEW;
const toPixel = (w: number): number => ((w + VIEW) / (2 * VIEW)) * SIZE;
const put = (px: number, py: number, r: number, g: number, b: number): void => {
  if (px < 0 || py < 0 || px >= SIZE || py >= SIZE) return;
  pixels.set([r, g, b], py * (SIZE * 3 + 1) + 1 + px * 3);
};

for (let py = 0; py < SIZE; py++) {
  for (let px = 0; px < SIZE; px++) {
    const x = toWorld(px);
    const z = toWorld(py);
    const h = plan.height.sample(x, z);
    const light = 1 + (plan.height.sample(x - 3, z - 3) - plan.height.sample(x + 3, z + 3)) * 0.09;
    const t = Math.min(1, Math.max(0, h / 90));
    let color = [150 + 70 * t, 178 + 10 * t, 118 + 60 * t];
    if (h < 0) color = [96, 160, 178];
    if (plan.streetEdge.sample(x, z) < 0) color = h < 0 ? [205, 170, 130] : [240, 226, 196];
    put(
      px,
      py,
      ...(color.map((c) => Math.min(255, Math.max(0, c * light))) as [number, number, number]),
    );
  }
}
const tint: Record<Lot['district'], [number, number, number]> = {
  centre: [190, 96, 66],
  canals: [84, 112, 150],
  terraces: [160, 120, 70],
  market: [196, 134, 52],
  energy: [110, 96, 140],
  wetlands: [120, 88, 62],
};
for (const lot of plan.lots) {
  const reach = Math.hypot(lot.width, lot.depth) / 2;
  const fx = Math.cos(lot.facing);
  const fz = Math.sin(lot.facing);
  for (let py = Math.floor(toPixel(lot.z - reach)); py <= toPixel(lot.z + reach); py++) {
    for (let px = Math.floor(toPixel(lot.x - reach)); px <= toPixel(lot.x + reach); px++) {
      const dx = toWorld(px) - lot.x;
      const dz = toWorld(py) - lot.z;
      if (
        Math.abs(dx * fx + dz * fz) > lot.depth / 2 ||
        Math.abs(dz * fx - dx * fz) > lot.width / 2
      )
        continue;
      if (lot.floors === 0) put(px, py, 88, 150, 80);
      else put(px, py, ...tint[lot.district]);
    }
  }
}
const dot = (x: number, z: number, radius: number, color: [number, number, number]): void => {
  for (let dy = -radius; dy <= radius; dy++)
    for (let dx = -radius; dx <= radius; dx++)
      if (dx * dx + dy * dy <= radius * radius)
        put(Math.round(toPixel(x)) + dx, Math.round(toPixel(z)) + dy, ...color);
};
for (const site of SITES) dot(site.x, site.z, 8, [230, 40, 60]);
dot(START.x, START.z, 8, [40, 60, 230]);

const chunk = (type: string, data: Buffer): Buffer => {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
};
const header = Buffer.alloc(13);
header.writeUInt32BE(SIZE, 0);
header.writeUInt32BE(SIZE, 4);
header.set([8, 2, 0, 0, 0], 8);
mkdirSync(dirname(file), { recursive: true });
writeFileSync(
  file,
  Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(pixels)),
    chunk('IEND', Buffer.alloc(0)),
  ]),
);

const steepest = plan.streets.map((street) => {
  let slope = 0;
  for (let i = 1; i < street.y.length; i++) {
    const run = street.line.at[i]! - street.line.at[i - 1]!;
    if (run > 1) slope = Math.max(slope, Math.abs(street.y[i]! - street.y[i - 1]!) / run);
  }
  return slope;
});
const summary = {
  milliseconds: Math.round(elapsed),
  streets: plan.streets.length,
  kilometres: +(plan.streets.reduce((sum, s) => sum + s.line.length, 0) / 1000).toFixed(1),
  steepestStreet: +Math.max(...steepest).toFixed(2),
  steeperThan20Percent: steepest.filter((slope) => slope > 0.2).length,
  overlaps: plan.lots.filter((a, i) => plan.lots.some((b, j) => j > i && lotsOverlap(a, b, 0)))
    .length,
  lots: Object.fromEntries(
    DISTRICTS.map(({ id }) => [
      id,
      plan.lots.filter((lot) => lot.district === id && lot.floors > 0).length,
    ]),
  ),
  gardens: plan.lots.filter((lot) => lot.floors === 0).length,
};
process.stdout.write(`${JSON.stringify(summary, null, 2)}\n${file}\n`);
