import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicNodeMaterial,
  MeshStandardNodeMaterial,
  Object3D,
  PlaneGeometry,
  Quaternion,
  RingGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type Material,
  type Node,
} from 'three/webgpu';
import {
  attribute,
  cameraViewMatrix,
  color as tone,
  fract,
  instanceIndex,
  mix,
  normalView,
  normalize,
  positionGeometry,
  positionLocal,
  sin,
  smoothstep,
  vec2,
  vec3,
} from 'three/tsl';
import type { Control, Director } from '../gameplay/director.ts';
import { WindRings } from '../gameplay/puzzles.ts';
import { LIFT } from '../world/sites/common.ts';
import { gardenRoutes } from '../world/sites/garden.ts';
import { growthOf } from '../world/sites/index.ts';
import {
  BASINS,
  DUCT_ENDS,
  DUCTS,
  SLUICES,
  solarRoutes,
  SPRING,
  TRACK,
  tramRoutes,
  WIND_FROM,
  waterRoutes,
  windRoutes,
  YARD,
} from '../world/sites/routes.ts';
import { LANTERN, STAIRS } from '../world/sites/solar.ts';
import { CROWN, LANTERNS } from '../world/sites/tram.ts';
import { WHEEL, WHEELS } from '../world/sites/water.ts';
import { cable, DOWNWIND, MAST, PENNANT_TOP, PENNANTS } from '../world/sites/wind.ts';
import type { Furniture } from '../world/street/furniture.ts';
import type { Vec3 } from '../world/surface.ts';
import { addHub, BasinView } from './basins.ts';
import { Blossoms } from './blossoms.ts';
import { Currents, LOOK } from './currents.ts';
import { ceramic, glowing, merged, metal, PALETTE, turned, wing } from './kit.ts';
import { NEAR_LAYER } from './layers.ts';
import { hexagons } from './paving.ts';
import { ShuntingView } from './shunting.ts';
import { gust, windTime } from './wind.ts';
import { WindRingsView } from './wind-rings.ts';

const UP = new Vector3(0, 1, 0);
const HIDDEN = new Matrix4().makeScale(0, 0, 0);
const GOLD = 0xffc04d;
const AQUA = 0x4fe6d2;
const WATER = 0x2fd0dc;
const CORAL = 0xff5a42;
const BEAM = 1.95;

type Turner = { x: number; y: number; z: number; angle: number; goal: number };

/**
 * Mirror of many small hexagons in golden joints, like those of a solar tower. Each is tilted a
 * little and rather upwards, so that they show different parts of the sky and hardly any ground.
 */
export function mirrorMaterial(middle = BEAM, size = 0.17): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial({ metalness: 1 });
  const facet = hexagons(positionGeometry.zy.sub(vec2(0, middle)), size);
  const chance = (salt: number): Node<'float'> =>
    fract(facet.random.mul(salt)) as unknown as Node<'float'>;
  const joint = smoothstep(0.011, 0.007, facet.joint);
  const tilt = vec3(
    chance(7.3).sub(0.5).mul(0.16),
    chance(3.1).mul(0.14).add(0.3),
    chance(11.7).sub(0.5).mul(0.16),
  );
  const facing = cameraViewMatrix.transformDirection(tilt) as unknown as Node<'vec3'>;
  material.normalNode = normalize(normalView.add(facing.mul(tilt.length()))) as Node<'vec3'>;
  const glass = mix(vec3(0.74, 0.86, 0.94), vec3(0.93, 0.96, 0.98), chance(5.9));
  material.colorNode = mix(glass, vec3(0.95, 0.68, 0.32), joint);
  material.roughnessNode = mix(chance(2.3).mul(0.05).add(0.04), 0.34, joint);
  return material;
}

/** The machines of the five puzzles: everything there that moves, turns or lights up. */
export class SiteView {
  private readonly director: Director;
  private readonly group: Group;
  private readonly matrix = new Matrix4();
  private readonly spot = new Vector3();
  private readonly turn = new Quaternion();
  private readonly size = new Vector3(1, 1, 1);
  private readonly color = new Color();
  private readonly flows: Record<'solar' | 'wind' | 'garden' | 'water' | 'tram', Currents>;
  private readonly beams: readonly InstancedMesh[];
  private readonly mirrors: { list: Turner[]; meshes: InstancedMesh[] };
  private readonly pointers: { list: Turner[]; mesh: InstancedMesh };
  private readonly valves: { list: Turner[]; mesh: InstancedMesh };
  private readonly levers: { list: Turner[]; mesh: InstancedMesh };
  private readonly rings: { mesh: InstancedMesh; controls: Control[]; power: Float32Array };
  private readonly signals: { mesh: InstancedMesh; power: Float32Array };
  private readonly wheels: InstancedMesh;
  private readonly rolls = [0, 0];
  private readonly head = new Object3D();
  private readonly windRings: WindRingsView;
  private readonly rotor = new Object3D();
  /** Great flower on the tower of the solar array. It opens when the light gets there. */
  private readonly lotus: Blossoms;
  private readonly waterPlace: Vector3;
  private readonly basins: BasinView;
  readonly shunting: ShuntingView;
  private spin = 0;

