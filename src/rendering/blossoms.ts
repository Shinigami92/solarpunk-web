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
import { windTime } from './wind.ts';

const RINGS = [
  { petals: 8, length: 1.5, width: 1.02, lean: 1.02, radius: 0.17, cup: 0.34 },
  { petals: 7, length: 1.24, width: 0.88, lean: 0.8, radius: 0.14, cup: 0.42 },
  { petals: 6, length: 0.95, width: 0.7, lean: 0.56, radius: 0.11, cup: 0.5 },
  { petals: 5, length: 0.66, width: 0.5, lean: 0.32, radius: 0.08, cup: 0.6 },
] as const;
const ACROSS = 6;
const ALONG = 11;
const STAMENS = 22;
/** Marks the parts of a flower that are no petals. */
const CORE = 2;

/** Width of a petal, for a share of its length: a slim foot, a full belly and a round tip. */
const profile = (t: number): number => 1.22 * Math.sqrt(0.02 + t * 0.98) * Math.sqrt(1 - t ** 3.4);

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
        const x = u * profile(t) * ring.width * 0.5;
        // The rim rolls inwards and has soft waves near the tip.
        const wave = Math.sin(t * 9 + p * 1.9 + u * 2.2) * 0.035 * Math.abs(u) ** 2 * t;
        return [x, t * length, u * u * ring.cup * ring.width * 0.5 * (0.35 + 0.65 * t) + wave];
      };
      grid(ACROSS, ALONG);
      for (let j = 0; j <= ALONG; j++) {
        // Rows lie closer together at the tip, where the outline turns.
        const t = Math.sin((j / ALONG) * Math.PI * 0.5);
        for (let i = 0; i <= ACROSS; i++) {
          const u = (i / ACROSS) * 2 - 1;
          position.push(...surface(u, t));
          const e = 0.02;
          const at = Math.min(t, 0.96);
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
    const length = 0.34 + 0.12 * far;
    grid(2, 5);
    for (const [t, half] of [
      [0, 0.007],
      [0.78, 0.006],
      [0.82, 0.02],
      [0.9, 0.03],
      [0.97, 0.022],
      [1, 0.002],
    ] as const) {
      for (const u of [-1, 0, 1]) {
        position.push(u * half, t * length, (1 - u * u) * -half);
        normal.push(u * 0.7, 0, -0.7);
        coordinates.push(u * 0.5 + 0.5, t);
        petal.push(angle, 0.12 + far * 0.5, 0.03 + far * 0.06, CORE);
      }
    }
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
  /** How far each flower is open now, and where it is heading. */
  private readonly values: Float32Array;
  private readonly goal: Float32Array;
  private readonly near: NearPlaces;

  constructor(places: readonly { x: number; y: number; z: number; size: number; hue: number }[]) {
    const geometry = flower();
    const spots = new Float32Array(places.length * 4);
    const tints = new Float32Array(places.length * 3);
    const color = new Color();
    places.forEach(({ x, y, z, size, hue }, i) => {
      spots.set([x, y, z, size], i * 4);
      color.setHSL(hue, 0.78, 0.62).toArray(tints, i * 3);
    });
    this.near = new NearPlaces(places, REACH);
    this.geometry = geometry;
    this.spots = spots;
    this.tints = tints;
    this.values = new Float32Array(places.length);
    this.goal = new Float32Array(places.length);
    geometry.setAttribute('spot', new InstancedBufferAttribute(spots.slice(), 4));
    geometry.setAttribute('tint', new InstancedBufferAttribute(tints.slice(), 3));
    geometry.setAttribute('open', new InstancedBufferAttribute(new Float32Array(places.length), 1));
    geometry.instanceCount = 0;

    const spot = attribute<'vec4'>('spot', 'vec4');
    const leaf = attribute<'vec4'>('petal', 'vec4');
    const open = attribute<'float'>('open', 'float');
    const along = positionGeometry.y;
    const breath = sin(windTime.mul(0.9).add(spot.x).add(leaf.x)).mul(0.03);
    // Outer petals unfold first, the threads last.
    const turn = leaf.w.min(1).mul(0.35);
    const unfold = smoothstep(turn, turn.add(0.65), open);
    // Open petals bend back towards the tip.
    const tilt = leaf.y.add(breath).add(along.mul(0.27)).mul(unfold);
    const width = mix(float(0.62), 1, unfold);
    const z = positionGeometry.z;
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
    // The threads hide inside.
    const core = step(1.5, leaf.w);
    const place = mix(mix(closed, vec2(0.02, along), core), vec2(out, up), unfold);
    const c = cos(leaf.x);
    const s = sin(leaf.x);
    const side = positionGeometry.x.mul(width);
    const grow = mix(float(0.8), 1, open).mul(spot.w);
    const local = vec3(
      place.x.mul(c).sub(side.mul(s)),
      place.y,
      place.x.mul(s).add(side.mul(c)),
    ).mul(grow);
    const face = vec3(cos(tilt).negate().mul(c), sin(tilt), cos(tilt).negate().mul(s));
    const length = vec3(sin(tilt).mul(c), cos(tilt), sin(tilt).mul(s));
    const across = vec3(s.negate(), 0, c);
    const { x: nx, y: ny, z: nz } = normalGeometry;
    const normal = normalize(across.mul(nx).add(length.mul(ny)).add(face.mul(nz)));

    const material = new LeafMaterial({ side: DoubleSide });
    material.positionNode = local.add(spot.xyz);
    material.normalNode = transformNormalToView(varying(normal) as unknown as Node<'vec3'>).mul(
      faceDirection,
    ) as unknown as Node<'vec3'>;
    const tint = varying(attribute<'vec3'>('tint', 'vec3'));
    const alive = varying(unfold);
    const heart = varying(core);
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
        mix(tint, vec3(1, 0.96, 0.9), 0.62),
        rim.mul(0.75),
      );
      const warm = mix(petals, vec3(1, 0.8, 0.42), smoothstep(0.36, 0.04, t));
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
      const thread = mix(vec3(0.95, 0.9, 0.7), vec3(1, 0.62, 0.12), smoothstep(0.78, 0.84, t));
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
          .add(heart.mul(uv().y.mul(0.9))),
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
    this.values[index] = this.goal[index]!;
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
      const value = values[i]!;
      if (value === goal[i]) continue;
      const most = delta / 2.8;
      values[i] = value + Math.max(-most, Math.min(most, goal[i]! - value));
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
