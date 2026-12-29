import { Vector3 } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { peakOf } from '../src/audio/dsp.ts';
import { renderRain } from '../src/audio/rain.ts';
import { motifIn, MOTIFS, type MotifId, type Subjects } from '../src/gameplay/postcards.ts';
import { Weather, WEATHER_PHASES, type WeatherPhase } from '../src/gameplay/weather.ts';
import { BOW_ANGLE, bowMiddle, bowPlaces } from '../src/rendering/weather/rainbow.ts';
import { Random } from '../src/world/random.ts';

const STEP = 1 / 20;
const NUMBERS = ['overcast', 'shade', 'rain', 'wet', 'puddles', 'rainbow', 'fresh'] as const;
const open = { open: true, hold: false };
const closed = { open: false, hold: false };

function run(weather: Weather, seconds: number, moment = open, each?: () => void): void {
  for (let t = 0; t < seconds; t += STEP) {
    weather.update(STEP, moment);
    each?.();
  }
}

/** Runs until a phase begins and returns the seconds until then. */
function until(weather: Weather, phase: WeatherPhase, most = 3000): number {
  let seconds = 0;
  while (weather.phase !== phase && seconds < most) {
    weather.update(STEP, open);
    seconds += STEP;
  }
  expect(weather.phase).toBe(phase);
  return seconds;
}

describe('a summer shower', () => {
  it('comes after eight minutes, and then every ten to fifteen', () => {
    for (let seed = 0; seed < 8; seed++) {
      const weather = new Weather(seed);
      const first = until(weather, 'clouds');
      expect(first).toBeGreaterThan(8 * 60 - 1);
      expect(first).toBeLessThan(9 * 60);
      until(weather, 'dry');
      const pause = until(weather, 'clouds');
      expect(pause).toBeGreaterThan(10 * 60 - 1);
      expect(pause).toBeLessThan(15 * 60 + 30);
    }
  });

  it('has clouds for 40 s, rain for 70 to 100 s, a rainbow for about a minute, and dries', () => {
    const weather = new Weather(3);
    until(weather, 'clouds');
    const clouds = until(weather, 'rain');
    expect(clouds).toBeGreaterThan(36);
    expect(clouds).toBeLessThan(44);
    const rain = until(weather, 'sun');
    expect(rain).toBeGreaterThan(69);
    expect(rain).toBeLessThan(101);
    expect(weather.wet).toBe(1);
    expect(weather.puddles).toBeGreaterThan(0.9);
    let bow = 0;
    let soaked = 0;
    let drops = 0;
    run(weather, 400, open, () => {
      if (weather.rainbow > 0.5) bow += STEP;
      if (weather.rainbow > 0.2 && weather.rain > 0.1) drops += STEP;
      if (weather.wet > 0) soaked += STEP;
    });
    expect(bow).toBeGreaterThan(50);
    expect(bow).toBeLessThan(75);
    // The last drops fall in the sun, below the rainbow.
    expect(drops).toBeGreaterThan(8);
    expect(soaked).toBeGreaterThan(120);
    expect(soaked).toBeLessThan(190);
    expect(weather.clear).toBe(true);
  });

  it('never jumps and stays between 0 and 1', () => {
    const weather = new Weather(11);
    run(weather, 470);
    let before = NUMBERS.map((name) => weather[name]);
    let turn = 0;
    // The good moment comes and goes in the middle of everything.
    run(weather, 2400, open, () => {
      weather.update(STEP, turn++ % 1700 < 1200 ? open : closed);
      const now = NUMBERS.map((name) => weather[name]);
      now.forEach((value, i) => {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(1);
        expect(Math.abs(value - before[i]!)).toBeLessThan(0.06);
      });
      before = now;
    });
  });

  it('waits for a good moment and turns back when it is over', () => {
    const weather = new Weather(5);
    run(weather, 1500, closed);
    expect(weather.phase).toBe('dry');
    run(weather, 11);
    expect(weather.phase).toBe('dry');
    run(weather, 20);
    expect(weather.phase).toBe('clouds');
    const { overcast } = weather;
    run(weather, 1, closed);
    expect(weather.phase).toBe('dry');
    expect(weather.leaving).toBe(false);
    expect(weather.overcast).toBeLessThan(overcast);
    run(weather, 60, closed);
    expect(weather.clear).toBe(true);
    // The next one doesn't come right away.
    run(weather, 500);
    expect(weather.phase).toBe('dry');
  });

  it('ends early when a riddle begins, and still shows its rainbow', () => {
    const weather = new Weather(6);
    weather.jump('rain');
    run(weather, 5);
    expect(weather.phase).toBe('rain');
    run(weather, 1, closed);
    expect(weather.phase).toBe('sun');
    run(weather, 25, closed);
    expect(weather.rainbow).toBe(1);
  });

  it('waits while somebody takes a picture, but never begins then', () => {
    const weather = new Weather(7);
    weather.jump('sun');
    const { overcast, rain, time } = weather;
    run(weather, 300, { open: false, hold: true });
    expect(weather).toMatchObject({ phase: 'sun', overcast, rain, time, rainbow: 1 });
    const dry = new Weather(7);
    run(dry, 2000, { open: false, hold: true });
    expect(dry.phase).toBe('dry');
  });

  it('leaves the finale alone', () => {
    const weather = new Weather(12);
    until(weather, 'clouds');
    run(weather, 20);
    weather.rest(240);
    run(weather, 60);
    expect(weather.clear).toBe(true);
    run(weather, 170);
    expect(weather.phase).toBe('dry');
  });

  it('can be switched off at any time', () => {
    const weather = new Weather(8);
    weather.enabled = false;
    run(weather, 4000);
    expect(weather.clear).toBe(true);
    weather.enabled = true;
    weather.jump('rain');
    weather.enabled = false;
    run(weather, 420);
    expect(weather.clear).toBe(true);
  });

  it('can be shown in each phase, and forgotten', () => {
    for (const phase of WEATHER_PHASES) {
      const weather = new Weather(9);
      weather.jump(phase);
      expect(weather.phase).toBe(phase);
      run(weather, 0.2);
      expect(weather.phase).toBe(phase);
      weather.reset();
      expect(weather.clear).toBe(true);
      run(weather, 470);
      expect(weather.phase).toBe('dry');
    }
  });
});

