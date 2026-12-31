import {
  attribute,
  float,
  fract,
  mix,
  normalLocal,
  positionLocal,
  positionView,
  sin,
  smoothstep,
  step,
  time,
  varying,
  vec3,
} from 'three/tsl';
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  Mesh,
  MeshStandardNodeMaterial,
  type Node,
  type Vector3Tuple,
} from 'three/webgpu';

type Point = Readonly<Vector3Tuple>;

/** How a line looks where nothing flows. */
export const LOOK = {
  /** Dark glass. */
  solid: 0,
  /** Only the travelling pulses are visible. */
  pulses: 1,
  /** Invisible, for water in the air. */
  hidden: 2,
} as const;
type Look = (typeof LOOK)[keyof typeof LOOK];

interface Line {
  first: number;
  count: number;
  fill: number;
  goal: number;
  strength: number;
  target: number;
  /** Seconds until the whole line is full. */
  seconds: number;
  after: string | undefined;
}

/**
 * All lines of one site through which light, water or current can run, drawn with one call. A line
 * fills from its first point to its last one.
 */
export class Currents {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly tint: number[] = [];
  /** Metres and share of the way, the look and the radius. */
  private readonly way: number[] = [];
  private readonly index: number[] = [];
  private readonly lines = new Map<string, Line[]>();
  private state: BufferAttribute | undefined;
  private readonly color = new Color();
  private readonly wet: boolean;

  constructor(wet = false) {
    this.wet = wet;
  }

  private vertex(p: Point, n: Point, run: number, share: number, look: Look, radius = 0): void {
    this.position.push(...p);
    this.normal.push(...n);
    this.way.push(run, share, look, radius);
    this.tint.push(this.color.r, this.color.g, this.color.b);
  }

  private open(id: string, first: number, seconds: number, after: string | undefined): void {
    const line: Line = {
      first,
      count: this.position.length / 3 - first,
      fill: 0,
      goal: 0,
      strength: 0,
      target: 1,
      seconds,
      after,
    };
    const list = this.lines.get(id);
    if (list) list.push(line);
    else this.lines.set(id, [line]);
  }

  /** Flat strip that lies on the ground, or hangs like a sheet where the points go down. */
  ribbon(
    id: string,
    points: readonly Point[],
    half: number | ((t: number) => number),
    tint: number,
    {
      lift = 0,
      look = LOOK.solid as Look,
      seconds = 0.9,
      after = undefined as string | undefined,
    } = {},
  ): this {
    this.color.set(tint);
    const first = this.position.length / 3;
    const last = points.length - 1;
    const run = lengths(points);
    points.forEach((p, i) => {
      const a = points[Math.max(0, i - 1)]!;
      const b = points[Math.min(last, i + 1)]!;
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const dz = b[2] - a[2];
      const flat = Math.hypot(dx, dz) || 1;
      const long = Math.hypot(flat, dy);
      const wide = typeof half === 'number' ? half : half(i / last);
      const n: Point = [(-dy * dx) / flat / long, flat / long, (-dy * dz) / flat / long];
      for (const side of [-1, 1])
        this.vertex(
          [p[0] - (dz / flat) * side * wide, p[1] + lift, p[2] + (dx / flat) * side * wide],
          n,
          run[i]!,
          run[i]! / run[last]!,
          look,
        );
      if (i === last) return;
      const k = first + i * 2;
      this.index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    });
    this.open(id, first, seconds, after);
    return this;
  }

