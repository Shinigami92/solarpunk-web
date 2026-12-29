import { attribute, color, float, mix, positionLocal, smoothstep } from 'three/tsl';
import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardNodeMaterial,
  Quaternion,
  Shape,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from 'three/webgpu';
import { SUN } from '../gameplay/wishes/landing.ts';
import { BELLS } from '../gameplay/wishes/tune.ts';
import type { Neighbour } from '../world/life/neighbours.ts';
import type { Raster } from '../world/plan/raster.ts';
import { glowing, merged, metal, turned } from './kit.ts';
import { NEAR_LAYER } from './layers.ts';

const UP = new Vector3(0, 1, 0);
/** Metres up to which each thing is drawn. */
const HEARTS = 110;
const THINGS = 130;
/** From low to high, like the notes. */
export const BELL_COLORS = [0xff6a4d, 0xffb63c, 0x6fdc7c, 0x45c8f0, 0xb98cff] as const;

interface Spot {
  x: number;
  y: number;
  z: number;
}

const solid = (geometry: BufferGeometry, material: MeshStandardNodeMaterial): Mesh => {
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.layers.set(NEAR_LAYER);
  return mesh;
};

function heartShape(): BufferGeometry {
  const shape = new Shape();
  shape.moveTo(0, -0.5);
  shape.bezierCurveTo(-0.16, -0.3, -0.5, -0.1, -0.5, 0.17);
  shape.bezierCurveTo(-0.5, 0.38, -0.36, 0.5, -0.22, 0.5);
  shape.bezierCurveTo(-0.11, 0.5, -0.03, 0.43, 0, 0.33);
  shape.bezierCurveTo(0.03, 0.43, 0.11, 0.5, 0.22, 0.5);
  shape.bezierCurveTo(0.36, 0.5, 0.5, 0.38, 0.5, 0.17);
  shape.bezierCurveTo(0.5, -0.1, 0.16, -0.3, 0, -0.5);
  const geometry = new ExtrudeGeometry(shape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelSize: 0.09,
    bevelThickness: 0.12,
    bevelSegments: 6,
    curveSegments: 14,
  });
  return geometry.translate(0, 0, -0.04).scale(0.27, 0.27, 0.27);
}

/** A bent stem that carries a glass bell, like a lily of the valley. It leans towards +z. */
const STEM = new CatmullRomCurve3([
  new Vector3(0, 0, -0.12),
  new Vector3(0, 0.55, -0.2),
  new Vector3(0, 1.12, -0.13),
  new Vector3(0, 1.42, 0.12),
  new Vector3(0, 1.36, 0.36),
  new Vector3(0, 1.22, 0.4),
]);

const BELL = turned(
  [
    [0, 0.02],
    [0.05, 0.015],
    [0.1, -0.02],
    [0.13, -0.09],
    [0.145, -0.19],
    [0.175, -0.27],
    [0.235, -0.325],
    [0.228, -0.33],
    [0.165, -0.27],
    [0.13, -0.19],
    [0.115, -0.09],
    [0.08, -0.035],
    [0, -0.015],
  ],
  36,
);