describe('the rainbow', () => {
  const sun = new Vector3(-0.835, 0.479, -0.267).normalize();
  const eye = { x: 10, y: 5, z: -20 };

  it('stands opposite to the sun, higher when the sun is low', () => {
    const middle = bowMiddle(sun);
    expect(middle.length()).toBeCloseTo(1);
    // The same line on the map, but on the other side of the sky.
    expect(middle.x * sun.z - middle.z * sun.x).toBeCloseTo(0);
    expect(middle.x * sun.x + middle.z * sun.z).toBeLessThan(0);
    const places = bowPlaces(sun, eye);
    for (const { x, y, z } of places) {
      const way = new Vector3(x - eye.x, y - eye.y, z - eye.z);
      expect(way.angleTo(middle)).toBeCloseTo(BOW_ANGLE);
      expect(way.y).toBeGreaterThan(0);
    }
    const low = new Vector3(-0.95, 0.1, -0.3).normalize();
    expect(bowPlaces(low, eye)[0]!.y).toBeGreaterThan(places[0]!.y);
  });

  it('makes a postcard with the sun in the back and a free view', () => {
    const none = Object.fromEntries(MOTIFS.map(({ id }) => [id, () => []]));
    const subjects = { ...none, rainbow: () => bowPlaces(sun, eye) } as unknown as Subjects;
    const top = bowPlaces(sun, eye)[0]!;
    const yaw = Math.atan2(eye.x - top.x, eye.z - top.z);
    const shot = { ...eye, yaw, pitch: 0.1, fov: 1.2, aspect: 16 / 9, dusk: 0 };
    const find = (turn: number, wall: number | null): MotifId | undefined =>
      motifIn({ ...shot, yaw: yaw + turn }, subjects, new Set(), () => wall)?.id;
    expect(find(0, null)).toBe('rainbow');
    expect(find(0.4, null)).toBe('rainbow');
    expect(find(Math.PI, null)).toBeUndefined();
    expect(find(0, 60)).toBeUndefined();
  });
});

describe('the sound of rain', () => {
  it('is clean, always the same, repeats without a seam and is done in small pieces', () => {
    const steps = renderRain(new Random(1));
    let result = steps.next();
    let count = 0;
    while (!result.done) {
      result = steps.next();
      count++;
    }
    const data = result.value;
    expect(count).toBeGreaterThan(8);
    expect(peakOf(data)).toBeCloseTo(0.7);
    expect(data.byteLength).toBeLessThan(0.6e6);
    const power = (from: number, to: number): number =>
      Math.sqrt(data.slice(from, to).reduce((sum, value) => sum + value * value, 0) / (to - from));
    const all = power(0, data.length);
    expect(all).toBeGreaterThan(0.02);
    // No second is much louder than the others, and the end meets the beginning.
    for (let i = 0; i < 5; i++) {
      const second = power(i * 24000, (i + 1) * 24000);
      expect(second / all).toBeGreaterThan(0.75);
      expect(second / all).toBeLessThan(1.3);
    }
    expect(Math.abs(data[0]! - data.at(-1)!)).toBeLessThan(0.3);
    const again = renderRain(new Random(1));
    let other = again.next();
    while (!other.done) other = again.next();
    expect(other.value.slice(0, 200)).toEqual(data.slice(0, 200));
  });
});