  tube(
    id: string,
    points: readonly Point[],
    radius: number | ((t: number) => number),
    tint: number,
    {
      sides = 5,
      look = LOOK.solid as Look,
      seconds = 0.9,
      after = undefined as string | undefined,
    } = {},
  ): this {
    this.color.set(tint);
    const first = this.position.length / 3;
    const last = points.length - 1;
    const run = lengths(points);
    points.forEach((p, i) => {
      const a = points[Math.max(0, i - 1)]!;
      const b = points[Math.min(last, i + 1)]!;
      let t: Point = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const l = Math.hypot(...t) || 1;
      t = [t[0] / l, t[1] / l, t[2] / l];
      const up: Point = Math.abs(t[1]) > 0.92 ? [1, 0, 0] : [0, 1, 0];
      const u = unit(cross(up, t));
      const v = cross(t, u);
      const r = typeof radius === 'number' ? radius : radius(i / last);
      for (let k = 0; k < sides; k++) {
        const q = (k / sides) * Math.PI * 2;
        const c = Math.cos(q);
        const s = Math.sin(q);
        const n: Point = [u[0] * c + v[0] * s, u[1] * c + v[1] * s, u[2] * c + v[2] * s];
        this.vertex(
          [p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r],
          n,
          run[i]!,
          run[i]! / run[last]!,
          look,
          r,
        );
        if (i === last) continue;
        const e = first + i * sides + k;
        const f = first + i * sides + ((k + 1) % sides);
        this.index.push(e, f, e + sides, f, f + sides, e + sides);
      }
    });
    this.open(id, first, seconds, after);
    return this;
  }

