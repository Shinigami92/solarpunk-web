// @ts-expect-error The project has no types for Node.
import process from 'node:process';
/** node lab/towers/shoot.ts <label> [view,view,...] [dusk] saves .screenshots/towers-<label>-<view>.png */
import { chromium } from 'playwright-core';

const [label = 'shot', only, dusk = '0'] = process.argv.slice(2);
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const problems = new Set<string>();
page.on('console', (message) => {
  if (['error', 'warning'].includes(message.type())) problems.add(message.text().slice(0, 500));
});
page.on('pageerror', (error) => problems.add(error.stack?.slice(0, 800) ?? error.message));
await page.goto(`http://127.0.0.1:47935/solarpunk-web/lab/towers/index.html?dusk=${dusk}`);
try {
  await page.waitForFunction(() => window.towerLab !== undefined, undefined, { timeout: 60000 });
  const names = await page.evaluate(() => window.towerLab!.views());
  for (const name of only ? only.split(',') : names) {
    const stats = await page.evaluate((view) => window.towerLab!.view(view), name);
    await page.waitForTimeout(500);
    await page.screenshot({ path: `.screenshots/towers-${label}-${name}.png` });
    console.log(name, stats);
  }
} catch (error) {
  console.log(String(error).slice(0, 400));
}
console.log([...problems].slice(0, 6));
await browser.close();
