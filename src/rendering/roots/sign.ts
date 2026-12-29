import {
  attribute,
  cameraPosition,
  cross,
  exp,
  float,
  fract,
  positionGeometry,
  smoothstep,
  time,
  uniform,
  varying,
  vec3,
} from 'three/tsl';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Mesh,
  MeshBasicNodeMaterial,
} from 'three/webgpu';
import { lilyLine, SIGN_TOP } from '../../world/roots/sign.ts';

const ROWS = 150;

/**
 * Once the living roots have bloomed, slow waves of light run up the Solar Lily. This is one draw
 * call with 900 triangles that covers only thin lines, and nothing at all before.
 */
export class LilySign {
  readonly mesh: Mesh;
  private readonly power = uniform(0);

  /** `ground` is the height of the ground below the lily. */
  constructor(ground: number) {
    const position: number[] = [];
    const ahead: number[] = [];
    const side: number[] = [];
    const index: number[] = [];
    for (let k = 0; k < 3; k++)
      for (let j = 0; j <= ROWS; j++) {
        const y = (j / ROWS) * SIGN_TOP;
        const [a, b] = [lilyLine(k, y - 0.5), lilyLine(k, y + 0.5)];
        const [x, , z] = lilyLine(k, y);
        const n = position.length / 3;
        for (const s of [-1, 1]) {
          position.push(x, y, z);
          ahead.push(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
          side.push(s);
        }
        if (j < ROWS) index.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
      }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
    geometry.setAttribute('normal', new BufferAttribute(new Float32Array(ahead), 3));
    geometry.setAttribute('side', new BufferAttribute(new Float32Array(side), 1));
    geometry.setIndex(index);
    geometry.computeBoundingSphere();

    const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
    material.blending = AdditiveBlending;
    material.side = DoubleSide;
    const edge = attribute<'float'>('side', 'float');

    // The mesh only stands higher than the middle of the world, it is not turned.
    const eye = cameraPosition.sub(vec3(0, ground, 0)).sub(positionGeometry);
    const far = eye.length();
    // From the edge of the city the line is still about three pixels wide.
    const width = far.mul(0.0052).clamp(1.1, 9);
    const across = cross(attribute<'vec3'>('normal', 'vec3'), eye).normalize();
    // A little closer to the eye than the strand, or its round back would hide the edges.
    material.positionNode = positionGeometry
      .add(eye.normalize().mul(width.mul(0.5).add(1.1)))
      .add(across.mul(edge.mul(width))) as never;
    const y = varying(positionGeometry.y);
    const wave = fract(y.mul(0.0085).sub(time.mul(0.14)));
    const front = smoothstep(1, 0.96, wave).mul(exp(wave.sub(0.96).mul(5)));
    // A bright core in a wide veil
    const near = float(1).sub(varying(edge).abs()).clamp(0, 1);
    const soft = near.pow(7).mul(1.6).add(near.pow(2).mul(0.4));
    material.colorNode = vec3(1, 0.5, 0.13)
      .mul(soft)
      .mul(front.mul(9).add(0.1))
      .mul(this.power) as never;
    this.mesh = new Mesh(geometry, material);
    this.mesh.name = 'light of the roots';
    this.mesh.position.y = ground;
    this.mesh.renderOrder = 8;
    this.mesh.visible = false;
  }

  update(delta: number, awake: boolean): void {
    const { power, mesh } = this;
    if (!awake && power.value === 0) return;
    power.value = Math.max(0, Math.min(1, power.value + (awake ? delta : -delta) * 0.25));
    mesh.visible = power.value > 0;
  }
}
