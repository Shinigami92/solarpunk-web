import { mix, smoothstep, uv, vec3 } from 'three/tsl';
import {
  BoxGeometry,
  BufferAttribute,
  CylinderGeometry,
  DoubleSide,
  Group,
  MathUtils,
  Mesh,
  MeshStandardNodeMaterial,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type BufferGeometry,
  type PerspectiveCamera,
} from 'three/webgpu';
import type { Player } from '../player/player.ts';
import { ceramic, glowing, merged, metal, PALETTE } from './kit.ts';

/** What the player sees of the own gear: the solar wing and the bicycle. */
export class Gear {
  readonly group = new Group();
  private readonly wing = new Group();
  private readonly bicycle = new Group();
  private readonly steer = new Group();
  private readonly wheel: Mesh;
  private wingOut = 0;
  private bicycleOut = 0;
  private turn = 0;
  private lastYaw = 0;

  constructor() {
    this.group.add(this.wing, this.bicycle);
    this.buildWing();
    this.wheel = this.buildBicycle();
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
      const middle = top.clone().lerp(foot, 0.5);
      return new CylinderGeometry(0.009, 0.012, top.distanceTo(foot), 10)
        .applyQuaternion(
          new Quaternion().setFromUnitVectors(
            new Vector3(0, 1, 0),
            top.clone().sub(foot).normalize(),
          ),
        )
        .translate(middle.x, middle.y, middle.z);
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

  private buildBicycle(): Mesh {
    const frame = metal(0xd8b071);
    const bar = merged(
      new TorusGeometry(0.3, 0.013, 10, 40, Math.PI).rotateX(-Math.PI / 2 - 0.25),
      new CylinderGeometry(0.016, 0.016, 0.5, 10).translate(0, -0.24, -0.27),
      new CylinderGeometry(0.03, 0.03, 0.05, 16).rotateX(Math.PI / 2).translate(0.14, 0.02, -0.27),
    );
    const grips = merged(
      ...[-1, 1].map((side) =>
        new CylinderGeometry(0.02, 0.02, 0.14, 14)
          .rotateX(Math.PI / 2)
          .translate(side * 0.3, 0, 0.05),
      ),
    );
    const grip = new MeshStandardNodeMaterial({ color: PALETTE.wood, roughness: 0.7 });
    const basket = merged(
      ...Array.from({ length: 5 }, (_, i) =>
        new TorusGeometry(0.17 + i * 0.008, 0.006, 6, 32)
          .rotateX(Math.PI / 2)
          .translate(0, -0.26 + i * 0.045, -0.52),
      ),
      ...Array.from({ length: 12 }, (_, i) => {
        const angle = (i / 12) * Math.PI * 2;
        return new BoxGeometry(0.006, 0.2, 0.006).translate(
          Math.cos(angle) * 0.185,
          -0.17,
          Math.sin(angle) * 0.185 - 0.52,
        );
      }),
    );
    const lamp = new Mesh(
      new SphereGeometry(0.03, 20, 14),
      new MeshStandardNodeMaterial({ color: 0x222222, emissive: 0xffe2a8, emissiveIntensity: 1.6 }),
    );
    lamp.position.set(0, -0.16, -0.76);
    const wheel = new Mesh(
      merged(
        new TorusGeometry(0.34, 0.022, 12, 56).rotateY(Math.PI / 2),
        ...Array.from({ length: 9 }, (_, i) =>
          new CylinderGeometry(0.0025, 0.0025, 0.66, 4).rotateX((i / 9) * Math.PI),
        ),
      ),
      new MeshStandardNodeMaterial({ color: PALETTE.dark, roughness: 0.6 }),
    );
    wheel.position.set(0, -0.76, -0.66);
    const guard = new Mesh(
      new TorusGeometry(0.385, 0.03, 8, 40, Math.PI * 0.8).rotateY(Math.PI / 2).rotateX(-0.2),
      ceramic(PALETTE.teal),
    );
    guard.position.copy(wheel.position);
    this.steer.add(new Mesh(bar, frame), new Mesh(grips, grip), new Mesh(basket, grip), lamp);
    this.steer.add(wheel, guard);
    this.bicycle.add(this.steer);
    this.bicycle.visible = false;
    return wheel;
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
    this.bicycle.position.set(0, -0.44 - (1 - this.bicycleOut) * 0.7, -0.7);
    this.bicycle.rotation.z = player.lean * 0.5;
    this.steer.rotation.y = this.turn;
    this.wheel.rotation.x -= (player.groundSpeed * delta) / 0.34;
  }
}
