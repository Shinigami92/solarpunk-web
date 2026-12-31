import {
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardNodeMaterial,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type BufferGeometry,
  type Material,
} from 'three/webgpu';
import { color as glowOf, float, positionLocal, sin } from 'three/tsl';
import { WindRings } from '../gameplay/puzzles.ts';
import { CLAMP, CLAMPS, WIND_FROM } from '../world/sites/routes.ts';
import { ceramic, glowing, merged, metal, wing } from './kit.ts';
import { windTime } from './wind.ts';

const TAU = Math.PI * 2;
/** From the outside to the inside. The cables of the winches pass above them. */
const RINGS = [
  { r: 11.2, y: 4.5, sails: 24, color: 0xf2674a, light: 0xff6a3c },
  { r: 8.9, y: 6.3, sails: 20, color: 0xf0b23e, light: 0xffc046 },
  { r: 6.6, y: 8.1, sails: 14, color: 0x2fae9f, light: 0x4ff0d2 },
] as const;
/** Radius of the round gates. */
const GATE = 1.45;
/** Dials on the houses of the winches. */
const DIAL = { r: 1.08, y: 2.3, out: 19.75, rings: [0.82, 0.58, 0.34] } as const;
/** The wind enters through the great harp and ends in the mast. */
const FROM = { r: 28.4, y: 8.4 };
const TO = { r: 1.4, y: 9.2 };

const solid = (geometry: BufferGeometry, material: Material): Mesh => {
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
};

/** Three rings of sails around the mast, each with one gate, and the wind that looks for its way. */
export class WindRingsView {
  readonly group = new Group();
  private readonly wind: WindRings;
  private readonly rings: Group[];
  private readonly beam: InstancedMesh;
  private readonly dials = new Group();
  private readonly hands: { hand: Mesh; gate: Mesh; ring: number; angle: number }[] = [];
  private readonly matrix = new Matrix4();
  private readonly spot = new Vector3();
  private readonly turn = new Quaternion();
  private readonly size = new Vector3();
  private readonly way = new Vector3();
  /** How far the wind has come, counted in parts of its way. */
  private reach = 1;

  constructor(wind: WindRings) {
    this.wind = wind;
    this.rings = RINGS.map((_, i) => this.createRing(i));
    this.rings.forEach((ring, i) => (ring.rotation.y = this.goal(i)));
    this.dials.add(this.createMarks(), ...CLAMPS.map((_, i) => this.createDial(i)));
    this.group.add(...this.rings, this.dials);
    const light = new MeshStandardNodeMaterial({ color: 0x201a10, roughness: 0.5 });
    const along = positionLocal.y;
    light.emissiveNode = glowOf(0xffcf6e).mul(
      // Pulses run along each part, from the harp to the mast.
      sin(along.mul(22).sub(windTime.mul(7)))
        .mul(0.5)
        .add(float(2)),
    );
    this.beam = new InstancedMesh(
      new CylinderGeometry(0.075, 0.075, 1, 8, 1).translate(0, 0.5, 0),
      light,
      RINGS.length + 1,
    );
    this.beam.frustumCulled = false;
    this.group.add(this.beam);
  }

