/** Prints the triangles of every mesh of the life at a place. */
import { chromium } from 'playwright-core';

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const kill = setTimeout(() => void browser.close(), 50000);
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.routeWebSocket(/.*/, () => {});
await page.goto(
  'http://127.0.0.1:47920/solarpunk-web/lab/life/index.html?scene=city&bloom=1&noplants',
);
await page.waitForFunction(() => window.lifeLab !== undefined, undefined, { timeout: 45000 });
const v = (process.argv[2] ?? '-20,1.7,-52,-10,2,-25,65').split(',').map(Number);
await page.evaluate((n) => window.lifeLab.look(n.slice(0, 3), n.slice(3, 6), n[6]), v);
await page.waitForTimeout(1500);
const rows = await page.evaluate(() => {
  const list = [];
  window.lifeLab.life.group.traverse((mesh) => {
    if (!mesh.isMesh || !mesh.visible) return;
    const { geometry } = mesh;
    const one = (geometry.index?.count ?? geometry.attributes.position.count) / 3;
    const count = Number.isFinite(geometry.instanceCount) ? geometry.instanceCount : 1;
    list.push({ name: mesh.name, shadow: mesh.castShadow, one, count, all: one * count });
  });
  return list;
});
console.table(rows);
clearTimeout(kill);
await browser.close();
