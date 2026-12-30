import type { CityPlan, PlannedStreet } from '../plan/plan.ts';
import { findCrossings } from '../plan/streets.ts';
import { GLASS } from '../towers/hall.ts';
import { clamp } from '../random.ts';
import { DECK } from './tram.ts';

/** Points of a way at an even spacing, from start to end. */
export interface Way {
  points: readonly WayPoint[];
  length: number;
}

export interface WayPoint {
  x: number;
  y: number;
  z: number;
  /** 0 on paving and 1 where grass may grow. */
  grass: number;
}

interface Place {
  x: number;
  z: number;
}

/** A place on a street, as metres along its middle. */
interface Stop {
  street: number;
  at: number;
  /** Metres between the place that somebody asked for and the street. */
  off: number;
}

interface Node {
  street: number;
  at: number;
  /** The same crossing on the other street. */
  twin: number;
  cost: number;
  from: number;
  done: boolean;
}

/** Metres between two points of a way. */
export const SPACING = 1;
/** The lily stands on a crossing. Ways lead around its hall. */
const AROUND = GLASS + 2.4;

/** How much a place lies outside of the paving, from 0 to 1. */
export const grassAt = (
  { streetEdge }: Pick<CityPlan, 'streetEdge'>,
  x: number,
  z: number,
): number => clamp(streetEdge.sample(x, z) / 1.5, 0, 1);

/** Finds the shortest way along streets and bridges. */
export class Ways {
  private readonly plan: CityPlan;
  /** Everything that somebody can walk along. */
  private readonly streets: readonly PlannedStreet[];
  /** Crossings of each street, sorted along it. They are searched once, when somebody asks. */
  private nodes: Node[] | undefined;
  private rows: number[][] = [];

  constructor(plan: CityPlan) {
    this.plan = plan;
    this.streets = [...plan.streets, ...plan.paths];
  }

  /** The way between two places, or undefined if there are no streets close to them. */
  find(from: Place, to: Place): Way | undefined {
    const start = this.nearest(from);
    const end = this.nearest(to);
    if (!start || !end || start.off > 60) return undefined;
    const legs = this.search(start, end);
    if (!legs) return undefined;
    const line: [number, number, number][] = [[from.x, from.z, -100]];
    for (const [street, a, b] of legs) this.walk(street, a, b, line);
    // The rest of the way is up to the player when houses may stand between street and goal.
    if (end.off < 12) line.push([to.x, to.z, -100]);
    return this.finish(line);
  }

  private nearest({ x, z }: Place): Stop | undefined {
    let best: Stop | undefined;
    this.streets.forEach(({ line, width }, street) => {
      for (let i = 0; i < line.x.length; i++) {
        const off = Math.max(0, Math.hypot(line.x[i]! - x, line.z[i]! - z) - width / 2);
        if (!best || off < best.off) best = { street, at: line.at[i]!, off };
      }
    });
    return best;
  }

  private graph(): Node[] {
    if (this.nodes) return this.nodes;
    const nodes: Node[] = [];
    const rows: number[][] = this.streets.map(() => []);
    const add = (street: number, at: number, twin: number): void => {
      rows[street]!.push(nodes.length);
      nodes.push({ street, at, twin, cost: 0, from: -1, done: false });
    };
    for (const { a, b, atA, atB } of findCrossings(this.streets)) {
      const first = nodes.length;
      add(a, atA, first + 1);
      add(b, atB, first);
    }
    for (const row of rows) row.sort((m, n) => nodes[m]!.at - nodes[n]!.at);
    this.rows = rows;
    this.nodes = nodes;
    return nodes;
  }