  /**
   * A dial at each winch shows the rings from above, because the house hides most of them. Up is
   * where the player looks to.
   */
  private createDial(winch: number): Group {
    const angle = CLAMPS[winch]!;
    const dial = new Group();
    dial.position.set(Math.cos(angle) * DIAL.out, DIAL.y, Math.sin(angle) * DIAL.out);
    dial.rotation.y = Math.PI / 2 - angle;
    const { r } = DIAL;
    const plate = new MeshStandardNodeMaterial({ color: 0x12383a, roughness: 0.35 });
    // Where the wind comes from, with a mark for each step around it
    const wind = Math.PI - WIND_FROM + angle;
    const ticks = Array.from({ length: WindRings.STEPS }, (_, k) =>
      new CylinderGeometry(0.014, 0.014, 0.1, 6)
        .translate(0, r - 0.09, 0.04)
        .rotateZ(wind + (k / WindRings.STEPS) * TAU),
    );
    dial.add(
      solid(new CylinderGeometry(r, r, 0.06, 56).rotateX(Math.PI / 2), plate),
      solid(
        merged(
          new TorusGeometry(r, 0.05, 10, 64),
          new CylinderGeometry(0.05, 0.05, 0.5, 12).rotateX(Math.PI / 2).translate(0, 0, -0.27),
          ...ticks,
        ),
        metal(),
      ),
      new Mesh(
        merged(
          new CylinderGeometry(0.02, 0.02, r - 0.2, 8).translate(0, (r + 0.16) / 2, 0.045),
          new ConeGeometry(0.075, 0.2, 16).rotateZ(Math.PI).translate(0, 0.2, 0.045),
        ).rotateZ(wind),
        glowing(0xffcf6e, 1.9),
      ),
    );
    const hands = RINGS.map(({ light }, i) => {
      const radius = DIAL.rings[i]!;
      const gap = 0.13 / radius;
      const hand = new Mesh(
        merged(
          new TorusGeometry(radius, 0.032, 8, 56, TAU - gap * 2).rotateZ(Math.PI / 2 + gap),
          new TorusGeometry(0.115, 0.03, 8, 28).translate(0, radius, 0),
        ),
        glowing(light, 1.25),
      );
      hand.position.z = 0.06;
      // Fills with gold as soon as the gate stands in the wind.
      const gate = new Mesh(
        new SphereGeometry(0.1, 20, 12).scale(1, 1, 0.35),
        glowing(0xffcf6e, 2.6),
      );
      gate.position.y = radius;
      hand.add(gate);
      dial.add(hand);
      return { hand, gate, ring: i, angle };
    });
    this.hands.push(...hands);
    return dial;
  }

  private createRing(index: number): Group {
    const { r, y, sails, color, light } = RINGS[index]!;
    const ring = new Group();
    // The gate is round, so an arc that lies further from its middle comes closer.
    const arc = (radius: number, tube: number, up: number): BufferGeometry => {
      const gap = Math.asin(Math.sqrt(GATE ** 2 - up ** 2) / r);
      return new TorusGeometry(radius, tube, 8, 90, TAU - gap * 2)
        .rotateZ(gap)
        .rotateX(Math.PI / 2)
        .translate(0, up, 0);
    };
    const leaves: BufferGeometry[] = [];
    const posts: BufferGeometry[] = [];
    for (let k = 1; k < sails; k++) {
      const angle = (k / sails) * TAU;
      const wide = (TAU * r) / sails;
      const place = (geometry: BufferGeometry): BufferGeometry =>
        geometry
          .rotateY(-(angle + Math.PI / 2))
          .translate(Math.cos(angle) * r, 0, Math.sin(angle) * r);
      leaves.push(
        place(
          wing(
            2.3,
            (t) => wide * 0.86 * Math.sin(Math.PI * (0.1 + t * 0.86)) ** 0.7,
            () => 0.16,
            (t) => Math.sin(Math.PI * t) * 0.34,
            0.045,
            7,
          ).translate(0, -1.02, 0),
        ),
      );
      posts.push(place(new CylinderGeometry(0.022, 0.03, 2.5, 6).translate(0, 0.05, 0.05)));
    }
    // Spokes carry the ring from the mast.
    const spokes = [0, 1, 2, 3, 4].map((k) => {
      const long = r - 1.5;
      return new CylinderGeometry(0.03, 0.06, long, 6)
        .rotateZ(Math.PI / 2)
        .translate(1.5 + long / 2, 0, 0)
        .rotateY(-((k + 0.5) / 5) * TAU);
    });
    const hoop = (radius: number, tube: number): BufferGeometry =>
      new TorusGeometry(radius, tube, 10, 56).rotateY(Math.PI / 2).translate(r, 0, 0);
    const cloth = ceramic(color);
    cloth.side = DoubleSide;
    const lit = glowing(light, 2.2);
    ring.add(
      solid(merged(...leaves), cloth),
      solid(
        merged(
          arc(r, 0.09, -0.95),
          arc(r, 0.06, 1.12),
          hoop(GATE, 0.13),
          new TorusGeometry(1.5, 0.12, 8, 40).rotateX(Math.PI / 2),
          ...posts,
          ...spokes,
        ),
        ceramic(),
      ),
      new Mesh(
        merged(
          hoop(GATE - 0.17, 0.05),
          arc(r + 0.1, 0.035, -0.95),
          // The arrow on top shows from below where the gate looks to.
          new ConeGeometry(0.34, 1.1, 20).rotateZ(-Math.PI / 2).translate(r + 0.3, GATE + 0.43, 0),
        ),
        lit,
      ),
    );
    ring.position.y = y;
    return ring;
  }

