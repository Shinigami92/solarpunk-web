import {
  attribute,
  cos,
  faceDirection,
  float,
  Fn,
  mix,
  normalGeometry,
  normalize,
  positionGeometry,
  positionPrevious,
  sin,
  smoothstep,
  step,
  transformNormalToView,
  uv,
  varying,
  vec2,
  vec3,
} from 'three/tsl';
import {
  BufferAttribute,
  Color,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  type Node,
} from 'three/webgpu';
import { NearPlaces } from './near-instances.ts';
import { LeafMaterial, setLeafLight } from './plants/shading.ts';
import { windBefore, windTime } from './wind.ts';

const RINGS = [
  { petals: 9, length: 1.5, width: 0.86, lean: 1.0, radius: 0.2, cup: 0.42 },
  { petals: 8, length: 1.3, width: 0.78, lean: 0.78, radius: 0.18, cup: 0.5 },
  { petals: 7, length: 1.06, width: 0.68, lean: 0.53, radius: 0.16, cup: 0.58 },
  { petals: 6, length: 0.8, width: 0.54, lean: 0.3, radius: 0.14, cup: 0.66 },
] as const;
const ACROSS = 6;
const ALONG = 13;
const STAMENS = 42;
/** Marks the parts of a flower that are no petals: threads, and the seed pod in the middle. */
const CORE = 2;
const POD = 3;
const POD_SIDES = 8;
/** Radius and height of the seed pod, from its foot over the edge to the middle of its lid. */
const POD_SHAPE = [
  [0.27, 0.02],
  [0.2, 0.09],
  [0.09, 0.14],
  [0.125, 0.2],
  [0.15, 0.25],
  [0.145, 0.272],
  [0.09, 0.28],
  [0, 0.284],
] as const;
/** A green cup holds the feet of the petals. It rests in the water of the bowl. */
const CUP_SIDES = 14;
const CUP_SHAPE = [
  [0, -0.05],
  [0.15, -0.045],
  [0.235, -0.01],
  [0.285, 0.045],
  [0.3, 0.085],
  [0.24, 0.07],
] as const;

/** Width of a petal, for a share of its length: a slim foot, a full belly and a small point. */
const profile = (t: number): number =>
  (0.62 * (1 - t) ** 3 + 0.93 * Math.sin(Math.PI * t ** 1.18) ** 0.72 + 0.1 * t) *
  Math.sqrt(Math.max(0, 1 - t ** 7));