  /** Any other shape. It fills from the bottom to the top. */
  shape(
    id: string,
    geometry: BufferGeometry,
    tint: number,
    { look = LOOK.solid as Look, seconds = 0.9, after = undefined as string | undefined } = {},
  ): this {
    this.color.set(tint);
    const first = this.position.length / 3;
    const p = geometry.getAttribute('position');
    const n = geometry.getAttribute('normal');
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox!;
    const high = Math.max(max.y - min.y, 0.001);
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) - min.y;
      // In a flat surface, the pulses run outwards from its middle.
      const out = Math.hypot(p.getX(i) - (min.x + max.x) / 2, p.getZ(i) - (min.z + max.z) / 2);
      this.vertex(
        [p.getX(i), p.getY(i), p.getZ(i)],
        [n.getX(i), n.getY(i), n.getZ(i)],
        high > 0.05 ? y : out,
        high > 0.05 ? y / high : 0,
        look,
      );
    }
    const order = geometry.index;
    const count = order ? order.count : p.count;
    for (let i = 0; i < count; i++) this.index.push(first + (order ? order.getX(i) : i));
    this.open(id, first, seconds, after);
    return this;
  }

  build(strength: number): Mesh {
    const geometry = new BufferGeometry();
    const add = (name: string, list: readonly number[], size: number): void =>
      void geometry.setAttribute(name, new BufferAttribute(new Float32Array(list), size));
    add('position', this.position, 3);
    add('normal', this.normal, 3);
    add('tint', this.tint, 3);
    add('way', this.way, 4);
    this.state = new BufferAttribute(new Float32Array((this.position.length / 3) * 2), 2);
    this.state.setUsage(DynamicDrawUsage);
    geometry.setAttribute('state', this.state);
    geometry.setIndex(this.index);
    const mesh = new Mesh(geometry, this.material(strength));
    mesh.receiveShadow = this.wet;
    return mesh;
  }

  private material(strength: number): MeshStandardNodeMaterial {
    const { wet } = this;
    const place = attribute<'vec4'>('way', 'vec4');
    const way = varying(place);
    const state = varying(attribute<'vec2'>('state', 'vec2'));
    const tint = varying(attribute<'vec3'>('tint', 'vec3'));
    const lit = smoothstep(way.y.sub(0.05), way.y.add(0.005), state.x.mul(1.08).sub(0.06));
    const pulseAt = (run: Node<'float'>): Node<'float'> => {
      const wave = fract(run.mul(wet ? 0.55 : 0.14).sub(time.mul(wet ? 1.1 : 0.6)));
      return smoothstep(0.35, 0.9, wave).mul(smoothstep(0.92, 1, wave).oneMinus());
    };
    const pulse = pulseAt(way.x);
    // Long streaks for the wind, thin at both ends
    const streakAt = (run: Node<'float'>): Node<'float'> => {
      const wave = fract(run.mul(0.045).sub(time.mul(0.42)));
      return smoothstep(0.15, 0.6, wave).mul(smoothstep(0.62, 1, wave).oneMinus());
    };
    const material = new MeshStandardNodeMaterial({ side: DoubleSide });
    // Nothing shines in an empty line, so that it cannot be mistaken for a full one.
    material.roughnessNode = mix(0.9, wet ? 0.06 : 0.35, lit);
    material.colorNode = mix(vec3(0.01, 0.022, 0.026), tint.mul(wet ? 0.42 : 0.3), lit);
    // Bright nets of light wander over still water.
    const net = positionLocal.xz.mul(2.1);
    const bent = sin(net.x.add(sin(net.y.mul(1.3).add(time.mul(0.7))).mul(1.3)))
      .add(sin(net.y.mul(1.2).add(sin(net.x.mul(0.9).sub(time.mul(0.6))).mul(1.5))))
      .abs();
    const caustic = bent.mul(0.5).oneMinus().max(0).pow(5);
    const calm = step(0.9, varying(normalLocal.y));
    const water = mix(float(0.6), caustic.mul(0.75).add(0.24), calm);
    material.emissiveNode = tint
      .mul(lit)
      .mul(state.y)
      .mul(pulse.mul(wet ? 0.4 : 1.7).add(wet ? water : 0.75))
      .mul(strength);
    // Ends that get thinner than a pixel would flicker.
    const airy = smoothstep(0.3, 0.5, streakAt(way.x)).mul(lit);
    const wire = smoothstep(0.5, 1.5, way.z);
    const falling = smoothstep(1.5, 1.6, way.z);
    // Far away the thin streaks of the wind would break up into dots.
    const near = smoothstep(70, 45, positionView.z.negate());
    material.opacityNode = mix(mix(1, airy.mul(near), wire), lit, falling);
    material.alphaTest = 0.5;
    const thin = streakAt(place.x).oneMinus().mul(place.w);
    material.positionNode = positionLocal.sub(
      normalLocal.mul(thin).mul(step(0.5, place.z)).mul(step(place.z, 1.5)),
    );
    return material;
  }

  /** Lets something run through a line, or stops it. */
  set(id: string, on: boolean, strength = 1): void {
    for (const line of this.lines.get(id) ?? []) {
      line.goal = on ? 1 : 0;
      if (on) line.target = strength;
    }
  }

  /** Skips all movement. */
  finish(): void {
    for (const list of this.lines.values()) {
      for (const line of list) {
        line.fill = line.goal;
        line.strength = line.target;
        this.write(line);
      }
    }
  }

  update(delta: number): void {
    for (const list of this.lines.values()) {
      for (const line of list) {
        const { goal, target, after, seconds } = line;
        if (line.fill === goal && line.strength === target) continue;
        // Light and water arrive only after they have passed the line before.
        const waits = goal > 0 && after && (this.lines.get(after)?.[0]?.fill ?? 1) < 0.98;
        if (!waits) {
          const most = delta / (goal > line.fill ? seconds : 0.35);
          line.fill += Math.max(-most, Math.min(most, goal - line.fill));
        }
        const ease = target - line.strength;
        line.strength =
          Math.abs(ease) < 0.01 ? target : line.strength + ease * Math.min(1, delta * 4);
        this.write(line);
      }
    }
  }

  private write({ first, count, fill, strength }: Line): void {
    if (!this.state) return;
    const { array } = this.state;
    for (let i = first; i < first + count; i++) {
      array[i * 2] = fill;
      array[i * 2 + 1] = strength;
    }
    this.state.needsUpdate = true;
  }
}

const cross = (a: Point, b: Point): Point => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

function unit(a: Point): Point {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}

function lengths(points: readonly Point[]): number[] {
  const run = [0];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    run.push(run[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  }
  return run;
}
