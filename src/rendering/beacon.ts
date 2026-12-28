import {
  AdditiveBlending,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicNodeMaterial,
  RingGeometry,
} from 'three/webgpu';
import {
  normalView,
  positionLocal,
  positionViewDirection,
  sin,
  smoothstep,
  time,
  uniform,
  uv,
  vec3,
} from 'three/tsl';

const HEIGHT = 46;

/** A column of golden light over the goal of a lesson. It fades when the player gets there. */
export class Beacon {
  readonly group = new Group();
  private readonly power = uniform(0);
  private readonly ring: Mesh;

  constructor() {
    const light = (): MeshBasicNodeMaterial => {
      const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
      material.blending = AdditiveBlending;
      material.side = DoubleSide;
      return material;
    };
    const gold = vec3(1, 0.72, 0.3);
    const column = light();
    const up = positionLocal.y.div(HEIGHT);
    const waves = sin(positionLocal.y.mul(0.9).sub(time.mul(3.2)))
      .mul(0.25)
      .add(0.75);
    // The light is thin at its edges, like a real column of mist.
    const facing = normalView.dot(positionViewDirection).abs();
    column.colorNode = gold
      .mul(smoothstep(1, 0.05, up).pow(1.6))
      .mul(facing.pow(2.6))
      .mul(waves)
      .mul(this.power)
      .mul(0.6);
    const geometry = new CylinderGeometry(0.5, 0.9, HEIGHT, 24, 12, true);
    geometry.translate(0, HEIGHT / 2, 0);
    const halo = light();
    const beat = sin(time.mul(2.4)).mul(0.2).add(0.8);
    halo.colorNode = gold.mul(uv().x.oneMinus()).mul(beat).mul(this.power).mul(1.1);
    this.ring = new Mesh(new RingGeometry(1.1, 1.55, 48).rotateX(-Math.PI / 2), halo);
    this.ring.position.y = 0.12;
    for (const mesh of [new Mesh(geometry, column), this.ring]) {
      mesh.renderOrder = 8;
      this.group.add(mesh);
    }
    this.group.visible = false;
  }

  update(
    delta: number,
    goal: { x: number; y: number; z: number } | undefined,
    player: { x: number; y: number; z: number },
  ): void {
    const { group, power } = this;
    if (goal && (goal.x !== group.position.x || goal.z !== group.position.z)) {
      // The old column goes out before the new one rises.
      power.value = Math.max(0, power.value - delta * 3);
      if (power.value === 0) group.position.set(goal.x, goal.y, goal.z);
    } else {
      const far = goal ? Math.hypot(goal.x - player.x, goal.y - player.y, goal.z - player.z) : 0;
      const wanted = goal ? Math.min(1, Math.max(0, (far - 4) / 26) ** 0.7) : 0;
      power.value += (wanted - power.value) * (1 - Math.exp(-3 * delta));
    }
    group.visible = power.value > 0.01;
  }
}
