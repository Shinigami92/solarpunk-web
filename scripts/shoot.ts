/**
 * Takes screenshots of the running game from fixed viewpoints and prints the measurements.
 *
 * node scripts/shoot.ts <label> [view,view,...] [--size=1600x900] [--port=47920] [--query=a=1]
 *   [--dusk=1] [--run="debugGame.solve()"] [--wait=1200]
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const args = process.argv.slice(2);
const option = (name: string, fallback: string): string =>
  args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const [label = 'shot', only] = args.filter((arg) => !arg.startsWith('--'));
const [width = 1600, height = 900] = option('size', '1600x900').split('x').map(Number);
const url = `http://127.0.0.1:${option('port', '47920')}/solarpunk-web/?debug&${option('query', '')}`;

mkdirSync('.screenshots', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width, height } });
// Without live updates from Vite, changes to other files can't reload the page meanwhile.
await page.routeWebSocket(/.*/, () => {});
const problems: string[] = [];
page.on('console', (message) => {
  if (['error', 'warning'].includes(message.type())) problems.push(message.text().slice(0, 600));
});
page.on('pageerror', (error) => problems.push(error.stack?.slice(0, 600) ?? error.message));
page.on('request', (request) => {
  const { origin, protocol } = new URL(request.url());
  if (protocol.startsWith('http') && origin !== new URL(url).origin)
    problems.push(`foreign request: ${request.url()}`);
});

const started = performance.now();
await page.goto(url);
try {
  await page.waitForFunction(() => window.debugGame !== undefined, undefined, { timeout: 90000 });
} catch {
  await page.screenshot({ path: `.screenshots/${label}-failed.png` });
  console.log(await page.locator('body').innerText(), problems);
  await browser.close();
  process.exit(1);
}
console.log(`ready after ${Math.round(performance.now() - started)} ms`);
await page.locator('button').first().click();
const dusk = Number(option('dusk', '0'));
if (dusk > 0) await page.evaluate((value) => window.debugGame!.dusk(value), dusk);
const views = only?.split(',') ?? (await page.evaluate(() => window.debugGame!.views()));
for (const view of views) {
  await page.evaluate((name) => window.debugGame!.view(name), view);
  const settled = await page.evaluate(() => window.debugGame!.settle());
  const run = option('run', '');
  if (run) await page.evaluate(run);
  await page.waitForTimeout(Number(option('wait', '1200')));
  const stats = await page.evaluate(() => window.debugGame!.stats());
  await page.screenshot({ path: `.screenshots/${label}-${view}.png` });
  console.log(
    view.padEnd(10),
    `${stats.fps.toFixed(0)} fps`,
    `worst ${stats.worstFrame.toFixed(1)} ms`,
    `gpu ${stats.gpuTime?.toFixed(2)} ms`,
    `${stats.drawCalls} calls`,
    `${(stats.triangles / 1e6).toFixed(2)} M triangles`,
    `${stats.memory.toFixed(0)} MB`,
    settled ? '' : 'NOT SETTLED',
  );
}
console.log(problems.length > 0 ? [...new Set(problems)].slice(0, 8) : 'no console problems');
await browser.close();
