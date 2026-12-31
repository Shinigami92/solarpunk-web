import { foliage } from './foliage.ts';
import {
  Fn,
  If,
  abs,
  cameraPosition,
  float,
  floor,
  fract,
  fwidth,
  max,
  min,
  mix,
  positionGeometry,
  positionViewDirection,
  normalView,
  positionWorld,
  select,
  sin,
  smoothstep,
  step,
  varying,
  vec2,
  vec3,
  attribute,
} from 'three/tsl';
import {
  BufferAttribute,
  BufferGeometry,
  Group,
  Mesh,
  MeshStandardNodeMaterial,
  type Material,
  type Node,
} from 'three/webgpu';
import { CABIN } from '../../world/life/cabin.ts';
import {
  GAUGE,
  sampleTrack,
  SECTION,
  sectionPose,
  SECTIONS,
  TRAM_WIDTH,
  Trams,
  type SectionPose,
  type Track,
  type TramPose,
} from '../../world/life/tram.ts';
import { lerp } from '../../world/random.ts';
import { Moving, movingPosition, ownValues } from './moving.ts';
import type { Vehicle } from './index.ts';
import { TramDisplays } from './tram-displays.ts';
import { accentOf, createDetailedMaterial, createGlassMaterial, livery } from './tram-material.ts';
import { BOTTOM, buildDetailed, girth, TOP } from './tram-model.ts';
import { Weave, type WeaveMesh } from './weave.ts';

type F = Node<'float'>;
type V3 = Node<'vec3'>;

/** Trams this close to the player have doors, seats and real windows. */
const DETAILED = { from: 46, to: 52 } as const;
const KIND = { shell: 0, dark: 1, garden: 2, lamp: 3 } as const;
const TAU = Math.PI * 2;
/** The wall behind the driver, along the section. */
const CAB_WALL = CABIN.partition;

const kind = (value: number) => (): number[] => [value];

/** Outline of the tram: a rounded box that leans in towards the roof. */
function outline(s: number, shrink: number): [number, number] {
  const a = s * TAU;
  const pow = (v: number): number => Math.sign(v) * Math.abs(v) ** 0.42;
  const y = (BOTTOM + TOP) / 2 + (pow(Math.sin(a)) * (TOP - BOTTOM)) / 2;
  return [Math.sign(Math.cos(a)) * girth(y) * shrink, y];
}