  constructor(director: Director, group: Group) {
    this.director = director;
    this.group = group;
    const of = (...sites: Control['site'][]): Control[] =>
      director.controls.filter(({ site }) => sites.includes(site));

    this.waterPlace = this.place('water');
    this.flows = {
      solar: this.solarFlow(),
      wind: this.windFlow(),
      garden: this.gardenFlow(),
      water: this.waterFlow(),
      tram: this.tramFlow(),
    };
    this.beams = this.createBeams();
    this.mirrors = this.createMirrors(of('solar'));
    this.pointers = this.createPointers(of('solar'));

    const others = of('wind', 'water', 'tram', 'stop');
    this.createStands(others);
    this.basins = new BasinView(director.water, this.flows.water, this.waterPlace);
    this.group.add(this.basins.group);
    this.shunting = new ShuntingView(director.tram, this.place('tram'));
    this.group.add(this.shunting.group);
    this.windRings = new WindRingsView(director.wind);
    this.windRings.group.position.copy(this.place('wind'));
    this.windRings.group.position.y += LIFT;
    this.group.add(this.windRings.group);
    this.valves = this.createValves(of('water'));
    this.levers = this.createLevers(of('wind', 'tram'));
    this.createSails(of('stop'));
    this.rings = this.createRings(others);
    this.signals = this.createSignals(of('tram'));
    this.wheels = this.createWheels();
    this.createTurbine();
    this.createPennants();
    const sun = this.place('solar');
    this.lotus = new Blossoms(
      [
        { size: 5, hue: 0.1, low: -2.2 },
        { size: 8.5, hue: 0.95, low: -0.4 },
      ].map(({ size, hue, low }) => ({
        x: sun.x + 19.5,
        y: sun.y + LIFT + LANTERN - low,
        z: sun.z - 13,
        size,
        hue,
      })),
      900,
    );
    this.lotus.mesh.layers.set(NEAR_LAYER);
    this.group.add(this.lotus.mesh);
    // Everything has to stand in its place before the renderer measures it.
    this.update(0);
  }

  /** The terrace of a site, as the plan of the city describes it. */
  private item(id: keyof SiteView['flows']): Furniture {
    // The director keeps its plan to itself, but the machines have to stand on the same ground.
    return this.director.plan.furniture.find(({ kind }) => kind === `${id}site`)!;
  }

  private place(id: keyof SiteView['flows']): Vector3 {
    const { x, y, z } = this.item(id);
    return new Vector3(x, y, z);
  }

  private add(flow: Currents, id: keyof SiteView['flows'], strength: number): Currents {
    const mesh = flow.build(strength);
    mesh.position.copy(this.place(id));
    this.group.add(mesh);
    return flow;
  }

  private many(geometry: BufferGeometry, material: Material, count: number): InstancedMesh {
    const mesh = new InstancedMesh(geometry, material, count);
    mesh.castShadow = mesh.receiveShadow = true;
    this.group.add(mesh);
    return mesh;
  }

  private put(
    mesh: InstancedMesh,
    index: number,
    x: number,
    y: number,
    z: number,
    yaw = 0,
    scale = 1,
  ): void {
    this.matrix.compose(
      this.spot.set(x, y, z),
      this.turn.setFromAxisAngle(UP, yaw),
      this.size.setScalar(scale),
    );
    mesh.setMatrixAt(index, this.matrix);
    mesh.instanceMatrix.needsUpdate = true;
  }

  /** Material whose light comes from a colour per instance. */
  private powered(mesh: InstancedMesh, strength: number): Float32Array {
    const power = new Float32Array(mesh.count * 3);
    const material = new MeshStandardNodeMaterial({ color: 0x18221f, roughness: 0.35 });
    material.emissiveNode = attribute<'vec3'>('power', 'vec3').mul(strength);
    mesh.material = material;
    mesh.geometry.setAttribute('power', new InstancedBufferAttribute(power, 3));
    return power;
  }

  private light(
    { mesh, power }: { mesh: InstancedMesh; power: Float32Array },
    index: number,
    tint: number,
    strength: number,
  ): void {
    const { r, g, b } = this.color.set(tint);
    power.set([r * strength, g * strength, b * strength], index * 3);
    mesh.geometry.getAttribute('power').needsUpdate = true;
  }