/** The sun that Lea has painted, as a round piece of skin on the ground. */
function sunGeometry({ x, z }: Spot, height: Raster): BufferGeometry {
  const rings = 26;
  const sides = 96;
  const out = SUN * 1.3;
  const position: number[] = [0, height.sample(x, z), 0];
  const index: number[] = [];
  for (let i = 1; i <= rings; i++) {
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      const r = (i / rings) * out;
      const [px, pz] = [Math.cos(a) * r, Math.sin(a) * r];
      position.push(px, height.sample(x + px, z + pz), pz);
      const [b, c] = [(i - 1) * sides + 1, i * sides - sides + 1 - sides];
      const next = (k + 1) % sides;
      if (i === 1) index.push(0, 1 + next, 1 + k);
      else index.push(c + k, c + next, b + k, c + next, b + next, b + k);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

function sunMaterial(): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial({ roughness: 0.82, transparent: true });
  material.polygonOffset = true;
  material.polygonOffsetFactor = -3;
  material.polygonOffsetUnits = -3;
  material.depthWrite = false;
  const p = positionLocal.xz;
  const r = p.length().div(SUN).toVar();
  const angle = p.y.atan(p.x);
  // Twelve flames, every second one longer, around a disc of three rings
  const wave = angle.mul(12).cos().mul(0.5).add(0.5);
  const long = angle.mul(6).add(0.0001).cos().mul(0.5).add(0.5);
  const tip = float(0.86).add(wave.pow(1.6).mul(long.mul(0.16).add(0.22)));
  const flame = smoothstep(tip, tip.sub(0.02), r);
  const band = (from: number, to: number) =>
    smoothstep(from - 0.008, from + 0.008, r).mul(smoothstep(to + 0.008, to - 0.008, r));
  const [gold, red, cream] = [color(0xffb02e), color(0xf2603c), color(0xfff3d6)];
  const rings = mix(mix(gold, red, band(0.74, 0.84)), cream, band(0.58, 0.66));
  // The heart of the sun is where a perfect landing ends.
  const paint = mix(mix(rings, red, band(0.32, 0.4)), cream, smoothstep(0.328, 0.312, r));
  // Dry paint on stone and grass is never even.
  const grain = p.mul(9).x.sin().mul(p.mul(7.3).y.sin()).mul(0.05).add(0.95);
  material.colorNode = paint.mul(grain);
  material.opacityNode = flame.mul(0.94);
  return material;
}

/** Things that belong to the wishes of the neighbours. */
export class WishView {
  readonly group = new Group();
  private readonly hearts: InstancedMesh;
  private readonly bells = new Group();
  private readonly glow = new Float32Array(BELLS);
  private readonly shine: InstancedBufferAttribute;
  private readonly sun: Mesh;
  private readonly watch: Mesh;
  private readonly spots: { bells: Spot; sun: Spot };
  private readonly matrix = new Matrix4();
  private readonly turn = new Quaternion();
  private readonly spot = new Vector3();
  private readonly size = new Vector3();
  private readonly shown = new Map<string, number>();
  private time = 0;

  constructor(people: readonly Neighbour[], bells: readonly Spot[], sun: Spot, height: Raster) {
    const noor = people.find(({ id }) => id === 'noor')!;
    this.spots = { bells: noor, sun };
    const heart = new MeshStandardNodeMaterial({ color: 0xff7d6b, roughness: 0.25 });
    heart.emissiveNode = color(0xff5a4a).mul(0.85);
    this.hearts = new InstancedMesh(heartShape(), heart, people.length);
    this.hearts.frustumCulled = false;
    this.hearts.count = 0;
    this.hearts.layers.set(NEAR_LAYER);

    const stems = new InstancedMesh(
      merged(
        new TubeGeometry(STEM, 40, 0.024, 10),
        new CylinderGeometry(0.2, 0.26, 0.05, 32).translate(0, 0.025, -0.12),
        new TorusGeometry(0.2, 0.018, 8, 32).rotateX(Math.PI / 2).translate(0, 0.055, -0.12),
        new SphereGeometry(0.035, 16, 10).translate(0, 1.42, 0.12),
      ),
      metal(),
      BELLS,
    );
    this.shine = new InstancedBufferAttribute(this.glow, 1);
    const tints = new Float32Array(BELLS * 3);
    BELL_COLORS.forEach((hex, i) => new Color(hex).toArray(tints, i * 3));
    BELL.setAttribute('shine', this.shine);
    BELL.setAttribute('tone', new InstancedBufferAttribute(tints, 3));
    const glass = new MeshStandardNodeMaterial({ roughness: 0.16, side: 2 });
    const tone = attribute<'vec3'>('tone', 'vec3');
    glass.colorNode = tone.mul(0.8).add(0.08);
    glass.emissiveNode = tone.mul(attribute<'float'>('shine', 'float').mul(3.4).add(0.16));
    const cups = new InstancedMesh(BELL, glass, BELLS);
    bells.forEach(({ x, y, z }, i) => {
      // Lower notes have larger bells on higher stems.
      const scale = 1.18 - i * 0.09;
      this.turn.setFromAxisAngle(UP, Math.atan2(noor.x - x, noor.z - z) + Math.PI);
      this.size.setScalar(scale);
      this.matrix.compose(this.spot.set(x, y, z), this.turn, this.size);
      stems.setMatrixAt(i, this.matrix);
      this.matrix.multiply(new Matrix4().makeTranslation(0, 1.21, 0.4));
      cups.setMatrixAt(i, this.matrix);
    });
    for (const mesh of [stems, cups]) {
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.layers.set(NEAR_LAYER);
      this.bells.add(mesh);
    }

    this.sun = solid(sunGeometry(sun, height), sunMaterial());
    this.sun.position.set(sun.x, 0.035, sun.z);
    this.sun.castShadow = false;
    this.sun.renderOrder = 1;

    this.watch = new Mesh(
      merged(
        new CylinderGeometry(0.17, 0.17, 0.05, 36),
        new TorusGeometry(0.17, 0.03, 10, 40).rotateX(Math.PI / 2),
        new TorusGeometry(0.05, 0.014, 8, 20).rotateX(Math.PI / 2).translate(0, 0, 0.24),
        ...Array.from({ length: 9 }, (_, i) =>
          new TorusGeometry(0.032, 0.009, 6, 14)
            .rotateX(i % 2 ? 0.4 : Math.PI / 2)
            .translate(Math.sin(i * 0.5) * 0.12, 0, 0.3 + i * 0.05),
        ),
      ),
      glowing(0xffc25a, 5),
    );
    this.watch.layers.set(NEAR_LAYER);
    this.watch.visible = false;
    this.group.add(this.hearts, this.bells, this.sun, this.watch);
  }

  /** `waiting` are those who hope for some help, `lost` is where the watch lies. */
  update(
    delta: number,
    eye: Spot,
    waiting: readonly Neighbour[],
    glow: readonly number[] | undefined,
    lost: Spot | undefined,
  ): void {
    this.time += delta;
    const { hearts, matrix, spot, turn, size, shown, time } = this;
    const away = ({ x, z }: Spot): number => Math.hypot(x - eye.x, z - eye.z);
    let count = 0;
    for (const person of waiting) {
      const distance = away(person);
      const wanted = distance < HEARTS ? 1 : 0;
      const old = shown.get(person.id) ?? 0;
      const now = old + (wanted - old) * (1 - Math.exp(-5 * delta));
      shown.set(person.id, now);
      if (now < 0.02) continue;
      const beat = 1 + 0.09 * Math.max(0, Math.sin(time * 4.4 + person.x)) ** 3;
      turn.setFromAxisAngle(
        UP,
        Math.atan2(eye.x - person.x, eye.z - person.z) + Math.sin(time * 0.9 + person.z) * 0.5,
      );
      // Larger from far away, so that it can still be read as a heart.
      size.setScalar(now * beat * (1 + distance / 45));
      const high = person.look.stoop > 0 ? 1.62 : 1.78;
      const lift = high * person.look.scale + 0.42 + distance / 160 + Math.sin(time * 1.5) * 0.04;
      hearts.setMatrixAt(
        count++,
        matrix.compose(spot.set(person.x, person.y + lift, person.z), turn, size),
      );
    }
    hearts.count = count;
    hearts.visible = count > 0;
    if (count > 0) hearts.instanceMatrix.needsUpdate = true;

    this.bells.visible = away(this.spots.bells) < THINGS;
    this.sun.visible = away(this.spots.sun) < THINGS * 5;
    let changed = false;
    this.glow.forEach((old, i) => {
      const next = glow?.[i] ?? 0;
      changed ||= next !== old;
      this.glow[i] = next;
    });
    if (changed) this.shine.needsUpdate = true;

    this.watch.visible = lost !== undefined;
    if (!lost) return;
    this.watch.position.set(lost.x, lost.y + 0.05 + Math.sin(time * 1.3) * 0.02, lost.z);
    this.watch.rotation.set(0.5, time * 0.4, 0);
  }
}
