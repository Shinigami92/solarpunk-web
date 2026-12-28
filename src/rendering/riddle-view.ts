import {
  AdditiveBlending,
  BoxGeometry,
  Color,
  CylinderGeometry,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshBasicNodeMaterial,
  MeshStandardNodeMaterial,
  OctahedronGeometry,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type BufferGeometry,
  type Material,
} from 'three/webgpu';
import { attribute, sin, time, vec3 } from 'three/tsl';
import { raysOf, type Piece } from '../gameplay/light.ts';
import { MAIN_LEVELS } from '../gameplay/gardens.ts';
import { signOf, SIGNS, type Garden, type LightGardens } from '../gameplay/riddles.ts';
import { LIFT } from '../world/sites/common.ts';
import { SPACING } from '../world/sites/light.ts';
import { ceramic, merged, metal, turned, wing } from './kit.ts';
import { mirrorMaterial } from './site-view.ts';

/** Height of the light above the floor. It stays below the eyes, so that all of it can be seen. */
const HIGH = 1.32;
const PETALS = 6;
const NEAR = 320;
const UP = new Vector3(0, 1, 0);
const SIDE = new Vector3(0, 0, 1);

/** Colours of light by their bits. */
const LIGHT = [
  0x000000, 0xff2a18, 0x35ff4a, 0xffc414, 0x2456ff, 0xff2fd0, 0x18e4ff, 0xffe9c4,
] as const;

/** One kind of object, drawn with a single call for all gardens. */
class Many {
  readonly mesh: InstancedMesh;
  private readonly power: Float32Array | undefined;
  private used = 0;
  private readonly color = new Color();

  constructor(geometry: BufferGeometry, material: Material, capacity: number, lit = false) {
    this.mesh = new InstancedMesh(geometry, material, capacity);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    // The pieces move, so their first bounds would soon be wrong.
    this.mesh.frustumCulled = false;
    if (!lit) return;
    this.power = new Float32Array(capacity * 3);
    geometry.setAttribute('power', new InstancedBufferAttribute(this.power, 3));
  }

  start(): void {
    this.used = 0;
  }

  add(matrix: Matrix4, tint = 0, strength = 1): void {
    if (this.used >= this.mesh.instanceMatrix.count) return;
    this.mesh.setMatrixAt(this.used, matrix);
    if (this.power) {
      const { r, g, b } = this.color.set(tint);
      this.power.set([r * strength, g * strength, b * strength], this.used * 3);
    }
    this.used++;
  }

  finish(): void {
    this.mesh.count = this.used;
    this.mesh.visible = this.used > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.power) this.mesh.geometry.getAttribute('power').needsUpdate = true;
  }
}

/** Material that shines in the colour of its instance. */
function lamp(strength: number, color = 0x1a2422): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial({ color, roughness: 0.35 });
  material.emissiveNode = attribute<'vec3'>('power', 'vec3').mul(strength);
  return material;
}

