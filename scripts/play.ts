/**
 * Plays the game from a fresh start to the finale and checks that progress survives a reload.
 * It jumps between the goals, but walks onto seeds and uses controls with real key presses.
 *
 * node scripts/play.ts [--port=47920]
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { LIGHT_LEVELS } from '../src/gameplay/gardens.ts';
import { analyse } from '../src/gameplay/light.ts';
import { LIGHT_GARDENS } from '../src/world/plan/layout.ts';
import { SPACING } from '../src/world/sites/light.ts';

const port = process.argv.find((arg) => arg.startsWith('--port='))?.slice(7) ?? '47920';
const url = `http://127.0.0.1:${port}/solarpunk-web/?debug`;
mkdirSync('.screenshots', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
// Without live updates from Vite, changes to other files can't reload the page meanwhile.
await page.routeWebSocket(/.*/, () => {});
const problems: string[] = [];
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(m.text()));
page.on('pageerror', (error) => problems.push(error.message));

const failures: string[] = [];
const check = (name: string, passed: boolean): void => {
  console.log(passed ? 'ok  ' : 'FAIL', name);
  if (!passed) failures.push(name);
};
const progress = () => page.evaluate(() => window.debugGame!.progress());
const load = async (): Promise<void> => {
  await page.goto(url);
  await page.waitForFunction(() => window.debugGame !== undefined, undefined, { timeout: 60000 });
};
const shot = (name: string) => page.screenshot({ path: `.screenshots/play-${name}.png` });

/** Waits for rendered frames, so that a busy computer doesn't make the checks fail. */
const frames = (count: number): Promise<void> =>
  page.evaluate(async (wanted) => {
    for (let i = 0; i < wanted; i++) await new Promise((done) => requestAnimationFrame(done));
  }, count);

/** Goes next to a control and presses the key, then waits until the game has seen it. */
const use = async (id: string): Promise<void> => {
  await page.evaluate((wanted) => {
    const control = window.debugGame!.goals().controls.find((c) => c.id === wanted)!;
    window.debugGame!.teleport(control.x + 0.9, control.z + 0.4);
  }, id);
  await frames(4);
  await page.keyboard.press('KeyE', { delay: 30 });
  await frames(4);
};

await load();
await shot('0-title');
await page.getByRole('button', { name: 'Start exploring' }).click();
await page.waitForTimeout(400);
const before = await page.evaluate(() => window.debugGame!.state().position);
await page.keyboard.down('KeyW');
await frames(45);
await page.keyboard.up('KeyW');
const after = await page.evaluate(() => window.debugGame!.state().position);
check('walking with the keyboard', Math.hypot(after.x - before.x, after.z - before.z) > 1.5);

const { seeds, hearts, vine } = await page.evaluate(() => window.debugGame!.goals());
const street = seeds.filter(({ place }) => place === 'street').slice(0, 3);
for (const seed of street) {
  await page.evaluate(({ x, z }) => {
    window.debugGame!.teleport(x + 5, z);
    window.debugGame!.look(Math.PI / 2);
  }, seed);
  await page.keyboard.down('KeyW');
  // On a busy computer the walk takes longer.
  const wanted = street.indexOf(seed) + 1;
  await page
    .waitForFunction((n) => window.debugGame!.progress().seeds.length >= n, wanted, {
      timeout: 4000,
    })
    .catch(() => {});
  await page.keyboard.up('KeyW');
}
check('collecting seeds by walking', (await progress()).seeds.length >= 3);

const heart = hearts.find(({ district }) => district === 'centre')!;
await page.evaluate(({ x, z }) => window.debugGame!.teleport(x + 1.4, z + 0.6), heart);
await page.waitForTimeout(150);
await shot('1-heart');
await page.keyboard.press('KeyE', { delay: 30 });
await page.waitForTimeout(1600);
await shot('2-bloom');
check('planting a seed', (await progress()).hearts.length === 1);

await page.keyboard.press('KeyM');
await page.waitForTimeout(700);
await shot('3-map');
check('opening the map', await page.getByRole('img', { name: 'Map of the city' }).isVisible());
await page.keyboard.press('KeyM');
check('closing the map with the same key', await page.locator('.hud').isVisible());

