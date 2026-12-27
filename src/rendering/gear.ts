import { mix, smoothstep, uv, vec3 } from 'three/tsl';
import {
  BoxGeometry,
  BufferAttribute,
  CatmullRomCurve3,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  MathUtils,
  Mesh,
  MeshStandardNodeMaterial,
  PlaneGeometry,
  Quaternion,
  Shape,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
  type BufferGeometry,
  type PerspectiveCamera,
} from 'three/webgpu';
import type { Player } from '../player/player.ts';
import { GEAR } from '../world/life/traffic.ts';
import { ceramic, glowing, merged, metal, PALETTE } from './kit.ts';

type Point = readonly [x: number, y: number, z: number];

// The bicycle is placed relative to the middle of the grips. The ground is 1.28 m below them, and
// the head of the rider is 0.7 m behind and 0.44 m above.
const WHEEL = 0.34;
const FRONT = new Vector3(0, -0.918, -0.66);
const REAR = new Vector3(0, -0.918, 1.06);
const CRANK = new Vector3(0, -1.01, 0.44);
const ARM = 0.165;
/** A point of the axis that the handlebar turns around, and its direction. */
const HEAD = new Vector3(0, 0, -0.27);
const HEAD_AXIS = new Vector3(0, 1, 0.2).normalize();

const onHead = (y: number): Point => [0, y, HEAD.z + (y * HEAD_AXIS.z) / HEAD_AXIS.y];

function pipe(points: readonly Point[], radius: number, steps = points.length * 8): BufferGeometry {
  const curve = new CatmullRomCurve3(points.map(([x, y, z]) => new Vector3(x, y, z)));
  return new TubeGeometry(curve, steps, radius, 12);
}

function wheelShape(): BufferGeometry {
  return merged(
    new TorusGeometry(WHEEL, 0.022, 12, 56).rotateY(Math.PI / 2),
    new CylinderGeometry(0.02, 0.02, 0.09, 14).rotateZ(Math.PI / 2),
    ...Array.from({ length: 9 }, (_, i) =>
      new CylinderGeometry(0.0025, 0.0025, 0.66, 4).rotateX((i / 9) * Math.PI),
    ),
  );
}

/** Part of a ring over a wheel. Angles start at the front and rise over the top to the back. */
function mudguard(from: number, to: number): BufferGeometry {
  const radius = 0.396;
  const end = (angle: number): BufferGeometry =>
    new SphereGeometry(0.03, 12, 8).translate(
      0,
      Math.sin(angle) * radius,
      -Math.cos(angle) * radius,
    );
  return merged(
    new TorusGeometry(radius, 0.03, 8, 40, to - from).rotateZ(from).rotateY(Math.PI / 2),
    end(from),
    end(to),
  );
}

/** Flat case around the chain, wide at the pedals and slim at the rear wheel. */
function chainGuard(): BufferGeometry {
  const length = Math.hypot(REAR.z - CRANK.z, REAR.y - CRANK.y);
  const [wide, slim] = [0.095, 0.05];
  // Where the straight sides touch both circles
  const lean = Math.acos((wide - slim) / length);
  const shape = new Shape();
  shape.absarc(0, 0, wide, lean, Math.PI * 2 - lean, false);
  shape.absarc(length, 0, slim, -lean, lean, false);
  return new ExtrudeGeometry(shape, {
    depth: 0.012,
    bevelSize: 0.006,
    bevelThickness: 0.006,
    bevelSegments: 3,
    curveSegments: 24,
  })
    .rotateY(-Math.PI / 2)
    .rotateX(-Math.atan2(REAR.y - CRANK.y, REAR.z - CRANK.z))
    .translate(0.082, CRANK.y, CRANK.z);
}

function saddle(): BufferGeometry {
  const seat = new SphereGeometry(1, 36, 20);
  const position = seat.getAttribute('position') as BufferAttribute;
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    // A slim nose in front, wide and slightly raised at the back
    const back = MathUtils.smoothstep(z, -0.5, 0.7);
    position.setXYZ(
      i,
      x * (0.026 + 0.062 * back),
      y * 0.028 + 0.018 * back - 0.02 * x * x * back,
      z * 0.135,
    );
  }
  seat.computeVertexNormals();
  return seat.translate(0, -0.365, 0.8);
}

/** Height of the eyes above the ground, and of the grips, and the way from the eyes to the grips. */
const EYES = 1.72;
const GRIPS = 1.28;
const REACH = 0.7;
/** Metres of a ride over which the slope is measured, so that kerbs don't throw the bicycle up. */
const SLOPE_WAY = 0.8;
const STEEPEST = 0.35;