/** A section as it looks from afar. */
export function buildSection(cab: boolean): WeaveMesh {
  const w = new Weave([['kind', 1]]);
  const back = -SECTION / 2 + 0.22;
  const front = cab ? SECTION / 2 - 2.1 : SECTION / 2 - 0.22;
  // The first rows bend around the end, or one could look into the hull beside the joint.
  const ends = [
    [back, 0.89],
    [back, 1],
    [back + 0.06, 1],
  ] as const;
  const straight: (readonly [z: number, shrink: number])[] = cab
    ? [...ends, [-2.6, 1], [-0.8, 1], [0.9, 1], [front, 1]]
    : [...ends, [0, 1], [front - 0.06, 1], [front, 1], [front, 0.89]];
  const rows = cab ? 22 : 6;
  w.grid(
    rows,
    56,
    (t, s) => {
      const body = cab ? 0.3 : 1;
      if (t <= body) {
        const [z, shrink] = straight[Math.round(t * rows)]!;
        const [x, y] = outline(s, shrink);
        return [x, 1.7 + (y - 1.7) * shrink, z];
      }
      // The nose narrows in a long curve. It reaches farther at the bottom than at the roof.
      const a = ((t - body) / (1 - body)) * (Math.PI / 2);
      const shrink = Math.max(0.0001, Math.max(0, Math.cos(a)) ** 0.62);
      const [x, y] = outline(s, 1);
      const middle = 1.35;
      const height = middle + (y - middle) * shrink;
      const high = Math.max(0, (height - BOTTOM) / (TOP - BOTTOM));
      const reach = 2.25 - 0.95 * high ** 1.5;
      return [x * Math.max(0, Math.cos(a)) ** 0.5, height, front + Math.sin(a) * reach];
    },
    kind(KIND.shell),
    { closed: true, flip: false },
  );
  // Folding joints between the sections.
  for (const z of cab ? [-1] : [-1, 1]) {
    w.grid(
      7,
      40,
      (t, s) => {
        const [x, y] = outline(s, 0.93 - (Math.round(t * 7) % 2) * 0.03);
        const high = 1.8 + (y - 1.8) * 0.94;
        return [x, high, z * (SECTION / 2 - 0.24 + t * 0.28)];
      },
      kind(KIND.dark),
      { closed: true, flip: z < 0 },
    );
  }
  // Wheels hide behind a skirt that ends above the street.
  for (const z of cab ? [-2.3, 1.5] : [-2.4, 2.4]) {
    w.block([0, 0.14, z], [0.98, 0.14, 0.95], kind(KIND.dark), 2, 0.3);
  }
  // A garden with solar cells around it on the roof.
  const span = cab ? 2.2 : 3.6;
  const middle = cab ? -1.5 : 0;
  w.block([0, TOP + 0.03, middle], [0.78, 0.12, span + 0.2], kind(KIND.dark), 2, 0.35);
  const bushes = cab ? 24 : 38;
  for (let i = 0; i < bushes; i++) {
    const u = (i + 0.5) / bushes;
    const bump = 0.13 + 0.09 * Math.sin(i * 2.4) + 0.04 * Math.sin(i * 5.1);
    w.block(
      [0.52 * Math.sin(i * 3.7), TOP + 0.12, middle + lerp(-span, span, u)],
      [0.24 + bump * 0.7, bump, 0.26 + bump * 0.6],
      kind(KIND.garden),
      2,
      0.9,
    );
  }
  if (cab) {
    // The sun on the nose hides where the hull comes together.
    w.block([0, 1.35, front + 2.1], [0.12, 0.12, 0.05], kind(KIND.lamp), 4, 1);
    for (const x of [-1, 1]) {
      w.block([x * 0.56, 0.78, front + 2.06], [0.12, 0.12, 0.05], kind(KIND.lamp), 3, 1);
      w.block([x * 0.84, 0.78, front + 1.88], [0.075, 0.075, 0.05], kind(KIND.lamp), 3, 1);
    }
  }
  return w.build();
}