function clear(strength: number, opacity: number): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial({
    color: 0xe8fbff,
    roughness: 0.04,
    metalness: 0.1,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  material.emissiveNode = attribute<'vec3'>('power', 'vec3').mul(strength);
  return material;
}

interface Shown {
  piece: Piece;
  x: number;
  y: number;
  z: number;
  /** Turn of a mirror, or how far something has opened. */
  value: number;
  goal: number;
  /** Pieces grow out of the floor when a level appears. */
  grown: number;
}

interface Scene {
  garden: Garden;
  version: number;
  level: number;
  shown: Shown[];
  moving: boolean;
}

/** Everything in the light gardens that moves or shines. */
export class RiddleView {
  readonly group = new Group();
  private readonly scenes: Scene[];
  private readonly matrix = new Matrix4();
  private readonly spot = new Vector3();
  private readonly turn = new Quaternion();
  private readonly tilt = new Quaternion();
  private readonly size = new Vector3(1, 1, 1);
  private readonly kinds: Record<
    | 'glass'
    | 'frame'
    | 'pane'
    | 'paneFrame'
    | 'prism'
    | 'filter'
    | 'stand'
    | 'horn'
    | 'mouth'
    | 'petal'
    | 'heart'
    | 'bud'
    | 'cage'
    | 'lock'
    | 'sign'
    | 'link'
    | 'core'
    | 'haze'
    | 'end'
    | 'prize',
    Many
  >;
  /** Mirror that the player could turn now. */
  private target = '';

  constructor(gardens: LightGardens) {
    this.scenes = gardens.list.map((garden) => ({
      garden,
      version: -1,
      level: -1,
      shown: [],
      moving: true,
    }));
    const flat = (radius: number, tube: number, sides = 40): BufferGeometry =>
      new TorusGeometry(radius, tube, 6, sides).rotateY(Math.PI / 2).translate(0, HIGH, 0);
    const haze = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
    haze.blending = AdditiveBlending;
    haze.colorNode = attribute<'vec3'>('power', 'vec3').mul(sin(time.mul(3)).mul(0.03).add(0.3));
    const core = new MeshBasicNodeMaterial();
    core.colorNode = attribute<'vec3'>('power', 'vec3').mul(2.6).add(vec3(0.06));
    const pillar: readonly (readonly [number, number])[] = [
      [0.5, 0],
      [0.48, 0.1],
      [0.26, 0.17],
      [0.12, 0.34],
      [0.09, HIGH - 0.72],
      [0.16, HIGH - 0.62],
      [0, HIGH - 0.6],
    ];
    const gold = lamp(1.6, 0xd7a552);
    gold.metalness = 0.9;
    gold.roughness = 0.25;
    const k = {
      glass: new Many(
        new CylinderGeometry(0.58, 0.58, 0.05, 32).rotateZ(Math.PI / 2).translate(0, HIGH, 0),
        mirrorMaterial(HIGH, 0.13),
        27,
      ),
      frame: new Many(
        merged(
          flat(0.61, 0.05),
          new TorusGeometry(0.72, 0.035, 6, 20, Math.PI)
            .rotateZ(Math.PI)
            .rotateY(Math.PI / 2)
            .translate(0, HIGH, 0),
          new CylinderGeometry(0.05, 0.05, 0.16, 10).translate(0, HIGH - 0.68, 0),
          new SphereGeometry(0.075, 12, 8).translate(0, HIGH + 0.72, 0),
        ),
        gold,
        27,
        true,
      ),
      pane: new Many(
        new CylinderGeometry(0.6, 0.6, 0.06, 6).rotateZ(Math.PI / 2).translate(0, HIGH, 0),
        clear(0.5, 0.34),
        9,
        true,
      ),
      paneFrame: new Many(
        merged(flat(0.63, 0.045, 6), new OctahedronGeometry(0.16).translate(0, HIGH + 0.76, 0)),
        metal(0xdfe9f2),
        9,
      ),
      prism: new Many(
        new CylinderGeometry(0.46, 0.46, 0.95, 3).translate(0, HIGH, 0),
        clear(0.7, 0.62),
        6,
        true,
      ),
      filter: new Many(
        new SphereGeometry(0.42, 28, 18).translate(0, HIGH, 0),
        clear(1.5, 0.6),
        6,
        true,
      ),
      stand: new Many(turned(pillar, 24), ceramic(), 80),
      horn: new Many(
        merged(
          new CylinderGeometry(0.44, 0.2, 0.7, 24, 1, true)
            .rotateZ(-Math.PI / 2)
            .translate(0.16, HIGH, 0),
          new SphereGeometry(0.32, 20, 14).translate(-0.24, HIGH, 0),
          new CylinderGeometry(0.16, 0.42, HIGH - 0.2, 20).translate(-0.2, (HIGH - 0.2) / 2, 0),
        ),
        ceramic(),
        9,
      ),
      mouth: new Many(
        new CylinderGeometry(0.4, 0.4, 0.05, 24).rotateZ(Math.PI / 2).translate(0.48, HIGH, 0),
        lamp(5),
        9,
        true,
      ),
      petal: new Many(
        wing(
          0.8,
          (t) => 0.52 * Math.sin(Math.PI * Math.min(1, 0.14 + t * 0.86)) ** 0.8,
          () => 0,
          (t) => 0.22 * t * (1 - t),
          0.1,
          6,
        ).translate(0, 0, -0.1),
        lamp(1, 0xfff4ea),
        PETALS * 14,
        true,
      ),
      heart: new Many(new SphereGeometry(0.15, 16, 12), lamp(6), 14, true),
      bud: new Many(
        new SphereGeometry(0.3, 20, 14).scale(1, 1.25, 1).translate(0, HIGH, 0),
        lamp(3.4, 0xd9e4dc),
        9,
        true,
      ),
      cage: new Many(
        merged(
          ...[0, 1, 2, 3].map((i) => {
            const a = ((i + 0.5) / 4) * Math.PI * 2;
            return new CylinderGeometry(0.045, 0.06, HIGH + 0.6, 8).translate(
              Math.cos(a) * 0.62,
              (HIGH + 0.6) / 2,
              Math.sin(a) * 0.62,
            );
          }),
          new TorusGeometry(0.62, 0.06, 6, 32).rotateX(Math.PI / 2).translate(0, HIGH + 0.6, 0),
        ),
        ceramic(),
        9,
      ),
      lock: new Many(new SphereGeometry(0.5, 28, 18), lamp(0.5, 0x24302f), 9, true),
      sign: new Many(
        new TorusGeometry(0.78, 0.05, 4, 44).rotateX(Math.PI / 2).scale(1, 0.4, 1),
        lamp(2.2),
        40,
        true,
      ),
      link: new Many(new BoxGeometry(1, 0.02, 0.07).translate(0.5, 0, 0), lamp(1.6), 40, true),
      core: new Many(new CylinderGeometry(0.036, 0.036, 1, 8, 1, true), core, 300, true),
      haze: new Many(new CylinderGeometry(0.13, 0.13, 1, 12, 1, true), haze, 300, true),
      end: new Many(new SphereGeometry(0.1, 12, 8), lamp(5), 60, true),
      prize: new Many(
        new OctahedronGeometry(0.42).scale(0.75, 1.3, 0.75),
        lamp(2.6, 0xdff6ff),
        12,
        true,
      ),
    };
    this.kinds = k;
    for (const { mesh } of [k.core, k.haze, k.end, k.link, k.sign, k.pane, k.prism, k.filter]) {
      mesh.castShadow = mesh.receiveShadow = false;
    }
    for (const { mesh } of Object.values(k)) this.group.add(mesh);
    k.haze.mesh.renderOrder = 7;
    this.update(0, gardens.list[0]!.spec.x, gardens.list[0]!.spec.z);
  }

  private pose(x: number, y: number, z: number, yaw = 0, scale = 1, tilt = 0): Matrix4 {
    this.turn.setFromAxisAngle(UP, yaw);
    if (tilt !== 0) this.turn.multiply(this.tilt.setFromAxisAngle(SIDE, tilt));
    return this.matrix.compose(this.spot.set(x, y, z), this.turn, this.size.setScalar(scale));
  }

  /** Where a piece wants to be now. */
  private goalOf(scene: Scene, piece: Piece, index: number): number {
    const { riddle, traced } = scene.garden;
    if (piece.kind === 'mirror') {
      const turn = riddle.turns[riddle.mirrors.indexOf(piece)]!;
      return ((turn === 0 ? -1 : 1) * Math.PI) / 4;
    }
    const light = traced.light[index]!;
    if (piece.kind === 'flower') return light === piece.color ? 1 : 0;
    if (piece.kind === 'gate') return traced.open.has(piece.gate) ? 1 : 0;
    return light > 0 ? 1 : 0;
  }

  private refresh(scene: Scene): void {
    const { garden } = scene;
    const { pieces } = garden.riddle.level;
    const { level } = garden;
    const fresh = scene.level !== level;
    if (fresh) {
      scene.shown = pieces.map((piece, i) => {
        const goal = this.goalOf(scene, piece, i);
        const place = garden.place(piece);
        const first = scene.level < 0;
        return {
          piece,
          x: place.x,
          z: place.z,
          y: garden.y + LIFT,
          value: goal,
          goal,
          grown: first ? 1 : -i * 0.06,
        };
      });
      scene.level = level;
    }
    scene.shown.forEach((item, i) => (item.goal = this.goalOf(scene, item.piece, i)));
    scene.version = garden.version;
    scene.moving = true;
  }

  /** `target` is the control in front of the player, if there is one. */
  update(delta: number, x: number, z: number, target = ''): void {
    let dirty = target !== this.target;
    this.target = target;
    let near = false;
    for (const scene of this.scenes) {
      const { spec, version, level } = scene.garden;
      if (Math.hypot(spec.x - x, spec.z - z) > NEAR) continue;
      near = true;
      if (scene.version !== version || scene.level !== level) this.refresh(scene);
      if (scene.moving) dirty = true;
    }
    this.group.visible = near;
    if (!near || !dirty) return;
    const share = 1 - Math.exp(-9 * delta);
    for (const kind of Object.values(this.kinds)) kind.start();
    for (const scene of this.scenes) {
      scene.moving = false;
      for (const item of scene.shown) {
        const gap = item.goal - item.value;
        item.value += Math.abs(gap) < 0.002 ? gap : gap * share;
        item.grown = Math.min(1, item.grown + delta * 1.6);
        if (item.value !== item.goal || item.grown < 1) scene.moving = true;
        this.draw(scene, item);
      }
      this.drawLinks(scene);
      this.drawLight(scene);
      this.drawPrizes(scene);
    }
    for (const kind of Object.values(this.kinds)) kind.finish();
  }

  private draw(scene: Scene, { piece, x, y, z, value, grown }: Shown): void {
    const k = this.kinds;
    const { garden } = scene;
    const t = Math.max(0, grown);
    const scale = t * t * (3 - 2 * t);
    if (scale <= 0) return;
    const sign = signOf(piece);
    if (sign !== undefined) k.sign.add(this.pose(x, y + 0.03, z), SIGNS[sign], 1);
    if (piece.kind === 'mirror') {
      const chosen = this.target === `riddle-${garden.id}-${garden.riddle.mirrors.indexOf(piece)}`;
      k.stand.add(this.pose(x, y, z, 0, scale));
      const pose = this.pose(x, y, z, value, scale);
      k.glass.add(pose);
      k.frame.add(pose, 0xffb84a, chosen ? 1.2 : 0.06);
      return;
    }
    if (piece.kind === 'lantern') {
      const pose = this.pose(x, y, z, (-piece.way * Math.PI) / 2, scale);
      k.horn.add(pose);
      k.mouth.add(pose, LIGHT[piece.color]);
      return;
    }
    if (piece.kind === 'gate') {
      k.cage.add(this.pose(x, y, z, 0, scale));
      k.lock.add(
        this.pose(x, y + HIGH, z, 0, scale * Math.max(0.001, 1 - value)),
        SIGNS[sign!],
        0.5,
      );
      return;
    }
    if (piece.kind === 'crystal') k.stand.add(this.pose(x, y, z, 0, scale));
    else {
      // These need a longer stem than the mirrors with their frames.
      this.pose(x, y, z, 0, scale);
      k.stand.add(this.matrix.scale(TALL));
    }
    if (piece.kind === 'crystal') {
      const pose = this.pose(x, y, z, ((piece.turn === 0 ? -1 : 1) * Math.PI) / 4, scale);
      k.pane.add(pose, 0xbfefff, 0.15 + value * 0.35);
      k.paneFrame.add(pose);
    } else if (piece.kind === 'prism') {
      k.prism.add(this.pose(x, y, z, 0, scale), 0xe6d2ff, 0.2 + value * 0.4);
    } else if (piece.kind === 'glass') {
      k.filter.add(this.pose(x, y, z, 0, scale), LIGHT[piece.color], 0.3 + value * 0.4);
    } else if (piece.kind === 'bud') {
      k.bud.add(this.pose(x, y, z, 0, scale), SIGNS[sign!], 0.12 + value);
    } else {
      // Petals show the colour that the flower waits for, and open when it arrives.
      for (let i = 0; i < PETALS; i++) {
        const yaw = (i / PETALS) * Math.PI * 2;
        const lean = -0.12 - value * 1.02;
        const out = 0.1;
        this.turn.setFromAxisAngle(UP, yaw).multiply(this.tilt.setFromAxisAngle(FORTH, -lean));
        this.matrix.compose(
          this.spot.set(x + Math.sin(yaw) * out, y + HIGH - 0.44, z + Math.cos(yaw) * out),
          this.turn,
          this.size.setScalar(scale),
        );
        k.petal.add(this.matrix, LIGHT[piece.color], 0.22 + value * 0.9);
      }
      k.heart.add(this.pose(x, y + HIGH - 0.12, z, 0, scale), LIGHT[piece.color], 0.12 + value);
    }
  }

  /** Lines on the floor connect mirrors that turn together, and buds with their gates. */
  private drawLinks({ garden, shown }: Scene): void {
    SIGNS.forEach((tint, sign) => {
      const items = shown.filter(({ piece }) => signOf(piece) === sign);
      for (let i = 1; i < items.length; i++) {
        const a = items[i - 1]!;
        const b = items[i]!;
        const same = (a.piece.kind === 'mirror') === (b.piece.kind === 'mirror');
        if (!same || b.grown < 1) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const length = Math.hypot(dx, dz) - 1.6;
        if (length <= 0) continue;
        this.turn.setFromAxisAngle(UP, -Math.atan2(dz, dx));
        const far = 0.8 / Math.hypot(dx, dz);
        this.matrix.compose(
          this.spot.set(a.x + dx * far, garden.y + LIFT + 0.04, a.z + dz * far),
          this.turn,
          this.size.set(length, 1, 1),
        );
        this.kinds.link.add(this.matrix, tint, 0.7);
      }
    });
  }

  private drawLight({ garden, shown }: Scene): void {
    if (shown.some(({ grown }) => grown < 0.8)) return;
    const { size } = garden.riddle.level;
    const y = garden.y + LIFT + HIGH;
    for (const { x, z, axis, color } of raysOf(garden.traced, size)) {
      const at = axis === 0 ? x : z;
      const from = at < 0 ? 0.55 : 0;
      const to = at === size - 1 ? 0.45 : 1;
      const a = garden.place({ x: x + (axis ? 0 : from), z: z + (axis ? from : 0) });
      const b = garden.place({ x: x + (axis ? 0 : to), z: z + (axis ? to : 0) });
      this.matrix.compose(
        this.spot.set((a.x + b.x) / 2, y, (a.z + b.z) / 2),
        axis ? ALONG_Z : ALONG_X,
        this.size.set(1, (to - from) * SPACING, 1),
      );
      this.kinds.core.add(this.matrix, LIGHT[color]);
      this.kinds.haze.add(this.matrix, LIGHT[color]);
      if (from > 0) this.kinds.end.add(this.pose(a.x, y, a.z), LIGHT[color]);
      if (to < 1) this.kinds.end.add(this.pose(b.x, y, b.z), LIGHT[color]);
    }
  }

  /** A light crystal floats over a gate of the garden for every solved level. */
  private drawPrizes({ garden }: Scene): void {
    const { spec, crystals, y } = garden;
    for (let i = 0; i < MAIN_LEVELS; i++) {
      const a = (i / MAIN_LEVELS) * Math.PI * 2;
      const on = i < crystals;
      this.kinds.prize.add(
        this.pose(spec.x + Math.cos(a) * 14.3, y + 6.5, spec.z + Math.sin(a) * 14.3),
        on ? 0x8ff4ff : 0x2a4a52,
        on ? 2.2 : 0.3,
      );
    }
  }
}

const FORTH = new Vector3(1, 0, 0);
const TALL = new Vector3(1, 1.27, 1);
const ALONG_X = new Quaternion().setFromUnitVectors(UP, new Vector3(1, 0, 0));
const ALONG_Z = new Quaternion().setFromUnitVectors(UP, new Vector3(0, 0, 1));
