/**
 * Takes pictures of the lab: node lab/architecture/shoot.mjs <label> "name=query" ...
 */
import { chromium } from 'playwright-core';

const [label = 'shot', ...views] = process.argv.slice(2);
const base = 'http://127.0.0.1:47931/solarpunk-web/lab/architecture/index.html';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
for (const view of views) {
  const [name] = view.split('?');
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('console', (message) => {
    if (message.type() !== 'debug') console.log(name, message.text().slice(0, 300));
  });
  page.on('pageerror', (error) => console.log(name, error.stack?.slice(0, 500)));
  await page.goto(`${base}?${view.slice(name.length + 1)}`);
  await page.waitForFunction(() => document.title === 'ready', undefined, { timeout: 60000 });
  await page.screenshot({ path: `.screenshots/architecture-${label}-${name}.png` });
  await page.close();
}
await browser.close();
