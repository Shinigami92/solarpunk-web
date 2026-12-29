/**
 * Plays all lessons like a new player, with real keys. Only the long ways in between are skipped.
 *
 * node scripts/lessons.ts [--port=47920]
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const port = process.argv.find((arg) => arg.startsWith('--port='))?.slice(7) ?? '47920';
mkdirSync('.screenshots', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
await page.routeWebSocket(/.*/, () => {});
const problems: string[] = [];
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(m.text()));
page.on('pageerror', (error) => problems.push(error.message));
await page.goto(`http://127.0.0.1:${port}/solarpunk-web/?debug&lessons`);
await page.waitForFunction(() => window.debugGame !== undefined, undefined, { timeout: 60000 });
await page.getByRole('button', { name: 'Start exploring' }).click();

let failed = false;
const { keyboard } = page;
const current = () => page.evaluate(() => window.debugGame!.lessons().current);
const rest = (ms: number) => page.waitForTimeout(ms);
const press = (key: string) => keyboard.press(key, { delay: 40 });

/** Repeats something until the lesson is over. */
async function lesson(id: string, act: () => Promise<unknown>, seconds = 25): Promise<void> {
  await rest(250);
  await page.screenshot({ path: `.screenshots/lesson-${id}.png` });
  const end = Date.now() + seconds * 1000;
  while ((await current()) === id && Date.now() < end) {
    await act();
    await rest(50);
  }
  const passed = (await current()) !== id;
  console.log(passed ? 'ok  ' : 'FAIL', id);
  failed ||= !passed;
}

/** Looks at the goal and returns how far away it is. */
const face = (pitch = 0): Promise<number> =>
  page.evaluate((up) => {
    const { position } = window.debugGame!.state();
    const { goal } = window.debugGame!.lessons();
    if (!goal) return Infinity;
    window.debugGame!.look(Math.atan2(position.x - goal.x, position.z - goal.z), up);
    return Math.hypot(position.x - goal.x, position.z - goal.z);
  }, pitch);

/** Skips the way, but not the last steps. */
const near = (gap: number): Promise<void> =>
  page.evaluate(async (away) => {
    const { goal } = window.debugGame!.lessons();
    if (goal) window.debugGame!.teleport(goal.x + away, goal.z, 0.3);
    await window.debugGame!.settle();
  }, gap);

let turned = 0;
await lesson('look', () =>
  page.evaluate((i) => window.debugGame!.look(2.72 + Math.sin(i / 4) * 0.7), turned++),
);
await keyboard.down('w');
await lesson('walk', face);
await keyboard.down('Shift');
await lesson('run', async () => {
  await face();
  await press('Space');
});
await keyboard.up('Shift');
await lesson('seed', face);
await lesson('plant', async () => {
  if ((await face()) < 2) await press('e');
});
await press('b');
await lesson('ride', face);
await keyboard.up('w');
await lesson('map', async () => {
  await press('m');
  await rest(300);
  await press('m');
});
await near(6);
await keyboard.down('w');
await lesson('next', face);
await keyboard.up('w');
await near(1.5);
await lesson('tower', async () => {
  await face();
  await press('e');
  await rest(200);
});
await near(0);
await rest(200);
await press('e');
await lesson('lift', () => rest(100));
await keyboard.down('Shift');
await keyboard.down('w');
await lesson('fly', async () => {
  await face();
  const { mode, grounded } = await page.evaluate(() => window.debugGame!.state());
  if (mode !== 'glide' && !grounded) await press('Space');
  else if (mode !== 'glide') await rest(100);
});
await lesson('dive', () => face(-0.7));
// The picture of the next lesson takes a moment, and the ground comes closer.
await face(0.45);
await lesson('climb', () => face(0.45));
await page.screenshot({ path: '.screenshots/lesson-ring.png' });
console.log(problems.length === 0 ? 'ok  ' : 'FAIL', 'no console problems');
if (problems.length > 0) console.log([...new Set(problems)].slice(0, 6));
await browser.close();
if (failed || problems.length > 0) process.exitCode = 1;