/** What is behind the windows: seats, people, a lit ceiling and the windows of the other side. */
const cabin = Fn(([place, ray, dusk, seed]: [V3, V3, F, F]): V3 => {
  const d = ray.toVar();
  const side = select(d.x.greaterThan(0), float(1), float(-1)).toVar();
  const far = float(1.12);
  const toWall = side.mul(far).sub(place.x).div(d.x).abs().toVar();
  const toCeiling = select(
    d.y.greaterThan(0.001),
    float(2.96).sub(place.y).div(max(d.y, 0.001)),
    float(99),
  ).toVar();
  const toFloor = select(
    d.y.lessThan(-0.001),
    float(0.62).sub(place.y).div(min(d.y, -0.001)),
    float(99),
  ).toVar();
  const t = min(toWall, min(toCeiling, toFloor)).toVar();
  const hit = place.add(d.mul(t)).toVar();
  const light = mix(float(0.4), 1.15, dusk);
  const warm = vec3(1, 0.79, 0.52);
  // Blurred houses below a bright sky.
  const street = sin(hit.z.mul(0.9).add(seed.mul(5)))
    .mul(0.12)
    .add(sin(hit.z.mul(2.3)).mul(0.06));
  const sky = smoothstep(1.55, 2.25, hit.y.add(street));
  const outside = mix(
    mix(vec3(0.3, 0.27, 0.22), vec3(0.6, 0.72, 0.8), sky),
    mix(vec3(0.09, 0.05, 0.03), vec3(0.02, 0.035, 0.085), sky),
    dusk,
  );
  const wall = mix(vec3(0.62, 0.52, 0.4), vec3(0.4, 0.22, 0.12), step(hit.y, 1.1));
  const frame = step(0.045, fract(hit.z.div(1.55)).sub(0.5).abs().sub(0.5).negate().mul(1.55));
  const open = step(1.2, hit.y).mul(step(hit.y, 2.62)).mul(frame);
  const color = mix(wall.mul(light).mul(warm), outside, open).toVar();
  If(toCeiling.equal(t), () => {
    const strip = smoothstep(0.16, 0.12, hit.x.abs().sub(0.55).abs());
    color.assign(mix(vec3(0.62, 0.55, 0.44).mul(light), warm.mul(mix(float(1.1), 5, dusk)), strip));
  });
  If(toFloor.equal(t), () => {
    color.assign(vec3(0.16, 0.13, 0.1).mul(light));
  });
  // Two rows of seats with some passengers stand in the way.
  for (const x of [0.62, -0.62]) {
    const s = float(x).sub(place.x).div(d.x).toVar();
    const p = place.add(d.mul(s)).toVar();
    const cell = p.z.div(1.55).add(0.25).toVar();
    const id = floor(cell);
    const local = vec2(fract(cell).sub(0.5).mul(1.55), p.y).toVar();
    const seat = max(abs(local.x).sub(0.27), abs(local.y.sub(1.02)).sub(0.34)).sub(0.09);
    const who = fract(
      sin(
        id
          .mul(12.99)
          .add(seed.mul(7.7))
          .add(x * 31),
      ).mul(43758.5),
    ).toVar();
    // People are flat, so whoever looks along the rows must not see them.
    const across = abs(d.x).greaterThan(0.5);
    const head = vec2(local.x.sub(0.02), local.y.sub(1.94)).length().sub(0.115);
    const body = vec2(local.x, max(abs(local.y.sub(1.52)).sub(0.14), 0))
      .length()
      .sub(0.2);
    const inside = s.greaterThan(0).and(s.lessThan(t));
    const cloth = vec3(fract(who.mul(17.3)), fract(who.mul(41.7)).mul(0.7), fract(who.mul(73.1)))
      .mul(0.5)
      .add(vec3(0.14, 0.1, 0.08));
    If(inside.and(across).and(who.greaterThan(0.45)).and(head.lessThan(0)), () => {
      const round = float(1).sub(head.add(0.115).div(0.115).pow(2)).max(0).sqrt();
      color.assign(vec3(0.24, 0.13, 0.08).mul(light).mul(round.mul(0.9).add(0.35)));
    });
    If(inside.and(across).and(who.greaterThan(0.45)).and(body.lessThan(0)), () => {
      const round = float(1).sub(body.add(0.2).div(0.2).pow(2)).max(0).sqrt();
      color.assign(cloth.mul(light).mul(warm).mul(round.mul(0.7).add(0.25)));
    });
    If(inside.and(seat.lessThan(0)), () => {
      const padding = smoothstep(0.6, 1.5, p.y).mul(0.7).add(0.15);
      color.assign(vec3(0.07, 0.2, 0.19).mul(light).mul(padding));
    });
  }
  return color;
});

