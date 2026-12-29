import {
  attribute,
  cameraProjectionMatrix,
  cameraViewMatrix,
  cross,
  mix,
  normalize,
  positionGeometry,
  smoothstep,
  uv,
  varying,
  vec3,
  vec4,
} from 'three/tsl';
import {
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  Mesh,
  NormalBlending,
  type Node,
} from 'three/webgpu';
import { clamp, smoothstep as ease } from '../world/random.ts';
import type { Way } from '../world/life/ways.ts';
import { facing, lightMaterial, softDot, sprites } from './effects.ts';

const DASHES = 46;
const SPARKS = 58;
/** The first sparks fly ahead together, as a comet that shows the direction from far away. */
const COMET = 18;
const COMET_SPEED = 17;
/** Blades of grass would hide the light on the ground. */
const OVER_GRASS = 0.5;
/** Metres that the light reaches ahead, and its speed. */
const REACH = 62;
const SPEED = 8.5;

/** Golden light that runs along the ground, away from the player. */
export class LeadLight {
  readonly group = new Group();
  private readonly dashes = this.layer(DASHES);
  private readonly sparks = this.layer(SPARKS);
  private glow = 0;
  private time = 0;
  /** The point of the way next to the player. */
  private at = 0;
  private way: Way | undefined;

  constructor() {
    const spot = attribute<'vec4'>('spot', 'vec4');
    const heading = attribute<'vec3'>('heading', 'vec3');
    const seed = attribute<'vec4'>('seed', 'vec4');

    // Flat drops of light with a tail, close above the paving. They cover the ground a little,
    // because light that is only added disappears on sunny stone.
    const side = normalize(cross(vec3(0, 1, 0), heading));
    const along = positionGeometry.y.mul(seed.x.mul(1.1).add(1.7));
    const across = positionGeometry.x.mul(seed.y.mul(0.14).add(0.34));
    const lane = seed.z.sub(0.5).mul(1.1);
    const point = spot.xyz.add(heading.mul(along)).add(side.mul(across.add(lane)));
    const flat = lightMaterial();
    flat.blending = NormalBlending;
    flat.side = DoubleSide;
    flat.vertexNode = cameraProjectionMatrix.mul(
      cameraViewMatrix.mul(vec4(point as unknown as Node<'vec3'>, 1)) as never,
    ) as never;
    const { x: u, y: v } = uv();
    // Round in front, thin at the end
    const wide = v.pow(1.2).mul(v.pow(5).oneMinus().max(0.0001).sqrt()).mul(1.15).add(0.02);
    const slim = u.sub(0.5).abs().mul(2).div(wide);
    const drop = smoothstep(1, 0.1, slim).mul(v.pow(1.5)).toVar();
    const gold = mix(vec3(1, 0.36, 0.03), vec3(1, 0.72, 0.3), drop.pow(3)).mul(3.2);
    flat.fragmentNode = vec4(gold, drop.mul(varying(spot.w)).mul(0.95).clamp(0, 1));

    // Sparks fly over them like fireflies.
    const round = lightMaterial();
    round.vertexNode = facing(
      spot.xyz as unknown as Node<'vec3'>,
      seed.w.mul(0.14).add(0.13).mul(spot.w.min(2.4)) as unknown as Node<'float'>,
    );
    round.fragmentNode = vec4(vec3(1, 0.6, 0.2).mul(varying(spot.w)).mul(softDot()).mul(7), 1);
    this.dashes.mesh.material = flat;
    this.sparks.mesh.material = round;
    this.group.add(this.dashes.mesh, this.sparks.mesh);
    this.group.visible = false;
  }

  private layer(count: number): {
    mesh: Mesh;
    spot: InstancedBufferAttribute;
    heading: InstancedBufferAttribute;
  } {
    const geometry = sprites(count, 91 + count);
    const spot = new InstancedBufferAttribute(new Float32Array(count * 4), 4);
    const heading = new InstancedBufferAttribute(new Float32Array(count * 3).fill(1), 3);
    geometry.setAttribute('spot', spot);
    geometry.setAttribute('heading', heading);
    const mesh = new Mesh(geometry);
    mesh.frustumCulled = false;
    mesh.renderOrder = 21;
    return { mesh, spot, heading };
  }

  update(delta: number, player: { x: number; z: number }, way: Way | undefined, on: boolean): void {
    if (way && way !== this.way) this.at = 0;
    if (way) this.way = way;
    this.glow = clamp(this.glow + (on ? delta * 1.6 : -delta * 0.9), 0, 1);
    this.group.visible = this.glow > 0;
    const points = this.way?.points;
    if (!this.group.visible || !points || points.length < 3) return;
    this.time += delta;
    // Only a little ahead is searched, so that the light never jumps to another part of the way.
    let best = Infinity;
    const first = this.at;
    for (let i = first; i < Math.min(points.length, first + 40); i++) {
      const away = Math.hypot(points[i]!.x - player.x, points[i]!.z - player.z);
      if (away >= best) continue;
      best = away;
      this.at = i;
    }
    this.fill(this.dashes, DASHES, 0.07, 1);
    this.fill(this.sparks, SPARKS, 0.62, 1.25);
  }

  private fill(
    { spot, heading }: { spot: InstancedBufferAttribute; heading: InstancedBufferAttribute },
    count: number,
    up: number,
    fast: number,
  ): void {
    const points = this.way!.points;
    for (let i = 0; i < count; i++) {
      const comet = up > 0.2 && i < COMET;
      const ahead = comet
        ? ((this.time * COMET_SPEED) % REACH) - i * 0.34
        : ((i / count) * REACH + this.time * SPEED * fast) % REACH;
      const s = this.at + 1 + ahead;
      const k = Math.floor(s);
      const [a, b] = [points[k], points[k + 1]];
      if (!a || !b || ahead < 0) {
        spot.setXYZW(i, 0, -50, 0, 0);
        continue;
      }
      const t = s - k;
      const wave = up > 0.2 ? Math.sin(this.time * 2.3 + i * 2.1) : 0;
      const [dx, dy, dz] = [b.x - a.x, b.y - a.y, b.z - a.z];
      const long = Math.hypot(dx, dy, dz) || 1;
      const sway = up > 0.2 && !comet ? Math.sin(i * 5.3 + this.time) * 0.6 : 0;
      const light =
        this.glow *
        ease(0, comet ? 1.5 : 4, ahead) *
        (comet ? 2.4 * (1 - i / COMET) : 1) *
        (1 - ease(REACH * 0.55, REACH, ahead)) *
        (1 - ease(points.length - 5, points.length - 1, s));
      spot.setXYZW(
        i,
        a.x + dx * t - (dz / long) * sway,
        a.y +
          dy * t +
          (a.grass + (b.grass - a.grass) * t) * OVER_GRASS +
          (comet ? 1.15 + Math.sin(s * 0.4) * 0.25 : up * (1 + wave * 0.5)),
        a.z + dz * t + (dx / long) * sway,
        light,
      );
      heading.setXYZ(i, dx / long, dy / long, dz / long);
    }
    spot.needsUpdate = heading.needsUpdate = true;
  }
}