/** One flower. Points are given beside, along and in front of the petal that they belong to. */
function flower(): InstancedBufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  const coordinates: number[] = [];
  const petal: number[] = [];
  const indices: number[] = [];
  const grid = (columns: number, rows: number): void => {
    const first = position.length / 3;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < columns; i++) {
        const a = first + j * (columns + 1) + i;
        const d = a + columns + 1;
        indices.push(a, a + 1, d + 1, a, d + 1, d);
      }
    }
  };
  RINGS.forEach((ring, r) => {
    for (let p = 0; p < ring.petals; p++) {
      const wobble = Math.sin(p * 2.4 + r * 1.7);
      const angle = ((p + r * 0.5) / ring.petals) * Math.PI * 2 + wobble * 0.05;
      const length = ring.length * (1 + wobble * 0.05);
      const surface = (u: number, t: number): [number, number, number] => {
        const wide = profile(t);
        const x = u * wide * ring.width * 0.5;
        // The rim rolls inwards and has soft waves near the tip.
        const wave = Math.sin(t * 9 + p * 1.9 + u * 2.2) * 0.03 * u * u * t * wide;
        // A fold along the middle and a tip that looks up again.
        const fold = -0.02 * Math.exp(-((u / 0.16) ** 2)) * wide;
        const tip = 0.13 * length * t ** 5;
        return [
          x,
          t * length,
          (u * wide) ** 2 * ring.cup * ring.width * 0.5 * (0.35 + 0.65 * t) + wave + fold + tip,
        ];
      };
      grid(ACROSS, ALONG);
      for (let j = 0; j <= ALONG; j++) {
        // Rows lie closer together at the tip, where the outline turns.
        const t = Math.sin((j / ALONG) * Math.PI * 0.5);
        for (let i = 0; i <= ACROSS; i++) {
          const u = (i / ACROSS) * 2 - 1;
          position.push(...surface(u, t));
          const e = 0.02;
          const at = Math.max(0.03, Math.min(t, 0.95));
          const [x0, , z0] = surface(u - e, at);
          const [x1, , z1] = surface(u + e, at);
          const slopeX = (z1 - z0) / Math.max(x1 - x0, 1e-4);
          const slopeY = (surface(u, at + e)[2] - surface(u, at - e)[2]) / (2 * e * length);
          const size = Math.hypot(slopeX, slopeY, 1);
          normal.push(-slopeX / size, -slopeY / size, 1 / size);
          coordinates.push(u * 0.5 + 0.5, t);
          petal.push(angle, ring.lean, ring.radius, r / (RINGS.length - 1));
        }
      }
    }
  });
  // Fine threads with a golden head stand around the middle.
  for (let n = 0; n < STAMENS; n++) {
    const angle = n * 2.399963;
    const far = Math.sqrt((n + 0.5) / STAMENS);
    const length = 0.27 + 0.1 * far + 0.04 * Math.sin(n * 5.1);
    grid(2, 5);
    for (const [t, half] of [
      [0, 0.007],
      [0.78, 0.006],
      [0.82, 0.02],
      [0.9, 0.03],
      [0.97, 0.022],
      [1, 0.002],
    ] as const) {
      // Mirrored, because these look away from the middle and petals towards it.
      for (const u of [1, 0, -1]) {
        position.push(u * half, t * length, (1 - u * u) * -half);
        normal.push(u * 0.7, 0, -0.7);
        coordinates.push(u * 0.5 + 0.5, t);
        petal.push(angle, 0.16 + far * 0.62, 0.13 + far * 0.05, CORE);
      }
    }
  }
  // The pod is made of slices that stand upright around the middle.
  for (let n = 0; n < POD_SIDES; n++) {
    grid(1, POD_SHAPE.length - 1);
    POD_SHAPE.forEach(([radius, height], j) => {
      for (const u of [1, -1]) {
        position.push(u * Math.tan(Math.PI / POD_SIDES) * radius, height, -radius);
        const lid = j === 1 || j > 4 ? 1 : 0.15;
        const size = Math.hypot(0.38 * u, lid, 1 - lid * 0.9);
        normal.push((0.38 * u) / size, lid / size, -(1 - lid * 0.9) / size);
        coordinates.push(u * 0.5 + 0.5, j / (POD_SHAPE.length - 1));
        petal.push((n / POD_SIDES) * Math.PI * 2, 0, 0, POD);
      }
    });
  }
  for (let n = 0; n < CUP_SIDES; n++) {
    grid(1, CUP_SHAPE.length - 1);
    CUP_SHAPE.forEach(([radius, height], j) => {
      const [inner, low] = CUP_SHAPE[Math.max(0, j - 1)]!;
      const [outer, high] = CUP_SHAPE[Math.min(CUP_SHAPE.length - 1, j + 1)]!;
      const size = Math.hypot(outer - inner, high - low);
      for (const u of [1, -1]) {
        position.push(u * Math.tan(Math.PI / CUP_SIDES) * radius, height, -radius);
        // Seen from the middle, the outside of the cup looks away and down.
        normal.push(0, -(outer - inner) / size, -(high - low) / size);
        coordinates.push(u * 0.5 + 0.5, 0.3 + j * 0.012);
        petal.push((n / CUP_SIDES) * Math.PI * 2, 0, 0, POD);
      }
    });
  }
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(coordinates), 2));
  geometry.setAttribute('petal', new BufferAttribute(new Float32Array(petal), 4));
  geometry.setIndex(indices);
  return geometry;
}

/** From here on a flower is only a few pixels large. */
const REACH = 220;

/** Large flowers that are closed while a block sleeps and open when it wakes up. */
export class Blossoms {
  readonly mesh: Mesh;
  private readonly geometry: InstancedBufferGeometry;
  private readonly spots: Float32Array;
  private readonly tints: Float32Array;
  /** How far each flower is open now and was in the last frame, and where it is heading. */
  private readonly values: Float32Array;
  private readonly goal: Float32Array;
  private readonly near: NearPlaces;