function createMaterial(dusk: Node<'float'>): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial();
  material.positionNode = movingPosition();
  const p = varying(positionGeometry);
  const part = varying(attribute<'float'>('kind', 'float'));
  // View ray in the space of the section.
  const rows = [0, 1, 2].map((i) => attribute<'vec4'>(`now${i}`, 'vec4').xyz);
  const axisX = varying(vec3(rows[0]!.x, rows[1]!.x, rows[2]!.x));
  const axisY = varying(vec3(rows[0]!.y, rows[1]!.y, rows[2]!.y));
  const axisZ = varying(vec3(rows[0]!.z, rows[1]!.z, rows[2]!.z));
  const away = positionWorld.sub(cameraPosition).normalize();
  const ray = vec3(axisX.dot(away), axisY.dot(away), axisZ.dot(away));
  const is = (value: number) => part.sub(value).abs().lessThan(0.5);
  const soft = max(fwidth(p.y), 0.002);
  const band = (from: number | F, to: number | F): F => {
    const start = float(from as number) as unknown as F;
    const end = float(to as number) as unknown as F;
    return smoothstep(start.sub(soft), start.add(soft), p.y).mul(
      smoothstep(end.add(soft), end.sub(soft), p.y),
    ) as unknown as F;
  };
  const cabFront = ownValues.x;
  const nose = smoothstep(2.5, 3.6, p.z).mul(cabFront);
  // The windscreen begins early at the sides and late in the middle of the roof.
  const brow = p.x.abs().div(1.25).oneMinus().max(0).pow(0.8).mul(0.62).add(2.84);
  const screen = smoothstep(brow, brow.add(0.03), p.z)
    .mul(smoothstep(1.42, 1.45, p.y))
    .mul(cabFront);
  const pillar = smoothstep(0.045, 0.03, fract(p.z.div(3.1).add(0.5)).sub(0.5).abs().mul(3.1)).mul(
    nose.oneMinus(),
  );
  const side = smoothstep(2.3, 2.26, p.z).max(cabFront.oneMinus());
  const glass = band(1.12, 2.5)
    .mul(pillar.oneMinus())
    .mul(side)
    .max(screen)
    .mul(select(is(KIND.shell), float(1), float(0)));
  const isGlass = glass.greaterThan(0.5);
  const roof = smoothstep(3.02, 3.06, p.y).mul(nose.oneMinus());
  // Brass around the windscreen, at least as wide as a pixel
  const thin = max(fwidth(p.z), 0.05);
  const rim = smoothstep(brow.sub(thin), brow, p.z)
    .mul(smoothstep(1.42, 1.45, p.y))
    .max(band(1.36, 1.42).mul(nose))
    .mul(cabFront);
  const cells = smoothstep(0.03, 0.05, fract(p.z.mul(2.6)).sub(0.5).abs().mul(-1).add(0.5)).mul(
    smoothstep(0.03, 0.05, fract(p.x.mul(2.6)).sub(0.5).abs().mul(-1).add(0.5)),
  );
  const line = band(2.83, 2.86);
  const door = smoothstep(0.02, 0.008, p.z.sub(-0.4).abs().sub(0.72).abs())
    .mul(band(0.42, 2.8))
    .mul(select(p.x.abs().greaterThan(0.9), float(1), float(0)));
  const accent = accentOf(ownValues.y as unknown as F);

  material.colorNode = Fn(() => {
    const color = vec3(livery(p as unknown as V3, accent)).toVar();
    color.assign(mix(color, mix(vec3(0.3, 0.34, 0.34), vec3(0.012, 0.05, 0.085), cells), roof));
    color.assign(mix(color, vec3(0.08), door.mul(0.8)));
    color.assign(mix(color, vec3(0.62, 0.43, 0.2), rim));
    color.assign(select(isGlass, vec3(0.012, 0.022, 0.024), color));
    color.assign(select(is(KIND.dark), vec3(0.035, 0.036, 0.038), color));
    const plants = foliage(p as unknown as V3, 15, vec3(0.95, 0.5, 0.62) as unknown as V3, 1);
    color.assign(select(is(KIND.garden), plants as never, color));
    return color;
  })();
  material.roughnessNode = select(
    is(KIND.garden),
    float(0.9),
    select(isGlass, float(0.06), mix(float(0.27), 0.14, roof)),
  ) as never;
  material.metalnessNode = float(0) as never;
  material.emissiveNode = Fn(() => {
    const glow = vec3(0).toVar();
    If(isGlass, () => {
      const facing = positionViewDirection.dot(normalView).clamp();
      glow.assign(
        (cabin as unknown as (a: V3, b: V3, c: F, d: F) => V3)(
          p as unknown as V3,
          ray as unknown as V3,
          dusk as unknown as F,
          ownValues.z as unknown as F,
        )
          .mul(mix(float(0.25), 0.82, facing))
          .mul(vec3(0.86, 1, 0.97)),
      );
    });
    const shell = select(is(KIND.shell), float(1), float(0));
    glow.addAssign(
      vec3(1, 0.8, 0.5)
        .mul(line.mul(shell))
        .mul(mix(float(0.35), 4.2, dusk)),
    );
    // Behind the windscreen is the wooden wall of the cab with a small window.
    If(isGlass.and(screen.greaterThan(0.5)), () => {
      const s = float(CAB_WALL).sub(p.z).div(min(ray.z, -0.05));
      const hit = p.add(ray.mul(s)).toVar();
      const window = step(hit.x.abs(), 0.5).mul(step(1.25, hit.y)).mul(step(hit.y, 2.1));
      const wood = vec3(0.5, 0.235, 0.09).mul(mix(float(0.85), 0.35, dusk));
      const beyond = mix(vec3(0.3, 0.21, 0.12), vec3(0.5, 0.36, 0.2), dusk);
      const facing = positionViewDirection.dot(normalView).clamp();
      glow.assign(mix(wood, beyond, window).mul(mix(float(0.3), 1, facing)));
    });
    const lamp = select(is(KIND.lamp), float(1), float(0));
    glow.addAssign(
      mix(vec3(1, 0.16, 0.07), vec3(1, 0.93, 0.8), ownValues.w)
        .mul(lamp)
        .mul(mix(float(1.2), 7, dusk)),
    );
    return glow;
  })();
  return material;
}