  private solarFlow(): Currents {
    const flow = new Currents();
    solarRoutes.forEach(({ id, points }, i) =>
      flow.ribbon(id, points, 0.2, GOLD, {
        lift: 0.026,
        seconds: 0.45,
        after: i ? `solar-${i - 1}` : undefined,
      }),
    );
    // The sun in the heart of the flower always shines.
    flow.shape('sun', new SphereGeometry(0.5, 20, 14).translate(-19.5, LIFT + BEAM, 0), 0xffd27a);
    const last = 'solar-4';
    const [x, z] = [19.5, -13];
    flow.shape(last, new SphereGeometry(0.46, 18, 12).translate(x, LIFT + BEAM, z), AQUA, {
      after: last,
      seconds: 0.3,
    });
    flow.tube(
      'tower',
      Array.from({ length: 11 }, (_, i): Vec3 => [x, LIFT + 2.6 + (i / 10) * (LANTERN - 3.6), z]),
      0.14,
      AQUA,
      { sides: 8, after: last, seconds: 0.9 },
    );
    flow.shape(
      'tower',
      new SphereGeometry(1.15, 24, 14).translate(x, LIFT + LANTERN, z),
      0x8ffbe0,
      {
        after: 'tower',
        seconds: 0.5,
      },
    );
    // Light climbs the outer edge of the winding stairs.
    flow.tube(
      'tower',
      Array.from({ length: 61 }, (_, i): Vec3 => {
        const t = i / 60;
        const a = STAIRS.from + STAIRS.step * STAIRS.count * t;
        const r = STAIRS.outer + 0.13;
        return [
          x + Math.cos(a) * r,
          STAIRS.y + 0.1 + STAIRS.rise * STAIRS.count * t,
          z + Math.sin(a) * r,
        ];
      }),
      0.05,
      AQUA,
      { after: last, seconds: 1.6 },
    );
    return this.add(flow, 'solar', 4.2);
  }

  private windFlow(): Currents {
    const flow = new Currents();
    for (const [i, route] of windRoutes.entries()) {
      if (route.id === 'wind-head') {
        flow.ribbon('head', route.points, 0.12, GOLD, { lift: 0.034 });
        continue;
      }
      flow.tube(`clamp-${i}`, cable(i), 0.095, AQUA, {
        sides: 6,
        seconds: 1.4,
        look: LOOK.hidden,
      });
      flow.ribbon(`clamp-${i}`, route.points, 0.22, AQUA, { lift: 0.034, seconds: 1.4 });
    }
    flow.shape(
      'free',
      new TorusGeometry(3.3, 0.07, 6, 72).rotateX(Math.PI / 2).translate(0, LIFT + 0.06, 0),
      AQUA,
    );
    // Two lines wind up the mast to the head.
    for (const side of [0, Math.PI])
      flow.tube(
        'mast',
        Array.from({ length: 91 }, (_, i): Vec3 => {
          const t = i / 90;
          const a = side + t * 13;
          const r = 1.2 + 1.75 * (1 - t) ** 3 + 0.45 * Math.max(0, t - 0.7) ** 1.2;
          return [Math.cos(a) * r, LIFT + MAST * t, Math.sin(a) * r];
        }),
        0.07,
        0x9ff7e4,
        { seconds: 2.4, after: 'free', look: LOOK.hidden },
      );
    // The wind itself: pale streaks enter through the great gate and pass the mast.
    const c = Math.cos(DOWNWIND);
    const s = Math.sin(DOWNWIND);
    for (let k = 0; k < 7; k++) {
      const side = ((k * 3) % 7) - 3 + 0.3;
      const high = 2.6 + ((k * 5) % 7) * 1.7;
      const curl = -26 + ((k * 4) % 7) * 6.5;
      const size = 1.7 + (k % 2) * 0.5;
      const loops = k % 3 === 0;
      const at = (along: number, turn: number): Vec3 => {
        // Streaks bend around the mast.
        const push =
          Math.exp(-(along * along) / 60) * (side < 0 ? -3.4 : 3.4) * Math.exp(-(side * side) / 9);
        const wide = side * 1.6 + push + Math.sin(along * 0.16 + k) * 0.8 + turn * 0.12;
        const ahead = along + Math.sin(turn) * size;
        return [
          c * ahead - s * wide,
          LIFT + high + Math.sin(along * 0.12 + k * 2) * 0.9 + (1 - Math.cos(turn)) * size,
          s * ahead + c * wide,
        ];
      };
      // Some streaks make a loop, as in old drawings of the wind.
      const points: Vec3[] = [];
      for (let along = -38; along < (loops ? curl : 38); along += 1.6) points.push(at(along, 0));
      if (loops) {
        for (let i = 0; i < 32; i++) points.push(at(curl + i * 0.09, (i / 32) * Math.PI * 2));
        for (let along = curl + 2.9; along < 38; along += 1.6) points.push(at(along, Math.PI * 2));
      }
      flow.tube('air', points, (t) => 0.055 * Math.sin(Math.PI * t) ** 0.5 + 0.004, 0xd8fff6, {
        sides: 4,
        look: LOOK.pulses,
      });
    }
    // Line of light from the gate to the mast
    const d = Math.cos(WIND_FROM);
    const e = Math.sin(WIND_FROM);
    flow.ribbon(
      'air',
      Array.from({ length: 21 }, (_, i): Vec3 => {
        const r = 22.6 - i * 0.9;
        return [d * r, LIFT + 0.03, e * r];
      }),
      0.13,
      0xffd98a,
    );
    return this.add(flow, 'wind', 4);
  }

  private gardenFlow(): Currents {
    const flow = new Currents();
    const [way, climb, bridge] = gardenRoutes(growthOf(this.item('garden').cuts!));
    flow.ribbon('way', way!.points, 0.12, 0xa8f08a, { lift: 0.03, seconds: 1.2 });
    flow.tube('climb', climb!.points, 0.075, 0xa8f08a, { sides: 6, seconds: 2.4, after: 'way' });
    flow.ribbon('bridge', bridge!.points, 0.1, 0xffb0b8, { seconds: 1, after: 'climb' });
    return this.add(flow, 'garden', 3.2);
  }

