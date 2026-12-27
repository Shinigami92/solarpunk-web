/** node lab/life/measure.mjs "<query>" ex,ey,ez,tx,ty,tz,fov ... prints what each part of the life costs at 1440p. */
import { chromium } from 'playwright-core';

const [query = '', ...views] = process.argv.slice(2);
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const kill = setTimeout(() => void browser.close(), 58000);
try {
  const page = await browser.newPage({ viewport: { width: 2560, height: 1440 } });
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`http://127.0.0.1:47920/solarpunk-web/lab/life/index.html?${query}`);
  await page.waitForFunction(() => window.lifeLab !== undefined, undefined, { timeout: 45000 });
  for (const view of views) {
    const v = view.split(',').map(Number);
    await page.evaluate((n) => window.lifeLab.look(n.slice(0, 3), n.slice(3, 6), n[6]), v);
    await page.waitForTimeout(1500);
    // Every state is measured several times in turns, because other programs use the GPU as well.
    const states = ['all', 'none', 'no people'];
    const results = Object.fromEntries(states.map((name) => [name, []]));
    for (let round = 0; round < 4; round++) {
      for (const name of states) {
        await page.evaluate((state) => {
          const { group } = window.lifeLab.life;
          group.visible = state !== 'none';
          group.children[0].visible = state !== 'no people';
        }, name);
        await page.waitForTimeout(900);
        results[name].push(await page.evaluate(() => window.lifeLab.stats()));
      }
    }
    console.log(view);
    for (const [name, list] of Object.entries(results)) {
      const best = (key) => Math.min(...list.map((entry) => entry[key]));
      console.log(
        `  ${name}: gpu ${best('gpu')} ms, cpu ${best('cpu')} ms, calls ${best('calls')}, triangles ${best('triangles')}`,
        list.map(({ gpu }) => gpu).join(' '),
      );
    }
  }
} catch (error) {
  console.log(String(error).slice(0, 500));
}
clearTimeout(kill);
await browser.close();
