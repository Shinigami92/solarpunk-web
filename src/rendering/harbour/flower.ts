import {
  attribute,
  float,
  Fn,
  mix,
  normalView,
  positionLocal,
  positionViewDirection,
  sin,
  smoothstep,
  uniform,
  vec3,
} from 'three/tsl';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  Mesh,
  MeshBasicNodeMaterial,
  MeshStandardNodeMaterial,
  PlaneGeometry,
  InstancedMesh,
  Matrix4,
} from 'three/webgpu';
import { clamp, hash, lerp, smoothstep as soft } from '../../world/random.ts';

const TAU = Math.PI * 2;
/** Rows of petals from the outside to the middle: count, length, width, opening angle and height. */
const WREATHS = [
  { count: 9, length: 0.78, width: 0.36, open: 1.42, up: 0.02 },
  { count: 8, length: 0.66, width: 0.32, open: 1.02, up: 0.05 },
  { count: 6, length: 0.5, width: 0.25, open: 0.62, up: 0.08 },
] as const;
const STEM = 1.15;
/** Seconds until the flower is open. */
const GROW = 7;

/** A petal that stands upright at the origin. `t` runs from its foot to its tip. */
function petal(length: number, width: number): BufferGeometry {
  const position: number[] = [];
  const tip: number[] = [];
  const index: number[] = [];
  const [nx, ny] = [8, 14];
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= nx; i++) {
      const t = j / ny;
      const s = (i / nx) * 2 - 1;
      const w = (width / 2) * Math.sin(Math.PI * t ** 0.72) ** 0.8;
      position.push(
        s * w,
        t * length,
        0.1 * width - s * s * w * 0.55 + Math.sin(t * 2.4) * length * 0.16,
      );
      tip.push(t);
      if (i === nx || j === ny) continue;
      const a = j * (nx + 1) + i;
      index.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1);
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute('tip', new BufferAttribute(new Float32Array(tip), 1));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** The last seed: a flower of light with a rain of sparks that rise from it. */
export class LastFlower {
  readonly group = new Group();
  /** Brightness for the lamp in its middle. */
  glow = 0;
  private readonly petals: { mesh: Mesh; open: number; delay: number }[] = [];
  private readonly head = new Group();
  private readonly stem: Mesh;
  private readonly sparks: InstancedMesh;
  private readonly power = uniform(0);
  private readonly time = uniform(0);
  private age = -1;