/** Height of the grips, relative to the eyes, at which both wheels stand on a slope. */
export const gripsOn = (slope: number): number =>
  REACH * Math.tan(slope) + GRIPS / Math.cos(slope) - EYES;

/** What the player sees of the own gear: the solar wing and the bicycle. */
export class Gear {
  readonly group = new Group();
  private readonly wing = new Group();
  private readonly bicycle = new Group();
  private readonly steer = new Group();
  private readonly wheels: readonly [front: Mesh, rear: Mesh];
  private readonly crank = new Group();
  private readonly pedals: Mesh[] = [];
  private wingOut = 0;
  private bicycleOut = 0;
  private turn = 0;
  private lastYaw = 0;
  /** Slope of the ground in the direction of the bicycle, in radians, and where it was measured. */
  private slope = 0;
  private slopeGoal = 0;
  private readonly measured = new Vector3();

  constructor() {
    this.group.add(this.wing, this.bicycle);
    this.buildWing();
    const tyre = new MeshStandardNodeMaterial({ color: PALETTE.dark, roughness: 0.6 });
    const wheel = wheelShape();
    this.wheels = [new Mesh(wheel, tyre), new Mesh(wheel, tyre)];
    this.buildBicycle();
  }

  private buildWing(): void {
    // A swept, translucent sail with solar cells and a frame of light tubes.
    const span = 5.6;
    const sail = new PlaneGeometry(1, 1, 40, 12);
    const position = sail.getAttribute('position') as BufferAttribute;
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i) * 2;
      const t = position.getY(i) + 0.5;
      const chord = 1.7 * (1 - 0.55 * Math.abs(x) ** 1.6);
      const sweep = Math.abs(x) ** 1.5 * 0.95;
      const camber = Math.sin(t * Math.PI) * 0.2 * (1 - Math.abs(x) * 0.4);
      const billow = (1 - x * x) * 0.32;
      position.setXYZ(i, (x * span) / 2, camber + billow, (0.5 - t) * -chord + sweep - 0.55);
    }
    sail.computeVertexNormals();
    const cloth = new MeshStandardNodeMaterial({ side: DoubleSide, roughness: 0.35 });
    const cell = uv()
      .mul(vec3(26, 8, 1).xy)
      .fract()
      .sub(0.5)
      .abs();
    const seam = smoothstep(0.44, 0.49, cell.x.max(cell.y));
    const middle = smoothstep(0.5, 0.2, uv().x.sub(0.5).abs());
    const cells = mix(vec3(0.03, 0.16, 0.19), vec3(0.62, 0.72, 0.6), seam);
    cloth.colorNode = mix(vec3(0.95, 0.55, 0.34), cells, middle);
    // Sunlight shines through the cloth.
    cloth.emissiveNode = mix(vec3(0.55, 0.22, 0.09), vec3(0.02, 0.12, 0.12), middle).mul(0.8);
    const rib = metal(0xe6ded0);
    // An open frame that leaves the view free: two struts and a bar to hold on to.
    const strut = (side: number): BufferGeometry => {
      const top = new Vector3(side * 0.04, 0.22, 0.05);
      const foot = new Vector3(side * 0.74, -1.24, 0.22);
      const centre = top.clone().lerp(foot, 0.5);
      return new CylinderGeometry(0.009, 0.012, top.distanceTo(foot), 10)
        .applyQuaternion(
          new Quaternion().setFromUnitVectors(
            new Vector3(0, 1, 0),
            top.clone().sub(foot).normalize(),
          ),
        )
        .translate(centre.x, centre.y, centre.z);
    };
    const frame = new Mesh(
      merged(
        strut(-1),
        strut(1),
        new CylinderGeometry(0.011, 0.011, 1.5, 12).rotateZ(Math.PI / 2).translate(0, -1.24, 0.22),
        new CylinderGeometry(0.012, 0.012, 1.9, 8).rotateX(Math.PI / 2).translate(0, 0.27, -0.45),
      ),
      rib,
    );
    const grips = new Mesh(
      merged(
        ...[-1, 1].map((side) =>
          new CylinderGeometry(0.02, 0.02, 0.17, 14)
            .rotateZ(Math.PI / 2)
            .translate(side * 0.34, -1.24, 0.22),
        ),
      ),
      new MeshStandardNodeMaterial({ color: PALETTE.wood, roughness: 0.7 }),
    );
    const line = new Mesh(
      new CylinderGeometry(0.004, 0.004, 0.36, 6).rotateZ(Math.PI / 2).translate(0, -1.226, 0.21),
      glowing(0x8ff5cf, 2.2),
    );
    this.wing.add(grips, line);
    this.wing.add(new Mesh(sail, cloth), frame);
    this.wing.visible = false;
  }

  private buildBicycle(): void {
    const brass = metal(0xd8b071);
    const teal = ceramic(PALETTE.teal);
    const grip = new MeshStandardNodeMaterial({ color: PALETTE.wood, roughness: 0.7 });
    const leather = new MeshStandardNodeMaterial({ color: 0x5b2f1a, roughness: 0.55 });

    // Everything that turns with the handlebar
    const front = merged(
      new TorusGeometry(0.3, 0.013, 10, 40, Math.PI).rotateX(-Math.PI / 2 - 0.25),
      pipe([onHead(-0.05), onHead(-0.52)], 0.016),
      ...[-1, 1].map((side) =>
        pipe(
          [
            onHead(-0.49),
            [side * 0.052, -0.57, -0.4],
            [side * 0.056, -0.72, -0.5],
            [side * 0.05, FRONT.y, FRONT.z],
          ],
          0.013,
        ),
      ),
      new SphereGeometry(0.02, 14, 10).translate(...onHead(-0.05)),
      // A round bell
      new SphereGeometry(0.03, 20, 14).scale(1, 0.8, 1).translate(0.14, -0.035, -0.255),
      // Arms for the basket and for the lamp in front of it
      ...[-0.07, 0.07].map((x) =>
        pipe([onHead(-0.3), [x, -0.275, -0.42], [x, -0.275, -0.68]], 0.007),
      ),
      pipe(
        [
          [0, -0.275, -0.6],
          [0, -0.26, -0.74],
          [0, -0.17, -0.77],
        ],
        0.006,
      ),
    );
    const grips = merged(
      ...[-1, 1].map((side) =>
        new CylinderGeometry(0.02, 0.02, 0.14, 14)
          .rotateX(Math.PI / 2)
          .translate(side * 0.3, 0, 0.05),
      ),
    );
    const basket = merged(
      ...Array.from({ length: 5 }, (_, i) =>
        new TorusGeometry(0.17 + i * 0.008, 0.006, 6, 32)
          .rotateX(Math.PI / 2)
          .translate(0, -0.26 + i * 0.045, -0.53),
      ),
      ...Array.from({ length: 12 }, (_, i) => {
        const angle = (i / 12) * Math.PI * 2;
        return new BoxGeometry(0.006, 0.2, 0.006).translate(
          Math.cos(angle) * 0.185,
          -0.17,
          Math.sin(angle) * 0.185 - 0.53,
        );
      }),
      new CylinderGeometry(0.17, 0.17, 0.008, 32).translate(0, -0.263, -0.53),
    );
    const lamp = new Mesh(
      new SphereGeometry(0.03, 20, 14),
      new MeshStandardNodeMaterial({ color: 0x222222, emissive: 0xffe2a8, emissiveIntensity: 1.6 }),
    );
    lamp.position.set(0, -0.16, -0.77);
    const guard = new Mesh(mudguard(0.6, 3.25), teal);
    guard.position.copy(FRONT);
    this.wheels[0].position.copy(FRONT);
    // These parts are placed in the frame of the bicycle, but turn around the head tube.
    const parts = new Group();
    parts.position.copy(HEAD).negate();
    parts.add(new Mesh(front, brass), new Mesh(grips, grip), new Mesh(basket, grip), lamp);
    parts.add(this.wheels[0], guard);
    this.steer.position.copy(HEAD);
    this.steer.add(parts);

    const body = merged(
      // One flowing line from the handlebar down to the pedals and up to the saddle
      pipe(
        [
          onHead(-0.37),
          [0, -0.62, -0.25],
          [0, -0.88, -0.03],
          [0, -1.005, 0.24],
          [0, CRANK.y, CRANK.z],
          [0, -0.86, 0.57],
          [0, -0.6, 0.69],
          [0, -0.39, 0.77],
        ],
        0.028,
        64,
      ),
      pipe([onHead(-0.29), onHead(-0.46)], 0.026),
      ...[-0.29, -0.46].map((y) => new SphereGeometry(0.03, 16, 10).translate(0, y, onHead(y)[2])),
      ...[-1, 1].flatMap((side) => [
        // Stays from the pedals and from the saddle to the rear wheel
        pipe(
          [
            [side * 0.02, CRANK.y, CRANK.z + 0.02],
            [side * 0.055, -0.99, 0.62],
            [side * 0.055, REAR.y, REAR.z],
          ],
          0.011,
        ),
        pipe(
          [
            [side * 0.015, -0.53, 0.72],
            [side * 0.055, -0.6, 0.83],
            [side * 0.055, REAR.y, REAR.z],
          ],
          0.009,
        ),
        // Carrier
        pipe(
          [
            [side * 0.02, -0.5, 0.735],
            [side * 0.075, -0.465, 0.9],
            [side * 0.075, -0.465, 1.32],
            [0, -0.465, 1.38],
          ],
          0.007,
        ),
        pipe(
          [
            [side * 0.075, -0.465, 1.2],
            [side * 0.06, REAR.y, REAR.z],
          ],
          0.006,
        ),
      ]),
      new CylinderGeometry(0.03, 0.03, 0.09, 18)
        .rotateZ(Math.PI / 2)
        .translate(0, CRANK.y, CRANK.z),
    );
    const shell = merged(mudguard(-0.2, 2.5).translate(0, REAR.y, REAR.z), chainGuard());
    const slats = merged(
      ...[-0.045, 0, 0.045].map((x) =>
        new BoxGeometry(0.03, 0.01, 0.42).translate(x, -0.456, 1.13),
      ),
    );
    this.wheels[1].position.copy(REAR);

    const arms = merged(
      new CylinderGeometry(0.012, 0.012, 0.2, 12).rotateZ(Math.PI / 2),
      ...[-1, 1].map((side) =>
        new BoxGeometry(0.014, ARM + 0.02, 0.022).translate(side * 0.095, (side * ARM) / 2, 0),
      ),
    );
    this.crank.position.copy(CRANK);
    this.crank.add(new Mesh(arms, brass));
    for (const side of [-1, 1]) {
      const pedal = new Mesh(new BoxGeometry(0.09, 0.02, 0.075), grip);
      pedal.position.set(side * 0.147, side * ARM, 0);
      this.pedals.push(pedal);
      this.crank.add(pedal);
    }

    this.bicycle.add(this.steer, this.wheels[1], this.crank);
    this.bicycle.add(new Mesh(body, brass), new Mesh(shell, teal), new Mesh(slats, grip));
    this.bicycle.add(new Mesh(saddle(), leather));
    this.bicycle.visible = false;
  }

  update(camera: PerspectiveCamera, player: Player, yaw: number, delta: number): void {
    const ease = 1 - Math.exp(-7 * delta);
    this.wingOut += ((player.mode === 'glide' ? 1 : 0) - this.wingOut) * ease;
    this.bicycleOut += ((player.mode === 'ride' ? 1 : 0) - this.bicycleOut) * ease;
    const rate = Math.atan2(Math.sin(yaw - this.lastYaw), Math.cos(yaw - this.lastYaw));
    this.lastYaw = yaw;
    this.turn += (MathUtils.clamp(rate / Math.max(delta, 0.001), -2, 2) * 0.16 - this.turn) * ease;

    this.group.position.copy(camera.position);
    // The glider follows the view, the bicycle stays on the ground.
    this.group.rotation.set(camera.rotation.x * 0.85 * this.wingOut, yaw, 0, 'YXZ');
    this.wing.visible = this.wingOut > 0.01;
    this.wing.position.set(0, 0.7 + (1 - this.wingOut) * 0.9, -1.1);
    this.wing.scale.set(Math.max(this.wingOut, 0.05), this.wingOut, 1);
    this.wing.rotation.set(0, 0, player.lean * 1.1);
    this.bicycle.visible = this.bicycleOut > 0.01;
    this.measureSlope(player, yaw);
    this.slope += (this.slopeGoal - this.slope) * ease;
    this.bicycle.position.set(0, gripsOn(this.slope) - (1 - this.bicycleOut) * 0.7, -REACH);
    this.bicycle.rotation.set(this.slope, 0, player.lean * 0.5);
    this.steer.quaternion.setFromAxisAngle(HEAD_AXIS, this.turn);
    const way = player.groundSpeed * delta;
    for (const wheel of this.wheels) wheel.rotation.x -= way / WHEEL;
    this.crank.rotation.x -= (way / GEAR) * Math.PI * 2;
    // The feet keep the pedals level.
    for (const pedal of this.pedals) pedal.rotation.x = -this.crank.rotation.x;
  }

  /** The way of the player tells the slope, on streets as well as on bridges and ramps. */
  private measureSlope({ position, grounded }: Player, yaw: number): void {
    const { measured } = this;
    const dx = position.x - measured.x;
    const dz = position.z - measured.z;
    const way = Math.hypot(dx, dz);
    if (grounded && way < SLOPE_WAY) return;
    const ahead = -Math.sin(yaw) * dx - Math.cos(yaw) * dz;
    // Far jumps are teleports, and rolling sideways tells nothing.
    const known = grounded && way < SLOPE_WAY * 4 && Math.abs(ahead) > way * 0.7;
    const slope = known ? Math.atan((position.y - measured.y) / ahead) : 0;
    this.slopeGoal = MathUtils.clamp(slope, -STEEPEST, STEEPEST);
    measured.set(position.x, position.y, position.z);
  }
}