  /** Dijkstra over about two hundred crossings. Returns pieces of streets in order. */
  private search(start: Stop, end: Stop): [street: number, from: number, to: number][] | undefined {
    const nodes = this.graph();
    for (const node of nodes) Object.assign(node, { cost: Infinity, from: -1, done: false });
    /** Neighbours of a place on a street: the next crossings on both sides. */
    const beside = (street: number, at: number): number[] => {
      const row = this.rows[street]!;
      const next = row.findIndex((id) => nodes[id]!.at > at + 0.01);
      const after = next < 0 ? row.length : next;
      let before = after - 1;
      while (before >= 0 && nodes[row[before]!]!.at > at - 0.01) before--;
      // Crossings with several streets have several nodes at the same place.
      const same = row.slice(before + 1, after);
      // A ring has no ends.
      const ring = this.streets[street]!.closed;
      const low = before >= 0 ? row[before] : ring ? row.at(-1) : undefined;
      const high = next >= 0 ? row[next] : ring ? row[0] : undefined;
      return [...same, ...(low === undefined ? [] : [low]), ...(high === undefined ? [] : [high])];
    };
    /** Metres between two places of a street, on a ring the shorter way. */
    const along = (street: number, a: number, b: number): number => {
      const { closed, line } = this.streets[street]!;
      const straight = Math.abs(a - b);
      return closed ? Math.min(straight, line.length - straight) : straight;
    };
    const reach = (id: number, cost: number, from: number): void => {
      const node = nodes[id]!;
      if (cost < node.cost) Object.assign(node, { cost, from });
    };
    for (const id of beside(start.street, start.at))
      reach(id, along(start.street, nodes[id]!.at, start.at), -1);
    let best = start.street === end.street ? along(start.street, start.at, end.at) : Infinity;
    let last = -1;
    for (;;) {
      let id = -1;
      for (let i = 0; i < nodes.length; i++)
        if (!nodes[i]!.done && nodes[i]!.cost < (id < 0 ? best : nodes[id]!.cost)) id = i;
      if (id < 0) break;
      const node = nodes[id]!;
      node.done = true;
      reach(node.twin, node.cost, id);
      const near = beside(node.street, node.at);
      for (const other of near)
        reach(other, node.cost + along(node.street, nodes[other]!.at, node.at), id);
      if (node.street !== end.street) continue;
      const total = node.cost + along(node.street, node.at, end.at);
      if (total >= best) continue;
      best = total;
      last = id;
    }
    if (best === Infinity) return undefined;
    const stops: { street: number; at: number }[] = [end];
    for (let id = last; id >= 0; id = nodes[id]!.from) stops.unshift(nodes[id]!);
    stops.unshift(start);
    const legs: [number, number, number][] = [];
    for (let i = 1; i < stops.length; i++) {
      const [a, b] = [stops[i - 1]!, stops[i]!];
      if (a.street !== b.street) continue;
      const leg = legs.at(-1);
      // Straight on over a crossing is one piece.
      const { closed, line } = this.streets[a.street]!;
      if (closed && Math.abs(b.at - a.at) > line.length / 2) {
        // Over the place where the ring starts
        const up = b.at < a.at;
        legs.push([a.street, a.at, up ? line.length : 0], [a.street, up ? 0 : line.length, b.at]);
      } else if (
        leg &&
        leg[0] === a.street &&
        leg[2] === a.at &&
        (b.at - a.at) * (leg[2] - leg[1]) >= 0
      )
        leg[2] = b.at;
      else legs.push([a.street, a.at, b.at]);
    }
    return legs;
  }

  private walk(index: number, from: number, to: number, out: [number, number, number][]): void {
    const { line, y, bridge } = this.streets[index]!;
    const direction = Math.sign(to - from) || 1;
    const count = line.x.length;
    for (let k = 0; k < count; k++) {
      const i = direction > 0 ? k : count - 1 - k;
      const at = line.at[i]!;
      if ((at - from) * direction < 0 || (to - at) * direction < 0) continue;
      const carried = bridge[i] || bridge[i - 1] || bridge[i + 1];
      out.push([line.x[i]!, line.z[i]!, carried ? y[i]! + DECK : -100]);
    }
  }

  /** Replaces the part of a line that leads through the hall of the lily by an arc around it. */
  private around(line: [number, number, number][]): [number, number, number][] {
    const inside = line.map(([x, z]) => Math.hypot(x, z) < AROUND);
    const first = inside.indexOf(true);
    if (first < 0) return line;
    const last = inside.lastIndexOf(true);
    const [a, b] = [line[Math.max(0, first - 1)]!, line[Math.min(line.length - 1, last + 1)]!];
    const from = Math.atan2(a[1], a[0]);
    let turn = Math.atan2(b[1], b[0]) - from;
    turn -= Math.round(turn / (Math.PI * 2)) * Math.PI * 2;
    const steps = Math.max(1, Math.ceil(Math.abs(turn) * 5));
    const arc = Array.from({ length: steps + 1 }, (_, i): [number, number, number] => {
      const angle = from + (turn * i) / steps;
      return [Math.cos(angle) * AROUND, Math.sin(angle) * AROUND, -100];
    });
    // Whoever stands in the hall starts there.
    return [...line.slice(0, Math.max(1, first)), ...arc, ...line.slice(last + 1)];
  }

  private finish(corners: [number, number, number][]): Way {
    const line = this.around(corners);
    const points: WayPoint[] = [];
    // Corners become curves.
    for (let pass = 0; pass < 2; pass++)
      for (let i = 1; i < line.length - 1; i++) {
        const [a, b, c] = [line[i - 1]!, line[i]!, line[i + 1]!];
        b[0] = b[0] * 0.5 + (a[0] + c[0]) * 0.25;
        b[1] = b[1] * 0.5 + (a[1] + c[1]) * 0.25;
      }
    let rest = 0;
    for (let i = 1; i < line.length; i++) {
      const [ax, az, da] = line[i - 1]!;
      const [bx, bz, db] = line[i]!;
      const long = Math.hypot(bx - ax, bz - az);
      for (; rest < long; rest += SPACING) {
        const t = rest / long;
        const [x, z] = [ax + (bx - ax) * t, az + (bz - az) * t];
        const deck = da > -50 && db > -50 ? da + (db - da) * t : -100;
        const y = Math.max(this.plan.height.sample(x, z), deck);
        points.push({ x, y, z, grass: deck > -50 ? 0 : grassAt(this.plan, x, z) });
      }
      rest -= long;
    }
    return { points, length: points.length * SPACING };
  }
}