/** Four bands along the tracks: the rails, or the stone beds in which they lie. */
export function buildBands(tracks: readonly Track[], half: number, height: number): BufferGeometry {
  const position: number[] = [];
  const index: number[] = [];
  const pose: TramPose = { x: 0, y: 0, z: 0, dx: 1, dz: 0 };
  for (const track of tracks) {
    for (const direction of [1, -1]) {
      for (const offset of [-GAUGE, GAUGE]) {
        let before = -1;
        for (let at = 0; at <= track.length; at += 2) {
          sampleTrack(track, at, direction, pose);
          const first = position.length / 3;
          for (const side of [-1, 1]) {
            // The pose looks along the way of the tram, but the band always runs the same way.
            const shift = offset + side * half * direction;
            position.push(pose.x - pose.dz * shift, pose.y + height, pose.z + pose.dx * shift);
          }
          if (before >= 0) {
            const [a, b, c, d] = [before, before + 1, first, first + 1];
            index.push(a, b, c, b, d, c);
          }
          before = first;
        }
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute(
    'normal',
    new BufferAttribute(
      new Float32Array(position.length).map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  geometry.setIndex(index);
  return geometry;
}

/** Draws the trams and their rails. */
export class TramView {
  readonly group = new Group();
  readonly sim: Trams;
  readonly vehicles: Vehicle[];
  /** Copies far away, one mesh for sections with a cab and one for those without. */
  private readonly far: readonly [cabs: Moving, middles: Moving];
  /** Copies near the player. */
  private readonly shells: readonly [cabs: Moving, middles: Moving];
  private readonly parts: readonly [cabs: Moving, middles: Moving];
  private readonly panes: readonly [cabs: Moving, middles: Moving];
  private readonly displays: TramDisplays;
  private readonly detailed: Uint8Array;
  private readonly rails: Mesh;
  private readonly beds: Mesh;
  private readonly pose: SectionPose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };

  constructor(sim: Trams, dusk: Node<'float'>) {
    this.sim = sim;
    const count = sim.trams.length;
    const pair = (
      meshes: readonly [WeaveMesh, WeaveMesh],
      material: Material,
      name: string,
    ): [Moving, Moving] => [
      new Moving(meshes[0], material, count * 2, `${name}-cabs`),
      new Moving(meshes[1], material, count * (SECTIONS - 2), `${name}-middles`),
    ];
    this.far = pair([buildSection(true), buildSection(false)], createMaterial(dusk), 'tram');
    const [cab, middle] = [buildDetailed(0), buildDetailed(1)];
    const detail = createDetailedMaterial(dusk);
    this.shells = pair([cab.shell, middle.shell], detail, 'tram-shell');
    this.parts = pair([cab.parts, middle.parts], detail, 'tram-parts');
    for (const { mesh } of this.parts) mesh.castShadow = false;
    this.panes = pair([cab.glass, middle.glass], createGlassMaterial(), 'tram-glass');
    for (const { mesh } of this.panes) {
      mesh.castShadow = false;
      mesh.renderOrder = 12;
    }
    this.displays = new TramDisplays(sim);
    this.detailed = new Uint8Array(count);
    this.rails = new Mesh(
      buildBands(sim.tracks, 0.035, 0.055),
      new MeshStandardNodeMaterial({ color: 0x4c4a48, roughness: 0.42, metalness: 0.7 }),
    );
    this.beds = new Mesh(
      buildBands(sim.tracks, 0.15, 0.035),
      new MeshStandardNodeMaterial({ color: 0xb9b2a4, roughness: 0.85 }),
    );
    this.beds.name = 'tram-beds';
    this.beds.receiveShadow = true;
    this.rails.name = 'tram-rails';
    this.rails.receiveShadow = true;
    this.group.add(...this.all.map(({ mesh }) => mesh), this.rails, this.beds);
    // One entry per section, so that the boxes follow the bends.
    this.vehicles = sim.trams.flatMap(() =>
      Array.from({ length: SECTIONS }, () => ({
        kind: 'tram',
        x: 0,
        y: 0,
        z: 0,
        angle: 0,
        length: SECTION,
        width: TRAM_WIDTH,
        speed: 0,
      })),
    );
  }

  private get all(): Moving[] {
    return [...this.far, ...this.shells, ...this.parts, ...this.panes, ...this.displays.all];
  }

  update(delta: number, player: { x: number; y: number; z: number }): void {
    this.sim.update(delta, player);
    const moving = this.all;
    for (const copies of moving) copies.begin();
    const { pose, detailed } = this;
    this.sim.trams.forEach((tram, t) => {
      const { direction, doors, side } = tram;
      // The whole tram changes at once, or its joints wouldn't fit.
      let distance = Infinity;
      for (let i = 0; i < SECTIONS; i++) {
        sectionPose(tram, i, pose);
        distance = Math.min(distance, Math.hypot(pose.x - player.x, pose.z - player.z));
      }
      const before = detailed[t] === 1;
      const near = distance < (before ? DETAILED.to : DETAILED.from);
      detailed[t] = near ? 1 : 0;
      for (let i = 0; i < SECTIONS; i++) {
        const { x, y, z, yaw, pitch } = sectionPose(tram, i, pose);
        // Section 0 is the first one in the direction +1, and the last one stands the other way.
        const turned = i === SECTIONS - 1;
        const cab = i === 0 || turned;
        const form = cab ? 0 : 1;
        const copy = cab ? t * 2 + (turned ? 1 : 0) : t * (SECTIONS - 2) + i - 1;
        const angle = turned ? yaw + Math.PI : yaw;
        const slope = turned ? -pitch : pitch;
        const front = turned === this.sim.leaves(tram) < 0 ? 1 : 0;
        const paint = t % 2;
        const seed = t + i * 0.4 + 0.1;
        this.far[form].put(
          copy,
          x,
          y,
          z,
          angle,
          slope,
          0,
          near ? 0 : 1,
          cab ? 1 : 0,
          paint,
          seed,
          front,
        );
        const open = doors * side * (turned ? -1 : 1);
        const detail = [this.shells[form], this.parts[form], this.panes[form]];
        for (const copies of detail) {
          copies.put(copy, x, y, z, angle, slope, 0, near ? 1 : 0, paint, seed, front, open);
        }
        this.displays.put(form, copy, tram, x, y, z, angle, slope, near);
        if (near !== before) {
          for (const copies of [this.far[form], ...detail]) copies.jump(copy);
        }
        const vehicle = this.vehicles[t * SECTIONS + i]!;
        vehicle.x = x;
        vehicle.y = y;
        vehicle.z = z;
        vehicle.angle = direction > 0 ? yaw : yaw + Math.PI;
        vehicle.body = yaw;
        vehicle.speed = tram.speed;
      }
    });
    for (const copies of moving) copies.end();
  }

  dispose(): void {
    for (const copies of this.all) copies.dispose();
    this.displays.dispose();
    this.rails.geometry.dispose();
    this.beds.geometry.dispose();
  }
}