// The first level of the first light garden, with the shortest solution
const [garden] = LIGHT_GARDENS;
const level = LIGHT_LEVELS[0]!.levels[0]!;
const [wanted] = analyse(level).solutions;
const mirrors = level.pieces.filter((piece) => piece.kind === 'mirror');
const positions = mirrors.map(({ turn }) => turn);
for (const [i, { x, z, link }] of mirrors.entries()) {
  if (positions[i] === wanted![i]) continue;
  mirrors.forEach((other, j) => {
    if (j === i || (link !== undefined && other.link === link)) positions[j] = 1 - positions[j]!;
  });
  const middle = (level.size - 1) / 2;
  const spot = [garden.x + (x - middle) * SPACING, garden.z + (z - middle) * SPACING + 1.2];
  await page.evaluate(([px, pz]) => {
    window.debugGame!.teleport(px!, pz!, 0.5);
    window.debugGame!.look(0);
  }, spot);
  await frames(6);
  await page.keyboard.press('KeyE', { delay: 30 });
  await frames(6);
}
await shot('3b-light-garden');
await page.keyboard.press('KeyK');
await page.getByRole('button', { name: /^Long wings/ }).click();
// The first click chooses a bud, unless it is chosen already. The next one learns.
const learned = page.getByRole('button', { name: 'Long wings, learned' });
if (!(await learned.isVisible())) await page.getByRole('button', { name: /^Learn for/ }).click();
check('a light garden gives a crystal, and it buys a skill', await learned.isVisible());
await shot('3c-skills');
await page.keyboard.press('KeyK');

// Each mirror also turns the one before it, so the last one comes first.
for (const [mirror, turns] of [
  [3, 2],
  [2, 3],
  [1, 2],
  [0, 3],
])
  for (let i = 0; i < turns!; i++) await use(`solar-${mirror}`);
await shot('4-solar');
check('solar array', (await progress()).sites.includes('solar'));
for (const id of ['wind-0', 'wind-0', 'wind-1', 'wind-1', 'wind-1', 'wind-2']) await use(id);
check('wind turbine', (await progress()).sites.includes('wind'));
// Seven pours: open one basin, then choose where its water runs.
for (const basin of '01122012011220'.split('')) await use(`water-${basin}`);
check('water channel', (await progress()).sites.includes('water'));
// Eight moves: pull a wagon onto the turntable, then push it onto another track.
for (const track of '0301303013230303'.split('')) await use(`tram-${track}`);
check('tram stop', (await progress()).sites.includes('tram'));
const ground = await page.evaluate(() => window.debugGame!.state().position.y);
for (const { x, y, z } of vine) {
  await page.evaluate(([px, py, pz]) => window.debugGame!.place(px!, py!, pz!), [x, y, z]);
  await frames(6);
}
const end = await progress();
check('rooftop garden', end.sites.includes('garden'));
check('finale', end.finale && Number.isFinite(ground));
await page.waitForTimeout(500);
await shot('5-finale');

await page.evaluate(() => window.debugGame!.press('pause'));
await page.waitForTimeout(200);
check('pause menu', await page.getByRole('heading', { name: 'Paused' }).isVisible());
await shot('6-pause');
await load();
const restored = await progress();
check(
  'progress after a reload',
  restored.sites.length === 5 && restored.finale && restored.hearts.length === 1,
);
check(
  'the start screen offers to continue',
  await page.getByRole('button', { name: 'Continue' }).isVisible(),
);

await page.getByRole('button', { name: 'Continue' }).click();
await page.keyboard.press('Escape');
await page.getByRole('button', { name: 'Start over' }).click();
await page.evaluate(() => (document.title = 'the same page'));
await page.getByRole('button', { name: 'Yes, start over' }).click();
await page.locator('.lesson').waitFor();
const again = await progress();
const things = [again.seeds, again.hearts, again.sites, again.drops].flat().length;
check('starting over leaves nothing behind', things === 0 && !again.finale);
check('starting over does not load the page', (await page.title()) === 'the same page');
await page.waitForTimeout(2900);
await shot('7-start-over');
check('no console problems', problems.length === 0);
if (problems.length > 0) console.log([...new Set(problems)].slice(0, 6));
await browser.close();
if (failures.length > 0) process.exitCode = 1;