  constructor(
    places: readonly { x: number; y: number; z: number; size: number; hue: number }[],
    reach = REACH,
  ) {
    const geometry = flower();
    const spots = new Float32Array(places.length * 4);
    const tints = new Float32Array(places.length * 3);
    const color = new Color();
    places.forEach(({ x, y, z, size, hue }, i) => {
      spots.set([x, y, z, size], i * 4);
      color.setHSL(hue, 0.78, 0.62).toArray(tints, i * 3);
    });
    this.near = new NearPlaces(places, reach);
    this.geometry = geometry;
    this.spots = spots;
    this.tints = tints;
    this.values = new Float32Array(places.length * 2);
    this.goal = new Float32Array(places.length);
    geometry.setAttribute('spot', new InstancedBufferAttribute(spots.slice(), 4));
    geometry.setAttribute('tint', new InstancedBufferAttribute(tints.slice(), 3));
    geometry.setAttribute(
      'open',
      new InstancedBufferAttribute(new Float32Array(places.length * 2), 2),
    );
    geometry.instanceCount = 0;

    const spot = attribute<'vec4'>('spot', 'vec4');
    const leaf = attribute<'vec4'>('petal', 'vec4');
    /** How far the flower is open in this frame and in the last one. */
    const states = attribute<'vec2'>('open', 'vec2');
    const open = states.x;
    const along = positionGeometry.y;
    const z = positionGeometry.z;
    const pod = step(2.5, leaf.w);
    // The threads hide inside a bud.
    const core = step(1.5, leaf.w);
    // Outer petals unfold first, the threads last.
    const turn = leaf.w.min(1).mul(0.35);
    const c = cos(leaf.x);
    const s = sin(leaf.x);
    const pose = (time: Node<'float'>, value: Node<'float'>) => {
      const breath = sin(time.mul(0.9).add(spot.x).add(leaf.x)).mul(0.03);
      const unfold = smoothstep(turn, turn.add(0.65), value);
      // Open petals bend back towards the tip.
      const tilt = leaf.y.add(breath).add(along.mul(0.27)).mul(unfold).mul(pod.oneMinus());
      const out = leaf.z.add(sin(tilt).mul(along)).sub(cos(tilt).mul(z));
      const up = cos(tilt).mul(along).add(sin(tilt).mul(z));
      // Closed petals lie around each other and form a bud with a tip.
      const share = uv().y;
      const belly = sin(share.mul(0.93).add(0.04).mul(Math.PI)).mul(
        leaf.w.min(1).mul(-0.09).add(0.33),
      );
      const closed = vec2(
        belly.sub(z.mul(0.75)).max(0),
        share.mul(leaf.w.min(1).mul(-0.12).add(1.12)),
      );
      const place = mix(mix(closed, vec2(0.02, along), core), vec2(out, up), unfold);
      const side = positionGeometry.x.mul(mix(float(0.62), 1, unfold));
      const grow = mix(float(0.8), 1, value).mul(spot.w);
      const local = vec3(
        place.x.mul(c).sub(side.mul(s)),
        place.y,
        place.x.mul(s).add(side.mul(c)),
      ).mul(grow);
      return { unfold, tilt, position: local.add(spot.xyz) };
    };
    const { unfold, tilt, position } = pose(windTime, open);
    const face = vec3(cos(tilt).negate().mul(c), sin(tilt), cos(tilt).negate().mul(s));
    const length = vec3(sin(tilt).mul(c), cos(tilt), sin(tilt).mul(s));
    const across = vec3(s.negate(), 0, c);
    const { x: nx, y: ny, z: nz } = normalGeometry;
    const normal = normalize(across.mul(nx).add(length.mul(ny)).add(face.mul(nz)));

    const material = new LeafMaterial({ side: DoubleSide });
    // The antialiasing needs to know how petals move, or they turn grainy.
    material.positionNode = (
      Fn as unknown as (
        f: (builder: { needsPreviousData(): boolean }) => Node,
      ) => () => Node<'vec3'>
    )((builder) => {
      if (builder.needsPreviousData()) {
        positionPrevious.assign(pose(windBefore, states.y).position);
      }
      return position;
    })();
    material.normalNode = transformNormalToView(varying(normal) as unknown as Node<'vec3'>).mul(
      faceDirection,
    ) as unknown as Node<'vec3'>;
    const tint = varying(attribute<'vec3'>('tint', 'vec3'));
    const alive = varying(unfold);
    const heart = varying(core);
    const seeds = varying(pod);
    const colorAt = Fn(() => {
      const u = uv().x.sub(0.5).mul(2).toVar();
      const t = uv().y.toVar();
      // Veins run from the foot into the rim.
      const vein = sin(u.mul(30))
        .mul(0.5)
        .add(0.5)
        .pow(3)
        .mul(smoothstep(1, 0.3, t))
        .mul(0.2);
      const rim = smoothstep(0.62, 1, u.abs().max(t.mul(1.02).sub(0.05)));
      const body = mix(tint.mul(tint).mul(1.05), tint, smoothstep(0.25, 0.85, t));
      const petals = mix(
        body.mul(vein.oneMinus()),
        mix(tint, vec3(1, 0.96, 0.9), 0.5),
        rim.mul(0.5),
      );
      // The colour gathers at the tip.
      const tipped = mix(petals, tint.mul(tint).mul(1.1), smoothstep(0.84, 1, t).mul(0.75));
      const warm = mix(tipped, vec3(1, 0.86, 0.6), smoothstep(0.42, 0.04, t));
      // Small dots lead insects to the middle.
      const cell = vec2(u.mul(7), t.mul(22));
      const dot = smoothstep(0.34, 0.2, cell.fract().sub(0.5).length())
        .mul(smoothstep(0.5, 0.36, t))
        .mul(smoothstep(0.1, 0.18, t))
        .mul(
          step(
            0.45,
            sin(cell.floor().dot(vec2(12.9, 78.2)))
              .mul(43758.5)
              .fract(),
          ),
        );
      const spotted = mix(warm, tint.mul(tint).mul(0.42), dot.mul(0.75));
      const threads = mix(vec3(0.95, 0.9, 0.7), vec3(1, 0.62, 0.12), smoothstep(0.78, 0.84, t));
      const lid = mix(vec3(0.42, 0.5, 0.12), vec3(0.86, 0.78, 0.26), smoothstep(0.3, 0.62, t));
      const hole = smoothstep(0.3, 0.16, vec2(u.mul(0.5), t.sub(0.83).mul(5)).length());
      const thread = mix(threads, lid.mul(hole.mul(0.6).oneMinus()), seeds);
      // A bud is green and shows a little of its colour at the tip.
      const bud = mix(vec3(0.13, 0.2, 0.07), tint.mul(0.62), smoothstep(0.42, 1, t))
        .mul(vein.mul(1.4).oneMinus())
        .mul(rim.mul(0.5).add(0.8));
      const mixed = mix(bud, mix(spotted, thread, heart), alive).toVar();
      setLeafLight(mixed.mul(vec3(1.05, 0.95, 0.85)).mul(0.75), float(0));
      return mixed;
    });
    material.colorNode = colorAt();
    // Light from the middle of the flower.
    material.emissiveNode = mix(vec3(1, 0.62, 0.2), tint, uv().y.min(1))
      .mul(
        smoothstep(0.6, 0.02, uv().y)
          .mul(0.5)
          .add(0.05)
          .add(heart.mul(seeds.mul(0.75).oneMinus()).mul(uv().y.mul(0.9))),
      )
      .mul(varying(open.mul(open)));
    this.mesh = new Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
  }

