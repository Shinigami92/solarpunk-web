import {
  attribute,
  cameraPosition,
  cameraProjectionMatrix,
  cameraViewMatrix,
  cross,
  exp,
  float,
  mod,
  normalize,
  positionGeometry,
  smoothstep,
  uniform,
  uv,
  varying,
  vec3,
  vec4,
} from 'three/tsl';
import { Color, Group, Mesh, Vector3, type Node } from 'three/webgpu';
import type { Player } from '../player/player.ts';
import { clamp } from '../world/random.ts';
import { facing, lightMaterial, softDot, sprites } from './effects.ts';

interface Spark {
  mesh: Mesh;
  origin: { value: Vector3 };
  tint: { value: Color };
  start: { value: number };
  age: { value: number };
}

/** Effects that make movement and success visible: streaks of air and sparks. */
export class Motion {
  readonly group = new Group();
  private readonly velocity = uniform(new Vector3(0, 0, 1));
  private readonly strength = uniform(0);
  private readonly streaks: Mesh;
  private readonly sparks: Spark[];
  private next = 0;
  private gustTime = 0;

  constructor() {
    this.streaks = this.createStreaks();
    this.sparks = [0, 1, 2].map((slot) => this.createSparks(slot));
    this.group.add(this.streaks, ...this.sparks.map(({ mesh }) => mesh));
  }

  /** Thin lines of air that stand still in the world while the player rushes past. */
  private createStreaks(): Mesh {
    const seed = attribute<'vec4'>('seed', 'vec4');
    const box = 30;
    const centre = mod(seed.xyz.mul(box).sub(cameraPosition), box)
      .sub(box / 2)
      .add(cameraPosition)
      .toVar();
    const along = normalize(this.velocity);
    const away = centre.sub(cameraPosition).toVar();
    const side = normalize(cross(along, away).add(vec3(0.0001, 0, 0)));
    const distance = away.length();
    const length = this.velocity.length().mul(0.045).add(0.2).mul(seed.w.add(0.5));
    const point = centre
      .add(along.mul(positionGeometry.y.mul(length)))
      .add(side.mul(positionGeometry.x.mul(distance.mul(0.0026).add(0.009))));
    // The middle of the view stays clear.
    const off = cross(along, away.div(distance.max(0.1))).length();
    const visible = smoothstep(box / 2, box / 4, distance)
      .mul(smoothstep(1.2, 3, distance))
      .mul(smoothstep(0.12, 0.45, off));
    const material = lightMaterial();
    material.vertexNode = cameraProjectionMatrix.mul(
      cameraViewMatrix.mul(vec4(point, 1)) as never,
    ) as never;
    const shape = smoothstep(0.5, 0, uv().x.sub(0.5).abs()).mul(
      smoothstep(0.5, 0.1, uv().y.sub(0.5).abs()),
    );
    material.fragmentNode = vec4(
      vec3(0.85, 0.97, 1)
        .mul(varying(visible.mul(this.strength)))
        .mul(shape)
        .mul(1.7),
      1,
    );
    const mesh = new Mesh(sprites(170, 77), material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 22;
    mesh.visible = false;
    return mesh;
  }

  private createSparks(slot: number): Spark {
    const origin = uniform(new Vector3());
    const tint = uniform(new Color(1, 0.7, 0.3));
    const start = uniform(0.2);
    const age = uniform(10);
    const seed = attribute<'vec4'>('seed', 'vec4');
    const direction = normalize(seed.xyz.sub(0.5).add(vec3(0.0001, 0, 0)));
    const own = age.mul(seed.w.mul(0.6).add(0.7)).toVar();
    const travel = float(1).sub(exp(own.mul(-3.2)));
    const centre = origin
      .add(direction.mul(start.add(travel.mul(seed.w.mul(1.6).add(0.9)))))
      .add(vec3(0, own.mul(0.9).sub(own.mul(own).mul(0.35)), 0)) as unknown as Node<'vec3'>;
    const life = smoothstep(0, 0.06, own).mul(smoothstep(1.35, 0.3, own));
    const material = lightMaterial();
    material.vertexNode = facing(centre, life.mul(seed.x.mul(0.07).add(0.05)));
    material.fragmentNode = vec4(tint.mul(varying(life)).mul(4).mul(softDot()), 1);
    const mesh = new Mesh(sprites(110, 41 + slot), material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 23;
    mesh.visible = false;
    return { mesh, origin, tint, start, age };
  }

  /** Sparks fly off from a small sphere, or from a wide one around a ring. */
  spark(x: number, y: number, z: number, color: number, start = 0.2): void {
    const spark = this.sparks[this.next++ % this.sparks.length]!;
    spark.origin.value.set(x, y, z);
    spark.tint.value.set(color);
    spark.start.value = start;
    spark.age.value = 0;
    spark.mesh.visible = true;
  }

  /** Air rushes past at once when a gust lifts the glider. */
  gust(): void {
    this.gustTime = 1.1;
  }

  update(player: Player, delta: number, calm: boolean): void {
    const { velocity, mode } = player;
    const speed = Math.hypot(velocity.x, velocity.y, velocity.z);
    const from = mode === 'glide' ? 13 : 11;
    this.gustTime = Math.max(0, this.gustTime - delta);
    const fast = this.gustTime > 0 ? 1 : clamp((speed - from) / 12, 0, 1);
    const wanted = calm || (mode !== 'glide' && mode !== 'ride') ? 0 : fast;
    this.strength.value += (wanted - this.strength.value) * (1 - Math.exp(-6 * delta));
    this.streaks.visible = this.strength.value > 0.01;
    if (speed > 1) this.velocity.value.set(velocity.x, velocity.y, velocity.z);
    for (const spark of this.sparks) {
      spark.age.value += delta;
      if (spark.age.value > 2) spark.mesh.visible = false;
    }
  }
}