  private waterFlow(): Currents {
    const flow = new Currents(true);
    for (const { id, points } of waterRoutes) {
      const high = points[0]![1] > 1;
      flow.ribbon(id, points, high ? 0.35 : 0.33, WATER, {
        lift: high ? 0.05 : 0.03,
        seconds: 1.3,
      });
    }
    // Water falls from the end of each aqueduct into the next sluice.
    for (const i of [0, 1] as const) {
      const [a, b] = DUCT_ENDS[i];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const c = (b[0] - a[0]) / l;
      const s = (b[1] - a[1]) / l;
      const drop = DUCTS[i] - 0.05;
      const sheet = Array.from({ length: 13 }, (_, k): Vec3 => {
        const t = k / 12;
        const along = 1.7 * t ** 0.55;
        return [b[0] + c * along, LIFT + drop * (1 - t ** 1.9) + 0.02, b[1] + s * along];
      });
      flow.ribbon(
        i ? 'g1>g3' : 'g0>g2',
        sheet,
        (t) => 0.35 - 0.12 * Math.sin(Math.PI * t),
        0x9ff3f0,
        {
          look: LOOK.hidden,
          seconds: 0.7,
          after: i ? 'g1>g3' : 'g0>g2',
        },
      );
    }
    // The spring bubbles all the time.
    const [sx, sz] = SPRING;
    flow.shape(
      'in',
      new RingGeometry(0.01, 0.94, 36, 3).rotateX(-Math.PI / 2).translate(sx, LIFT + 0.35, sz),
      WATER,
    );
    flow.tube(
      'in',
      Array.from({ length: 7 }, (_, i): Vec3 => [sx, LIFT + 0.34 + i * 0.13, sz]),
      (t) => 0.2 * (1 - t) ** 0.6 + 0.02,
      0xb8fbf8,
      { sides: 10, look: LOOK.hidden },
    );
    SLUICES.forEach(([x, z], i) =>
      flow.shape(
        `g${i}`,
        new RingGeometry(0.42, 1.08, 40).rotateX(-Math.PI / 2).translate(x, LIFT + 0.036, z),
        WATER,
      ),
    );
    flow.shape(
      'hub',
      new RingGeometry(0.01, 1.08, 40, 3).rotateX(-Math.PI / 2).translate(0, LIFT + 0.036, 0),
      WATER,
      { look: LOOK.hidden, seconds: 0.3 },
    );
    addHub(flow, WATER, 0.03, LOOK.hidden);
    BASINS.forEach(([x, z], i) => {
      flow.shape(
        `b${i}`,
        // Just below the rim, see `around` in `sites/water.ts`.
        new RingGeometry(0.01, 3.11, 56, 5).rotateX(-Math.PI / 2).translate(x, LIFT + 0.27, z),
        WATER,
      );
      // Jets rise around the column and fall back into the basin.
      for (let k = 0; k < 10; k++) {
        const angle = (k / 10) * Math.PI * 2;
        const far = k % 2 ? 1.1 : 1.6;
        const high = k % 2 ? 2.1 : 1.35;
        flow.tube(
          `b${i}`,
          Array.from({ length: 13 }, (_, j): Vec3 => {
            const t = j / 12;
            const up = 0.62 + 4 * high * t * (1 - t) - 0.36 * t;
            const out = 0.98 + far * t;
            return [x + Math.cos(angle) * out, LIFT + up, z + Math.sin(angle) * out];
          }),
          (t) => 0.028 + 0.03 * t,
          0xb8fbf8,
          { look: LOOK.hidden, seconds: 0.8, after: `b${i}` },
        );
      }
    });
    return this.add(flow, 'water', 0.9);
  }

  private tramFlow(): Currents {
    const flow = new Currents();
    const high = LIFT + YARD.wire;
    const line = (id: string, points: readonly Vec3[], after?: string): void =>
      void flow.tube(id, points, 0.028, AQUA, { sides: 5, seconds: 0.8, after });
    // Current waits in the crown above the turntable, fed from the tip of the roof.
    line('in', [CROWN.tip, [CROWN.r, high + 0.5, 0], [CROWN.r, high, 0]]);
    line(
      'in',
      Array.from({ length: 41 }, (_, i): Vec3 => {
        const a = (i / 40) * Math.PI * 2;
        return [Math.cos(a) * CROWN.r, high, Math.sin(a) * CROWN.r];
      }),
    );
    tramRoutes.forEach(({ id }, i) => {
      const [c, s] = [Math.cos(TRACK(i)), Math.sin(TRACK(i))];
      const end = i === 3 ? YARD.end[3] : LANTERNS[i]! + 0.45;
      line(
        id,
        Array.from({ length: 13 }, (_, k): Vec3 => {
          const r = CROWN.r + ((end - CROWN.r) * k) / 12;
          return [c * r, high, s * r];
        }),
      );
    });
    const exit = tramRoutes[3]!;
    flow.ribbon('ground', exit.points, 0.09, AQUA, { lift: 0.032, seconds: 1.4, after: exit.id });
    return this.add(flow, 'tram', 4.4);
  }