  /** Two small bands at each winch have the colours of its rings. */
  private createMarks(): Group {
    const marks = new Group();
    WindRings.PAIRS.forEach((pair, i) => {
      const angle = CLAMPS[i]!;
      pair.forEach((ring, k) => {
        const mark = new Mesh(
          merged(
            new TorusGeometry(0.2, 0.035, 8, 32).rotateX(Math.PI / 2),
            new SphereGeometry(0.06, 12, 8).translate(0.2, 0, 0),
          ),
          glowing(RINGS[ring]!.light, 1.6),
        );
        mark.position.set(Math.cos(angle) * CLAMP, 0.62 + k * 0.16, Math.sin(angle) * CLAMP);
        marks.add(mark);
      });
    });
    return marks;
  }

  private goal(index: number): number {
    return (-this.wind.rings[index]! / WindRings.STEPS) * TAU;
  }

  /** `distance` is how far the player is away. */
  update(delta: number, distance: number): void {
    const { wind, rings, beam, matrix, spot, turn, size, way } = this;
    rings.forEach(({ rotation }, i) => {
      const goal = this.goal(i);
      rotation.y +=
        Math.atan2(Math.sin(goal - rotation.y), Math.cos(goal - rotation.y)) *
        (1 - Math.exp(-2.6 * delta));
    });
    this.dials.visible = distance < 90;
    for (const { hand, gate, ring, angle } of this.hands) {
      const { y } = rings[ring]!.rotation;
      hand.rotation.z = Math.PI + y + angle;
      const off = Math.abs(Math.sin((y - this.goal(ring)) / 2));
      const lit = wind.isOpen(ring) && off < 0.05 ? 1 : 0;
      gate.scale.setScalar(
        Math.max(1e-3, gate.scale.x + (lit - gate.scale.x) * (1 - Math.exp(-9 * delta))),
      );
    }
    // The wind goes on through every open gate and stops at the first closed ring.
    const goal = wind.open + 1;
    this.reach += Math.max(-delta * 5, Math.min(delta * 1.8, goal - this.reach));
    const stops = [FROM, ...RINGS, TO];
    const c = Math.cos(WIND_FROM);
    const s = Math.sin(WIND_FROM);
    for (let i = 0; i <= RINGS.length; i++) {
      const [from, to] = [stops[i]!, stops[i + 1]!];
      const share = Math.min(1, Math.max(0, this.reach - i));
      way.set((to.r - from.r) * c, to.y - from.y, (to.r - from.r) * s);
      const long = way.length();
      turn.setFromUnitVectors(UP, way.divideScalar(long));
      size.set(1, Math.max(1e-4, long * share), 1);
      beam.setMatrixAt(i, matrix.compose(spot.set(from.r * c, from.y, from.r * s), turn, size));
    }
    beam.instanceMatrix.needsUpdate = true;
  }
}

const UP = new Vector3(0, 1, 0);
