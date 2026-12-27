/** node lab/life/shoot.mjs <label> "<query>" "name:ex,ey,ez,tx,ty,tz,fov" ... saves .screenshots/life-<label>-<name>.png */
import { chromium } from 'playwright-core';

const [label = 'shot', query = '', ...views] = process.argv.slice(2);
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
await page.routeWebSocket(/.*/, () => {});
const problems = new Set();
page.on('console', (message) => {
  if (['error', 'warning'].includes(message.type())) problems.add(message.text().slice(0, 900));
});
page.on('pageerror', (error) => problems.add(error.stack?.slice(0, 900) ?? error.message));
const kill = setTimeout(() => void browser.close(), 58000);
try {
  await page.goto(`http://127.0.0.1:47920/solarpunk-web/lab/life/index.html?${query}`);
  await page.waitForFunction(() => window.lifeLab !== undefined, undefined, { timeout: 45000 });
  for (const view of views) {
    const [name = '', numbers = ''] = view.split(':');
    const v = numbers.split(',').map(Number);
    // A name like tram@0 follows the vehicle with this index.
    const index = name.split('@')[1];
    if (index !== undefined) {
      await page.evaluate(
        ([i, n]) => window.lifeLab.follow(i, n.slice(0, 3), n.slice(3, 6), n[6]),
        [Number(index), v],
      );
    } else await page.evaluate((n) => window.lifeLab.look(n.slice(0, 3), n.slice(3, 6), n[6]), v);
    await page.waitForTimeout(Number(process.env.WAIT ?? 900));
    console.log(name, await page.evaluate(() => window.lifeLab.stats()));
    await page.screenshot({ path: `.screenshots/life-${label}-${name}.png` });
  }
} catch (error) {
  console.log(String(error).slice(0, 500));
}
console.log([...problems].slice(0, 6));
clearTimeout(kill);
await browser.close();
