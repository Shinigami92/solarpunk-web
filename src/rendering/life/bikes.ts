import { Group, type Node } from 'three/webgpu';
import type { Bikes } from '../../world/life/traffic.ts';
import { buildBicycle, CITY_BIKE, LOADS } from './bicycle.ts';
import { createBicycleMaterial } from './bicycle-material.ts';
import type { Vehicle } from './index.ts';
import { awayFrom, Moving } from './moving.ts';

/** Up to this distance in metres a bicycle shows spokes, cables and leaves. */
const CLOSE = 24;
/** A bicycle keeps its level of detail for this many metres more. */
const KEEP = 3;
/** Metres over which the handlebar follows the bend. */
const CALM = 0.6;

/** Draws the bicycles. Their riders are part of the crowd. */
export class BikeView {
  readonly group = new Group();
  readonly vehicles: Vehicle[];
  private readonly sim: Bikes;
  private readonly fine: Moving;
  private readonly plain: Moving;
  /** What each bicycle looks like in this moment: turn of the handlebar and level of detail. */
  private readonly state: { yaw: number; rolled: number; turn: number; close: boolean }[];

  constructor(sim: Bikes, dusk: Node<'float'>) {
    this.sim = sim;
    const count = Math.max(1, sim.bikes.length);
    const material = createBicycleMaterial(CITY_BIKE, dusk);
    this.fine = new Moving(buildBicycle(CITY_BIKE, true), material, count, 'bikes-near');
    this.plain = new Moving(buildBicycle(CITY_BIKE, false), material, count, 'bikes');
    this.group.add(this.fine.mesh, this.plain.mesh);
    this.state = sim.bikes.map(({ yaw, rolled }) => ({ yaw, rolled, turn: 0, close: false }));
    this.vehicles = sim.bikes.map(({ x, y, z, yaw, speed }) => ({
      kind: 'bike',
      x,
      y,
      z,
      angle: yaw,
      length: 1.9,
      width: 0.6,
      speed,
    }));
  }

  update(): void {
    const { fine, plain } = this;
    fine.begin();
    plain.begin();
    for (let i = 0; i < this.sim.bikes.length; i++) {
      const { x, y, z, yaw, pitch, rolled, hue, near, speed, look } = this.sim.bikes[i]!;
      const state = this.state[i]!;
      const way = rolled - state.rolled;
      if (way > 0.0005) {
        const bend = Math.atan2(Math.sin(yaw - state.yaw), Math.cos(yaw - state.yaw)) / way;
        const goal = Math.atan(bend * (CITY_BIKE.front - CITY_BIKE.rear));
        state.turn += (Math.min(0.6, Math.max(-0.6, goal)) - state.turn) * Math.min(1, way / CALM);
        state.yaw = yaw;
        state.rolled = rolled;
      }
      const close = near && awayFrom(x, y, z) < CLOSE + (state.close ? KEEP : 0);
      if (close !== state.close) {
        state.close = close;
        fine.jump(i);
        plain.jump(i);
      }
      const load = 1 + (Math.floor(hue * 97) % LOADS);
      // Small people ride small bicycles, so that they reach grips and pedals. Far away bikes shrink
      // to a point, which costs next to nothing.
      for (const [view, shown] of [
        [fine, close],
        [plain, near && !close],
      ] as const)
        view.put(i, x, y, z, yaw, pitch, 0, shown ? look.scale : 0, rolled, hue, state.turn, load);
      const vehicle = this.vehicles[i]!;
      vehicle.x = x;
      vehicle.y = y;
      vehicle.z = z;
      vehicle.angle = yaw;
      vehicle.speed = speed;
    }
    fine.end();
    plain.end();
  }

  dispose(): void {
    this.fine.dispose();
    this.plain.dispose();
  }
}
