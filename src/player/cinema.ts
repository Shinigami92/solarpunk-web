import type { PerspectiveCamera } from 'three/webgpu';
import { clamp, lerp, smoothstep } from '../world/random.ts';

interface Place {
  x: number;
  y: number;
  z: number;
}

/** Seconds of the flight up, of the whole scene and of the way back. */
const UP = 7;
const BACK = 5;
const SECONDS = 25;
const HEIGHT = 88;
const AWAY = 46;

const turned = (from: number, to: number, share: number): number =>
  from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * share;

/**
 * The way that the camera may take from a place, as an angle. It leads away from the centre, so that
 * the whole city lies in front of it, but around skyscrapers.
 */
export function freeWay(from: Place, towers: readonly (Place & { reach: number })[]): number {
  const out = Math.atan2(from.z, from.x);
  let best = out;
  let most = -Infinity;
  for (let i = 0; i < 16; i++) {
    const angle = out + (i / 16) * Math.PI * 2;
    let room = 40;
    for (let step = 0; step <= 8; step++) {
      const x = from.x + Math.cos(angle) * AWAY * (step / 8);
      const z = from.z + Math.sin(angle) * AWAY * (step / 8);
      for (const tower of towers) {
        room = Math.min(room, Math.hypot(tower.x - x, tower.z - z) - tower.reach);
      }
    }
    const value = Math.min(room, 14) * 3 + Math.cos(angle - out) * 12;
    if (value > most) {
      most = value;
      best = angle;
    }
  }
  return best;
}

/** The end of the story: the camera rises and watches the waves of light run through the city. */
export class Cinema {
  private time = SECONDS;
  private way = 0;

  get running(): boolean {
    return this.time < SECONDS;
  }

  start(way: number): void {
    this.time = 0;
    this.way = way;
  }

  /** Brings the camera back early. */
  skip(): void {
    if (this.time < 1.5) return;
    this.time = Math.max(this.time, SECONDS - BACK);
  }

  /** Moves the camera away from the eyes of the player, where it was placed before. */
  update(camera: PerspectiveCamera, delta: number, looks: { yaw: number; pitch: number }): void {
    if (!this.running) return;
    this.time += delta;
    const t = this.time;
    const home = 1 - smoothstep(SECONDS - BACK, SECONDS, t);
    // Straight up first, so that nothing close by is in the way.
    const up = smoothstep(0, UP, t) * home;
    const out = smoothstep(1.5, UP + 2, t) * home;
    const { position } = camera;
    position.x += Math.cos(this.way) * AWAY * out;
    position.z += Math.sin(this.way) * AWAY * out;
    position.y += HEIGHT * up;
    const share = smoothstep(0.3, UP - 1.5, t) * home;
    const pan = lerp(-0.22, 0.22, clamp(t / SECONDS, 0, 1));
    const yaw = Math.atan2(position.x, position.z) + pan;
    camera.rotation.set(lerp(looks.pitch, -0.2, share), turned(looks.yaw, yaw, share), 0);
  }
}