  /** Opens a flower, slowly or at once. */
  set(index: number, open: boolean, now = false): void {
    this.goal[index] = open ? 1 : 0;
    if (!now) return;
    this.values.fill(this.goal[index]!, index * 2, index * 2 + 2);
    this.pack(['open']);
  }

  /** Writes the flowers that are close enough one after the other. */
  private pack(names: readonly ('spot' | 'tint' | 'open')[]): void {
    const { shown } = this.near;
    const sources = { spot: this.spots, tint: this.tints, open: this.values };
    for (const name of names) {
      const target = this.geometry.getAttribute(name) as InstancedBufferAttribute;
      const size = target.itemSize;
      shown.forEach((from, to) => {
        target.array.set(sources[name].subarray(from * size, (from + 1) * size), to * size);
      });
      target.needsUpdate = true;
    }
  }

  /** Moves the petals. Only flowers close to the place are drawn. */
  update(delta: number, x: number, z: number): void {
    const { values, goal, near } = this;
    let changed = false;
    for (let i = 0; i < goal.length; i++) {
      const value = values[i * 2]!;
      const before = values[i * 2 + 1]!;
      if (value === goal[i] && before === value) continue;
      const most = delta / 2.8;
      values[i * 2 + 1] = value;
      values[i * 2] = value + Math.max(-most, Math.min(most, goal[i]! - value));
      changed = true;
    }
    if (near.update(x, z)) {
      this.geometry.instanceCount = near.shown.length;
      this.mesh.visible = near.shown.length > 0;
      this.pack(['spot', 'tint', 'open']);
    } else if (changed) {
      this.pack(['open']);
    }
  }
}
