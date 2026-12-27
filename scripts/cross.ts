/**
 * Races across the whole map several times and measures stutter, gaps and memory.
 * It moves at 60 m/s, four times as fast as the bicycle, so a pass here is a safe margin.
 *
 * node scripts/cross.ts [crossings]
 */
import { chromium } from 'playwright-core';

const crossings = Number(process.argv[2] ?? 2);
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
// Without live updates from Vite, changes to other files can't reload the page meanwhile.
await page.routeWebSocket(/.*/, () => {});
await page.goto('http://127.0.0.1:47920/solarpunk-web/?debug');
await page.waitForFunction(() => window.debugGame !== undefined, undefined, { timeout: 60000 });
await page.locator('button').first().click();
await page.evaluate(() => window.debugGame!.settle());
for (let i = 0; i < crossings; i++) {
  const result = await page.evaluate(
    async (reverse) => {
      const game = window.debugGame!;
      const frames: number[] = [];
      const missing: number[] = [];
      let at = -930;
      let last = performance.now();
      game.freeze(true);
      game.look(reverse ? Math.PI / 2 : -Math.PI / 2, -0.05);
      while (at < 930) {
        const now = await new Promise<number>((resolve) => requestAnimationFrame(resolve));
        const delta = now - last;
        last = now;
        frames.push(delta);
        at += (60 * Math.min(delta, 50)) / 1000;
        game.teleport(reverse ? -at : at, 40 + Math.sin(at / 120) * 60, 4);
        const [loaded, total] = game.stats().chunks;
        missing.push(total - loaded);
      }
      const sorted = frames.slice(5).toSorted((a, b) => a - b);
      return {
        worst: sorted.at(-1)!,
        p99: sorted[Math.floor(sorted.length * 0.99)]!,
        over33: sorted.filter((time) => time > 33.4).length,
        frames: sorted.length,
        missing: Math.max(...missing),
        memory: game.stats().memory,
      };
    },
    i % 2 === 1,
  );
  console.log(
    `crossing ${i + 1}: worst ${result.worst.toFixed(1)} ms, p99 ${result.p99.toFixed(1)} ms,`,
    `${result.over33} of ${result.frames} frames over 33 ms, missing chunks ${result.missing},`,
    `${result.memory.toFixed(0)} MB`,
  );
}
await browser.close();