  constructor() {
    const material = new MeshStandardNodeMaterial({ side: DoubleSide, roughness: 0.4 });
    const t = attribute<'float'>('tip', 'float');
    const rim = float(1).sub(normalView.dot(positionViewDirection).abs()).clamp(0, 1);
    const color = mix(vec3(1, 0.62, 0.2), vec3(1, 0.93, 0.78), smoothstep(0.05, 0.75, t));
    material.colorNode = color.mul(0.6) as never;
    const breath = sin(this.time.mul(1.3).add(t.mul(3)))
      .mul(0.12)
      .add(0.9);
    material.emissiveNode = color
      .mul(rim.mul(1.1).add(0.55))
      .add(
        vec3(0.2, 1, 0.8)
          .mul(smoothstep(0.72, 1, t))
          .mul(0.7),
      )
      .mul(this.power)
      .mul(breath)
      .mul(1.05) as never;
    for (const [k, { count, length, width, open, up }] of WREATHS.entries()) {
      const geometry = petal(length, width);
      for (let i = 0; i < count; i++) {
        const holder = new Group();
        holder.rotation.y = ((i + k * 0.5) / count) * TAU;
        const mesh = new Mesh(geometry, material);
        mesh.position.set(0, up, 0.045);
        mesh.castShadow = true;
        holder.add(mesh);
        this.head.add(holder);
        this.petals.push({
          mesh,
          open: open + (hash(i, k) % 100) / 900,
          delay: (2 - k) * 0.12 + (i / count) * 0.05,
        });
      }
    }
    const green = new MeshStandardNodeMaterial({ color: 0x3f7a3c, roughness: 0.6 });
    const points: number[] = [];
    const index: number[] = [];
    for (let j = 0; j <= 12; j++)
      for (let i = 0; i <= 8; i++) {
        const y = j / 12;
        const a = (i / 8) * TAU;
        const r = lerp(0.034, 0.017, y);
        points.push(Math.cos(a) * r + Math.sin(y * 2.6) * 0.06, y * STEM, Math.sin(a) * r);
        if (i === 8 || j === 12) continue;
        const at = j * 9 + i;
        index.push(at, at + 9, at + 1, at + 1, at + 9, at + 10);
      }
    const tube = new BufferGeometry();
    tube.setAttribute('position', new BufferAttribute(new Float32Array(points), 3));
    tube.setIndex(index);
    tube.computeVertexNormals();
    this.stem = new Mesh(tube, green);
    this.stem.castShadow = true;
    // Three long leaves lean away from the stem.
    const blade = petal(0.62, 0.17);
    const leafy = new MeshStandardNodeMaterial({ color: 0x4f9348, roughness: 0.5 });
    leafy.side = DoubleSide;
    for (let i = 0; i < 3; i++) {
      const holder = new Group();
      holder.rotation.y = (i / 3) * TAU + 0.5;
      const leaf = new Mesh(blade, leafy);
      leaf.position.set(0, 0.05 + i * 0.09, 0.02);
      leaf.rotation.x = 0.5 + i * 0.12;
      leaf.castShadow = true;
      holder.add(leaf);
      this.stem.add(holder);
    }

    // Sparks rise in a slow spiral and go out near the glass.
    const count = 90;
    const spark = new MeshBasicNodeMaterial({
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const plane = new PlaneGeometry(1, 1);
    const seeds = new Float32Array(count).map((_, i) => (hash(i, 5) % 1000) / 1000);
    plane.setAttribute('seed', new InstancedBufferAttribute(seeds, 1));
    this.sparks = new InstancedMesh(plane, spark, count);
    const seed = attribute<'float'>('seed', 'float');
    const life = this.time.mul(seed.mul(0.05).add(0.07)).add(seed.mul(17)).fract().toVar();
    const angle = life.mul(5).add(seed.mul(61));
    const wide = life.mul(1.7).add(0.15).mul(seed.mul(0.8).add(0.5));
    // The planes look to the player, who mostly stands beside them. A dot has no other side.
    spark.positionNode = positionLocal
      .mul(
        float(0.05)
          .mul(life.oneMinus())
          .mul(smoothstep(0, 0.1, life)),
      )
      .add(
        vec3(sin(angle).mul(wide), life.mul(4.6).add(0.9), sin(angle.add(1.57)).mul(wide)),
      ) as never;
    const dot = Fn(() => smoothstep(0.5, 0, attribute<'vec2'>('uv', 'vec2').sub(0.5).length()))();
    spark.colorNode = mix(vec3(1, 0.7, 0.3), vec3(0.5, 1, 0.85), seed)
      .mul(dot)
      .mul(this.power)
      .mul(2.4) as never;
    for (let i = 0; i < count; i++) this.sparks.setMatrixAt(i, new Matrix4());
    this.sparks.frustumCulled = false;
    this.sparks.renderOrder = 14;
    this.group.add(this.stem, this.head, this.sparks);
    this.group.visible = false;
  }

  /** Seconds since the seed was planted. */
  get since(): number {
    return this.age;
  }

  /** `open` shows the flower at once, for whoever comes back. */
  plant(open = false): void {
    this.age = open ? 1000 : 0;
  }

  reset(): void {
    this.age = -1;
  }

  update(delta: number): void {
    this.group.visible = this.age >= 0;
    if (this.age < 0) {
      this.glow = 0;
      return;
    }
    this.age += delta;
    this.time.value += delta;
    const t = clamp(this.age / GROW, 0, 1);
    const tall = soft(0.02, 0.5, t);
    this.stem.scale.set(0.4 + 0.6 * tall, Math.max(0.01, tall), 0.4 + 0.6 * tall);
    this.head.position.set(Math.sin(2.6) * 0.06 * tall, STEM * tall - 0.03, 0);
    this.head.scale.setScalar(0.12 + 0.88 * soft(0.12, 0.72, t));
    for (const { mesh, open, delay } of this.petals)
      mesh.rotation.x = open * soft(0.42 + delay * 0.6, 0.86 + delay * 0.3, t) + 0.04;
    this.power.value =
      soft(0.05, 0.9, t) * (1 + 0.9 * Math.exp(-(((this.age - GROW * 0.9) / 0.9) ** 2)));
    this.glow = this.power.value;
    this.sparks.visible = t > 0.6;
  }
}
