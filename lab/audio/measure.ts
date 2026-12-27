// @ts-nocheck: this runs in Node, and the project has no types for it.
/**
 * Renders the sounds of the lab page offline and prints the measurements.
 *
 * node lab/audio/measure.ts [label] [--only=live,shots,scenes,buffers,tuning] [--seconds=60] [--match=regex]
 *   [--port=47934]
 */
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const args = process.argv.slice(2);
const option = (name: string, fallback: string): string =>
  args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const label = args.find((arg) => !arg.startsWith('--')) ?? 'audio';
const only = option('only', 'shots,scenes,buffers,tuning').split(',');
const seconds = Number(option('seconds', '60'));
const match = new RegExp(option('match', '.'));

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage();
page.on('pageerror', (error) => console.log('ERROR', error.stack?.slice(0, 500)));
page.on('console', (message) => {
  if (['error', 'warning'].includes(message.type())) console.log(message.text().slice(0, 300));
});
await page.goto(`http://127.0.0.1:${option('port', '47934')}/solarpunk-web/lab/audio/index.html`);
await page.waitForFunction(() => window.audioLab !== undefined);
console.log('prepare', await page.evaluate(() => window.audioLab.prepare()));

const save = async (
  name: string,
  names: string[],
  columns: number,
  width: number,
  height: number,
) => {
  if (names.length === 0) return;
  const url = await page.evaluate(
    (a) => window.audioLab.sheet(a.names, a.columns, a.width, a.height),
    { names, columns, width, height },
  );
  writeFileSync(`.screenshots/${label}-${name}.png`, Buffer.from(url.split(',')[1]!, 'base64'));
};

const profile = async (name: string): Promise<void> => {
  const steps = await page.evaluate((n) => window.audioLab.profile(n), name);
  console.log('    level/centre by half seconds:', steps.join(' '));
};

type Row = Record<string, unknown>;
const number = (row: Row, key: string, digits = 0): string => Number(row[key]).toFixed(digits);
function print(name: string, row: Row): void {
  console.log(
    name.padEnd(20),
    `pk ${number(row, 'peak', 1).padStart(6)}`,
    `rms ${number(row, 'rms', 1).padStart(6)}`,
    `loud ${number(row, 'loudness', 1).padStart(6)}`,
    `range ${number(row, 'quiet', 0)}..${number(row, 'loud', 0)}`.padEnd(16),
    `dc ${number(row, 'offset', 5)}`,
    `ends ${number(row, 'start')}/${number(row, 'end')}`.padEnd(15),
    `jump ${number(row, 'jump', 1).padStart(5)}@${number(row, 'jumpAt', 2)}`,
    `cen ${number(row, 'centroid').padStart(5)}±${number(row, 'spread').padEnd(5)}`,
    `att ${number(row, 'attack', 3)}`,
    `-20 ${number(row, 'fall20', 2)} -40 ${number(row, 'fall40', 2)}`,
    `corr ${number(row, 'width', 2)}`,
    row['load'] === undefined
      ? ''
      : `load ${(Number(row['load']) * 100).toFixed(1)}% v${String(row['voices'])}`,
  );
  if (row['layers']) {
    const { notesPerSecond, inChord, strongInChord, chords, layers } = row;
    console.log('   ', JSON.stringify({ notesPerSecond, inChord, strongInChord, chords, layers }));
  }
}

if (only.includes('live')) console.log(await page.evaluate(() => window.audioLab.live(18)));
if (only.includes('tuning')) {
  console.log(
    'tuning in cents',
    JSON.stringify(await page.evaluate(() => window.audioLab.tuning())),
  );
}
if (only.includes('buffers')) {
  const reports = await page.evaluate(() => window.audioLab.buffers());
  const names = Object.keys(reports).filter((name) => match.test(name));
  for (const name of names) print(name, { ...reports[name] });
  await save(
    'buffers',
    names.map((name) => `buffer-${name}`),
    6,
    250,
    150,
  );
}
if (only.includes('shots')) {
  const all = await page.evaluate(() => window.audioLab.shots);
  const names = all.filter((name) => match.test(name));
  for (const name of names) {
    print(name, { ...(await page.evaluate((n) => window.audioLab.shot(n), name)) });
    if (/plant|solved|finale|bloomFull|splash/.test(name)) await profile(name);
  }
  await save('shots', names, 5, 300, 150);
}
if (only.includes('scenes')) {
  const all = await page.evaluate(() => window.audioLab.scenes);
  const names = all.filter((name) => match.test(name));
  for (const name of names) {
    const length = name.startsWith('music') ? seconds : 20;
    print(
      name,
      await page.evaluate((a) => window.audioLab.scene(a.name, a.length), { name, length }),
    );
    if (/wakes|tram|plant/.test(name)) await profile(name);
  }
  await save(
    'music',
    names.filter((name) => name.startsWith('music')),
    1,
    1500,
    230,
  );
  await save(
    'solo',
    names.filter((name) => name.startsWith('solo')),
    1,
    1500,
    180,
  );
  await save(
    'places',
    names.filter((name) => !/^(music|solo)/.test(name)),
    3,
    480,
    170,
  );
}
await browser.close();
