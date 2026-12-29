import { float, mix, smoothstep, uv, vec3 } from 'three/tsl';
import {
  BufferAttribute,
  CylinderGeometry,
  DoubleSide,
  Euler,
  Group,
  MathUtils,
  Mesh,
  MeshStandardNodeMaterial,
  PlaneGeometry,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type Node,
  type PerspectiveCamera,
} from 'three/webgpu';
import { CONFIG } from '../config.ts';
import type { Player } from '../player/player.ts';
import { glowing, merged, metal, PALETTE } from './kit.ts';
import { createBicycleMaterial } from './life/bicycle-material.ts';
import { buildBicycle, OWN_BIKE } from './life/bicycle.ts';
import { Moving } from './life/moving.ts';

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

const UP = new Vector3(0, 1, 0);
const TILT = new Euler();
/** Teal, as the first lines of the colours in `bicycle-material.ts`. */
const OWN_HUE = 0.05;

/** What the player sees of the own gear: the solar wing and the bicycle. */
export class Gear {
  readonly group = new Group();
  /** Follows the eyes. The bicycle has its place in the world instead. */
  private readonly head = new Group();
  private readonly wing = new Group();
  private readonly bicycle: Moving;
  /** Way of the wheels in metres. */
  private rolled = 0;
  private wingOut = 0;
  /** 1 while the wing is folded for a dive. */
  private fold = 0;
  private bicycleOut = 0;
  private turn = 0;
  private lastYaw = 0;
  /** Slope of the ground in the direction of the bicycle, in radians, and where it was measured. */
  private slope = 0;
  private slopeGoal = 0;
  private readonly measured = new Vector3();
  private readonly spot = new Vector3();

  constructor(dusk: Node<'float'> = float(0)) {
    this.head.add(this.wing);
    this.bicycle = new Moving(
      buildBicycle(OWN_BIKE, true),
      createBicycleMaterial(OWN_BIKE, dusk),
      1,
      'own-bicycle',
    );
    // Nobody sits on it, so a shadow would look like a riderless bicycle.
    this.bicycle.mesh.castShadow = false;
    this.group.add(this.head, this.bicycle.mesh);
    this.buildWing();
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

  update(camera: PerspectiveCamera, player: Player, yaw: number, delta: number): void {
    const ease = 1 - Math.exp(-7 * delta);
    this.wingOut += ((player.mode === 'glide' ? 1 : 0) - this.wingOut) * ease;
    this.fold += ((player.folded ? 1 : 0) - this.fold) * (1 - Math.exp(-9 * delta));
    this.bicycleOut += ((player.mode === 'ride' ? 1 : 0) - this.bicycleOut) * ease;
    const rate = Math.atan2(Math.sin(yaw - this.lastYaw), Math.cos(yaw - this.lastYaw));
    this.lastYaw = yaw;
    this.turn += (MathUtils.clamp(rate / Math.max(delta, 0.001), -2, 2) * 0.16 - this.turn) * ease;

    this.head.position.copy(camera.position);
    // The glider follows the view, the bicycle stays on the ground.
    this.head.rotation.set(camera.rotation.x * 0.85 * this.wingOut, yaw, 0, 'YXZ');
    this.wing.visible = this.wingOut > 0.01;
    const { fold } = this;
    this.wing.position.set(0, 0.7 + (1 - this.wingOut) * 0.9 - fold * 0.12, -1.1 + fold * 0.3);
    this.wing.scale.set(Math.max(this.wingOut * (1 - fold * 0.6), 0.05), this.wingOut, 1);
    this.wing.rotation.set(fold * -0.3, 0, player.lean * 1.1);
    this.measureSlope(player, yaw);
    this.slope += (this.slopeGoal - this.slope) * ease;
    this.rolled += player.groundSpeed * delta;
    this.placeBicycle(camera, player, yaw);
  }

  /** The model stands on the ground and looks to +z, so it is turned half around. */
  private placeBicycle({ position }: PerspectiveCamera, player: Player, yaw: number): void {
    const { bicycle, slope, spot } = this;
    const shown = this.bicycleOut > 0.01;
    if (shown && !bicycle.mesh.visible) bicycle.jump(0);
    const lean = player.lean * 0.5;
    // From the grips down to the ground, in the frame of the leaning bicycle
    spot.set(0, -GRIPS, 0).applyEuler(TILT.set(slope, 0, lean));
    spot.y += gripsOn(slope) - (1 - this.bicycleOut) * 0.7;
    spot.z -= REACH;
    spot.applyAxisAngle(UP, yaw).add(position);
    bicycle.begin();
    bicycle.put(
      0,
      spot.x,
      spot.y,
      spot.z,
      yaw + Math.PI,
      -slope,
      -lean,
      shown ? 1 : 0,
      this.rolled,
      OWN_HUE,
      this.turn,
      player.groundSpeed / CONFIG.ride.sprint,
    );
    bicycle.end();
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