  /** A hot core and a soft glow around it. */
  private createBeams(): InstancedMesh[] {
    const core = this.many(
      new CylinderGeometry(0.05, 0.05, 1, 8, 1, true),
      glowing(0xffdf8c, 11),
      8,
    );
    const haze = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
    haze.blending = AdditiveBlending;
    haze.colorNode = tone(0xffb84a).mul(0.32);
    const glow = this.many(new CylinderGeometry(0.17, 0.17, 1, 12, 1, true), haze, 8);
    for (const mesh of [core, glow]) {
      mesh.castShadow = mesh.receiveShadow = false;
      mesh.frustumCulled = false;
    }
    return [core, glow];
  }

  private createMirrors(controls: readonly Control[]): SiteView['mirrors'] {
    const list = controls.map(({ x, y, z }) => ({ x, y: y + LIFT, z, angle: 0, goal: 0 }));
    const petals = Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * Math.PI * 2;
      return wing(
        0.62,
        (t) => 0.58 * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.84)) ** 0.7,
        () => 0,
        (t) => 0.2 * t * t,
        0.05,
        4,
      )
        .translate(0, 0.84, 0)
        .rotateZ(a)
        .rotateY(Math.PI / 2)
        .translate(0, BEAM, 0);
    });
    const glass = this.many(
      merged(
        new CylinderGeometry(0.8, 0.8, 0.035, 36).rotateZ(Math.PI / 2).translate(0, BEAM, 0),
        ...petals,
      ),
      mirrorMaterial(),
      list.length,
    );
    const frame = this.many(
      merged(
        new TorusGeometry(0.81, 0.045, 6, 40).rotateY(Math.PI / 2).translate(0, BEAM, 0),
        new SphereGeometry(0.34, 16, 10).scale(0.8, 1, 1).translate(-0.24, BEAM, 0),
        new TorusGeometry(0.98, 0.05, 6, 22, Math.PI)
          .rotateZ(Math.PI)
          .rotateY(Math.PI / 2)
          .translate(-0.16, BEAM, 0),
        turned(
          [
            [0.62, 0.02],
            [0.6, 0.12],
            [0.36, 0.2],
            [0.15, 0.4],
            [0.11, 0.86],
            [0.2, 0.99],
            [0, 1.02],
          ],
          20,
        ).translate(-0.08, 0, 0),
      ),
      ceramic(),
      list.length,
    );
    return { list, meshes: [glass, frame] };
  }

  /** Arrows on the floor show where a mirror leads to. */
  private createPointers(controls: readonly Control[]): SiteView['pointers'] {
    const list = controls.map(({ x, y, z }) => ({ x, y: y + LIFT + 0.05, z, angle: 0, goal: 0 }));
    const mesh = this.many(
      merged(
        new BoxGeometry(0.5, 0.02, 0.1).translate(0.95, 0, 0),
        new ConeGeometry(0.2, 0.42, 3)
          .rotateZ(-Math.PI / 2)
          .scale(1, 0.06, 1)
          .translate(1.35, 0, 0),
      ),
      glowing(GOLD, 3.2),
      list.length,
    );
    mesh.castShadow = false;
    return { list, mesh };
  }

  private createStands(controls: readonly Control[]): void {
    const mesh = this.many(
      turned(
        [
          [0, 0],
          [0.36, 0],
          [0.34, 0.05],
          [0.15, 0.2],
          [0.11, 0.6],
          [0.2, 0.92],
          [0.25, 0.98],
          [0.21, 1.01],
          [0, 1.015],
        ],
        22,
      ),
      ceramic(),
      controls.length,
    );
    controls.forEach(({ x, y, z, site }, i) => {
      this.put(mesh, i, x, y + (site === 'stop' ? 0 : LIFT), z);
      if (site !== 'stop') return;
      this.matrix.makeScale(1, 1.27, 1).setPosition(x, y, z);
      mesh.setMatrixAt(i, this.matrix);
    });
  }

  private createValves(controls: readonly Control[]): SiteView['valves'] {
    const spokes = [0, 1, 2].map((k) =>
      new BoxGeometry(0.03, 0.84, 0.04).rotateX((k / 3) * Math.PI),
    );
    const mesh = this.many(
      merged(
        new TorusGeometry(0.44, 0.034, 6, 32).rotateY(Math.PI / 2),
        new SphereGeometry(0.08, 10, 8),
        ...spokes,
      ),
      metal(),
      controls.length,
    );
    return {
      mesh,
      list: controls.map(({ x, y, z }) => ({ x, y: y + LIFT + 1.46, z, angle: 0, goal: 0 })),
    };
  }

  private createLevers(controls: readonly Control[]): SiteView['levers'] {
    const mesh = this.many(
      merged(
        new CylinderGeometry(0.024, 0.034, 0.6, 8).translate(0, 0.3, 0),
        new SphereGeometry(0.075, 12, 8).translate(0, 0.62, 0),
        new TorusGeometry(0.12, 0.025, 5, 18).rotateX(Math.PI / 2),
      ),
      metal(),
      controls.length,
    );
    return {
      mesh,
      list: controls.map(({ x, y, z }) => ({ x, y: y + LIFT + 1.02, z, angle: 0, goal: 0 })),
    };
  }

  /** Signs of the tram stops in the districts. */
  private createSails(controls: readonly Control[]): void {
    const mesh = this.many(
      wing(
        1.5,
        (t) => 0.5 * Math.sin(Math.PI * (0.12 + t * 0.86)),
        (t) => t * 0.7,
        (t) => t * t * 0.3,
        0.12,
      ),
      ceramic(PALETTE.teal),
      controls.length,
    );
    controls.forEach(({ x, y, z }, i) => this.put(mesh, i, x, y + 1.35, z));
  }

  private createRings(controls: Control[]): SiteView['rings'] {
    const mesh = this.many(
      new TorusGeometry(0.2, 0.022, 5, 28).rotateX(Math.PI / 2),
      ceramic(),
      controls.length,
    );
    mesh.castShadow = false;
    controls.forEach(({ x, y, z, site }, i) =>
      this.put(mesh, i, x, y + (site === 'stop' ? 1.28 : LIFT + 1.01), z),
    );
    return { mesh, controls, power: this.powered(mesh, 5) };
  }

  /** Lanterns at the tracks of the tram stop: mint where a lever would move a wagon now. */
  private createSignals(controls: readonly Control[]): SiteView['signals'] {
    const mesh = this.many(new SphereGeometry(0.17, 18, 12), ceramic(), controls.length);
    const { x, y, z } = this.place('tram');
    LANTERNS.forEach((r, i) => {
      const a = TRACK(i);
      this.put(mesh, i, x + Math.cos(a) * r, y + LIFT + YARD.wire + 0.3, z + Math.sin(a) * r);
    });
    return { mesh, power: this.powered(mesh, 6) };
  }

  private createWheels(): InstancedMesh {
    const parts: BufferGeometry[] = [];
    for (const side of [-0.42, 0.42]) {
      parts.push(new TorusGeometry(WHEEL - 0.12, 0.075, 6, 44).translate(0, 0, side));
      parts.push(new TorusGeometry(WHEEL * 0.55, 0.04, 5, 28).translate(0, 0, side));
      for (let k = 0; k < 8; k++)
        parts.push(
          new BoxGeometry(0.07, WHEEL * 0.94, 0.06)
            .translate(0, WHEEL * 0.47, side)
            .rotateZ((k / 8) * Math.PI * 2),
        );
    }
    for (let k = 0; k < 16; k++)
      parts.push(
        new BoxGeometry(0.4, 0.045, 0.84)
          .rotateZ(0.5)
          .translate(WHEEL - 0.1, 0, 0)
          .rotateZ((k / 16) * Math.PI * 2),
      );
    return this.many(
      merged(...parts),
      new MeshStandardNodeMaterial({ color: 0x7d5232, roughness: 0.75 }),
      WHEELS.length,
    );
  }

  private createTurbine(): void {
    const place = this.place('wind');
    this.head.position.set(place.x, place.y + LIFT + MAST + 1, place.z);
    const blade = wing(
      19,
      (t) => 2.1 * (1 - t) ** 0.55 * (0.35 + 0.65 * Math.min(1, t * 6)) + 0.18,
      (t) => 1.1 * (1 - t) ** 1.8 + 0.12,
      (t) => t * t * -1.5,
      0.16,
      18,
    ).rotateY(Math.PI / 2);
    const turns = [0, 1, 2].map((i) => (i / 3) * Math.PI * 2);
    const solid = (geometry: BufferGeometry, material: Material): Mesh => {
      const mesh = new Mesh(geometry, material);
      mesh.castShadow = mesh.receiveShadow = true;
      return mesh;
    };
    this.rotor.add(
      solid(
        merged(
          ...turns.map((a) => blade.clone().rotateX(a)),
          new SphereGeometry(1.15, 24, 14).scale(1.7, 1, 1),
        ),
        ceramic(),
      ),
    );
    this.rotor.position.x = 2.8;
    this.head.add(
      this.rotor,
      solid(
        merged(
          new SphereGeometry(1.35, 28, 16).scale(2.1, 0.85, 0.9),
          new CylinderGeometry(1.1, 1.45, 1.2, 24).translate(0, -1, 0),
        ),
        ceramic(),
      ),
      // The vane shows from below where the head looks to.
      solid(
        merged(
          wing(
            4.6,
            (t) => 3 * (1 - t * 0.55),
            () => 0,
            (t) => t * 0.2,
            0.07,
          ).translate(-3, 0.5, 0),
          new ConeGeometry(0.62, 2.2, 28).rotateZ(-Math.PI / 2).translate(5.6, 0, 0),
        ),
        ceramic(PALETTE.coral),
      ),
    );
    this.group.add(this.head);
  }

  /** Long pennants on poles. All of them point with the wind. */
  private createPennants(): void {
    const place = this.place('wind');
    const long = 4.6;
    const cloth = new PlaneGeometry(long, 1, 26, 3).translate(long / 2, 0, 0);
    const p = cloth.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const t = p.getX(i) / long;
      // Slim to the end, with a swallow tail
      p.setY(i, p.getY(i) * (1.15 - t * 0.75));
      p.setX(i, p.getX(i) - Math.max(0, t - 0.8) * 3 * (0.5 - Math.abs(p.getY(i)) * 1.4));
    }
    const material = new MeshStandardNodeMaterial({ roughness: 0.75, side: DoubleSide });
    // The instance has already placed `positionLocal`, so the waves need the plain cloth.
    const t = positionGeometry.x.div(long);
    const phase = instanceIndex.toFloat().mul(1.7);
    const swing = sin(positionGeometry.x.mul(1.9).sub(windTime.mul(5.2)).add(phase)).mul(0.34);
    const slow = sin(positionGeometry.x.mul(0.8).sub(windTime.mul(2.1)).add(phase.mul(1.3)));
    const strength = gust(vec2(place.x, place.z)).mul(0.6).add(0.6);
    const aside = swing.add(slow.mul(0.3)).mul(t).mul(strength);
    const down = slow.mul(0.18).sub(t.mul(0.5)).mul(t).mul(strength);
    material.positionNode = positionLocal.add(
      vec3(aside.mul(-Math.sin(DOWNWIND)), down, aside.mul(Math.cos(DOWNWIND))),
    );
    material.colorNode = mix(tone(0xff7a5c), tone(0xffd27a), t).mul(
      sin(t.mul(34)).mul(0.08).add(0.94),
    );
    material.emissiveNode = mix(tone(0xff7a5c), tone(0xffd27a), t).mul(0.12);
    const mesh = this.many(cloth, material, PENNANTS.length);
    PENNANTS.forEach(([x, z], i) =>
      this.put(mesh, i, place.x + x, place.y + PENNANT_TOP - 0.62, place.z + z, -DOWNWIND),
    );
  }

  /** Shows the current state after something changed. */
  refresh(now = false): void {
    const { director, flows } = this;
    const { progress } = director;
    this.refreshSolar(now);

    const { wind, water, tram, vine } = director;
    // A cable glows while both of its rings stand right.
    WindRings.PAIRS.forEach((pair, i) =>
      flows.wind.set(
        `clamp-${i}`,
        pair.every((ring) => wind.isOpen(ring)),
      ),
    );
    flows.wind.set('free', wind.solved);
    flows.wind.set('head', wind.solved);
    flows.wind.set('mast', progress.sites.has('wind'), 0.8);
    flows.wind.set('air', true, 0.3);

    const eager = vine.reached > 0 ? 1 : 0.55;
    for (const id of ['way', 'climb', 'bridge']) flows.garden.set(id, true, eager);

    const running = progress.sites.has('tram');
    flows.tram.set('in', true, running ? 1 : 0.45);
    for (const { id } of tramRoutes) flows.tram.set(id, running);
    flows.tram.set('ground', running);
    tram.tracks.forEach((_, i) => {
      const on = running || tram.usable(i);
      this.light(this.signals, i, on ? AQUA : CORAL, on ? 1 : 0.4);
    });
    this.rings.controls.forEach(({ site, index }, i) => {
      let on = false;
      if (site === 'tram') on = tram.usable(index);
      else if (site === 'water') on = water.open === index;
      else if (site === 'stop') on = progress.has('tram');
      else if (site === 'wind')
        on = index < 3 && WindRings.PAIRS[index]!.every((ring) => wind.isOpen(ring));
      this.light(this.rings, i, on ? AQUA : GOLD, on ? 1 : 0.45);
    });
    if (now) for (const flow of Object.values(flows)) flow.finish();
  }

  private refreshSolar(now: boolean): void {
    const { director, flows, beams } = this;
    const { source, mirrors, target } = director.solar;
    const { path, solved } = director.solar.trace();
    const nodes = [source, ...mirrors, target];
    const order = path
      .map(({ x, z }) => nodes.findIndex((node) => node.x === x && node.z === z))
      .filter((node) => node >= 0);
    solarRoutes.forEach((_, i) =>
      flows.solar.set(`solar-${i}`, order[i] === i && order[i + 1] === i + 1),
    );
    flows.solar.set('sun', true, 1.3);
    flows.solar.set('tower', solved || director.progress.sites.has('solar'));
    const awake = director.progress.sites.has('solar');
    for (const i of [0, 1]) this.lotus.set(i, awake, now);
    // One beam from mirror to mirror, and the last one to where the light ends
    const y = director.controls.find(({ site }) => site === 'solar')!.y + LIFT + BEAM;
    const corners = path.filter(
      (cell, i) =>
        i === 0 ||
        i === path.length - 1 ||
        mirrors.some((mirror) => mirror.x === cell.x && mirror.z === cell.z),
    );
    for (let i = 0; i < 8; i++) {
      const from = corners[i];
      const to = corners[i + 1];
      if (!from || !to) {
        for (const mesh of beams) mesh.setMatrixAt(i, HIDDEN);
        continue;
      }
      const a = director.gridPlace(from.x, from.z);
      const b = director.gridPlace(to.x, to.z);
      const span = new Vector3(b.x - a.x, 0, b.z - a.z);
      const length = span.length();
      this.matrix.compose(
        this.spot.set((a.x + b.x) / 2, y, (a.z + b.z) / 2),
        this.turn.setFromUnitVectors(UP, span.normalize()),
        this.size.set(1, length, 1),
      );
      for (const mesh of beams) mesh.setMatrixAt(i, this.matrix);
    }
    for (const mesh of beams) mesh.instanceMatrix.needsUpdate = true;
  }

  /** Moves all parts of one kind towards their goals. Returns whether anything still moves. */
  private ease(
    list: readonly Turner[],
    share: number,
    draw: (item: Turner, i: number) => void,
  ): void {
    list.forEach((item, i) => {
      const gap = Math.atan2(Math.sin(item.goal - item.angle), Math.cos(item.goal - item.angle));
      item.angle += Math.abs(gap) < 0.0005 ? gap : gap * share;
      draw(item, i);
    });
  }

  update(delta: number, player = { x: 0, z: 0 }): void {
    this.lotus.update(delta, player.x, player.z);
    const { director, mirrors, pointers, valves, levers, matrix, spot, turn, size } = this;
    const { progress, solar, tram, water, wind } = director;
    for (const flow of Object.values(this.flows)) flow.update(delta);
    const share = 1 - Math.exp(-7 * delta);

    solar.mirrors.forEach((mirror, i) => {
      mirrors.list[i]!.goal = pointers.list[i]!.goal = (-mirror.turn * Math.PI) / 4;
    });
    this.ease(mirrors.list, share, ({ x, y, z, angle }, i) => {
      for (const mesh of mirrors.meshes) this.put(mesh, i, x, y, z, angle);
    });
    this.ease(pointers.list, share, ({ x, y, z, angle }, i) =>
      this.put(pointers.mesh, i, x, y, z, angle),
    );
    const tilt = (mesh: InstancedMesh, { x, y, z, angle }: Turner, i: number): void => {
      mesh.setMatrixAt(
        i,
        matrix.compose(spot.set(x, y, z), turn.setFromAxisAngle(ASIDE, angle), size.setScalar(1)),
      );
      mesh.instanceMatrix.needsUpdate = true;
    };
    valves.list.forEach((valve, i) => (valve.goal = water.open === i ? Math.PI / 2 : 0));
    this.basins.update(delta, progress.sites.has('water'));
    this.ease(valves.list, share, (item, i) => tilt(valves.mesh, item, i));
    const { position } = this.windRings.group;
    this.windRings.update(delta, Math.hypot(player.x - position.x, player.z - position.z));
    // The handles swing with every pull.
    WindRings.PAIRS.forEach(
      ([ring], i) => (levers.list[i]!.goal = wind.rings[ring]! % 2 === 0 ? 0.7 : -0.7),
    );
    levers.list[3]!.goal = wind.pulls > 0 ? 0.6 : 0;
    // The lever that was used last shows whether a wagon waits on the turntable.
    tram.tracks.forEach((_, i) => {
      levers.list[4 + i]!.goal = tram.table !== undefined && tram.facing === i ? 0.6 : -0.6;
    });
    const stop = this.shunting.group.position;
    this.shunting.update(
      delta,
      Math.hypot(player.x - stop.x, player.z - stop.z),
      progress.sites.has('tram'),
    );
    this.ease(levers.list, share, (item, i) => tilt(levers.mesh, item, i));

    // Wheels turn while they lift water.
    WHEELS.forEach((wheel, i) => {
      if (progress.sites.has('water')) this.rolls[i]! -= delta * 0.9;
      const place = this.waterPlace;
      matrix.compose(
        spot.set(place.x + wheel.x, place.y + wheel.y, place.z + wheel.z),
        turn
          .setFromAxisAngle(UP, -wheel.angle)
          .multiply(ROLL.setFromAxisAngle(FORWARD, this.rolls[i]!)),
        size.setScalar(1),
      );
      this.wheels.setMatrixAt(i, matrix);
    });
    this.wheels.instanceMatrix.needsUpdate = true;

    // The head sleeps with its back to the wind and turns around when the way is free.
    const awake = progress.sites.has('wind');
    const goal = (-(awake ? wind.wind : 1) / 8) * Math.PI * 2;
    const { rotation } = this.head;
    rotation.y +=
      Math.atan2(Math.sin(goal - rotation.y), Math.cos(goal - rotation.y)) *
      (1 - Math.exp(-1.2 * delta));
    // Every open gate lets a little more wind through.
    const speed = awake ? 1.5 : wind.open * 0.12;
    this.spin += (speed - this.spin) * (1 - Math.exp(-0.9 * delta));
    this.rotor.rotation.x += this.spin * delta;
  }
}

const ASIDE = new Vector3(1, 0, 0);
const FORWARD = new Vector3(0, 0, 1);
const ROLL = new Quaternion();
