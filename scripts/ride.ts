/**
 * Takes a tram to the next stop like a player, with real keys: waits, walks in, rides and gets off.
 *
 * node scripts/ride.ts [--port=47920]
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const FROM = 'Spire Quarter';
const port = process.argv.find((arg) => arg.startsWith('--port='))?.slice(7) ?? '47920';
mkdirSync('.screenshots', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
await page.routeWebSocket(/.*/, () => {});
const problems: string[] = [];
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(m.text()));
page.on('pageerror', (error) => problems.push(error.message));
await page.goto(`http://127.0.0.1:${port}/solarpunk-web/?debug`);
await page.waitForFunction(() => window.debugGame !== undefined, undefined, { timeout: 60000 });
await page.getByRole('button', { name: 'Start exploring' }).click();

let failed = false;
const check = (name: string, ok: boolean, note: unknown = ''): void => {
  console.log(ok ? 'ok  ' : 'FAIL', name, note);
  failed ||= !ok;
};
const shot = (name: string) => page.screenshot({ path: `.screenshots/ride-${name}.png` });
const look = () =>
  page.evaluate(() => {
    const { inside, prompt, tram } = window.debugGame!.ride();
    const { position, mode } = window.debugGame!.state();
    return { inside, prompt: prompt ?? '', doors: tram?.doors ?? 0, position, mode };
  });
type State = Awaited<ReturnType<typeof look>>;
async function until(test: (state: State) => boolean, seconds: number): Promise<State> {
  const end = Date.now() + seconds * 1000;
  let state = await look();
  while (!test(state) && Date.now() < end) {
    await page.waitForTimeout(100);
    state = await look();
  }
  return state;
}
/** Walks straight ahead until something is true. */
async function walk(test: (state: State) => boolean, seconds: number): Promise<State> {
  await page.keyboard.down('w');
  const state = await until(test, seconds);
  await page.keyboard.up('w');
  return state;
}
/** Turns towards the track (1) or away from it (-1). */
const turn = (name: string, way: number) =>
  page.evaluate(
    ([stop, side]) => {
      const { angle } = window.debugGame!.stations().find((s) => s.name === stop)!;
      window.debugGame!.look(Math.atan2(-Math.cos(angle) * side, -Math.sin(angle) * side), 0);
    },
    [name, way] as const,
  );

const stand = () =>
  page.evaluate(async (stop) => {
    const game = window.debugGame!;
    const { x, z, angle, edge } = game.stations().find((s) => s.name === stop)!;
    const away = edge[Math.floor(edge.length / 2)]! - 0.9;
    game.teleport(x + Math.cos(angle) * away, z + Math.sin(angle) * away, 0.6);
    await game.settle();
  }, FROM);
await stand();
await turn(FROM, 1);
await page.waitForTimeout(600);
check('a dead line is explained at the stop', (await look()).prompt.length > 0);
await page.evaluate(() => window.debugGame!.solve('tram'));
const start = Date.now();
const came = await until(({ prompt }) => prompt.includes('Walk in'), 110);
check(
  'a tram comes',
  came.prompt.includes('Walk in'),
  `${Math.round((Date.now() - start) / 1000)} s`,
);
await shot('stop');
const first = came.position;
const boarded = await walk(({ inside }) => inside, 6);
check('the player walks in', boarded.inside, boarded.prompt);
await until(({ doors }) => doors < 0.05, 30);
await page.waitForTimeout(4000);
await shot('inside');
const arrived = await until(({ doors, inside }) => doors > 0.95 || !inside, 80);
check('it reaches the next stop with the player inside', arrived.inside && arrived.doors > 0.95);
const way = Math.hypot(arrived.position.x - first.x, arrived.position.z - first.z);
check('the way is long enough', way > 100, `${Math.round(way)} m`);
const here = await page.evaluate(({ x, z }) => {
  const near = window.debugGame!.stations().map((s) => ({ s, d: Math.hypot(s.x - x, s.z - z) }));
  return near.toSorted((a, b) => a.d - b.d)[0]!.s.name;
}, arrived.position);
await turn(here, -1);
const left = await walk(({ inside }) => !inside, 6);
await page.waitForTimeout(500);
await shot('out');
check('the player gets off', !left.inside, here);
check('no problems in the console', problems.length === 0, problems.slice(0, 5));
await browser.close();
process.exit(failed ? 1 : 0);
