import {
  Fn,
  cameraPosition,
  cameraProjectionMatrix,
  cameraViewMatrix,
  cos,
  exp,
  float,
  positionGeometry,
  sin,
  smoothstep,
  uniform,
  uv,
  varying,
  vec3,
  vec4,
} from 'three/tsl';
import {
  CustomBlending,
  DoubleSide,
  Mesh,
  NodeMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  Vector3,
  type Node,
} from 'three/webgpu';
import { noise4Sharp } from '../noise-map.ts';

const RADIAN = Math.PI / 180;
/** Angles around the point opposite to the sun that the drawn band covers. */
const INNER = 26;
const OUTER = 58;
/** Metres to the band. Towers and hills stand in front of it. */
const FAR = 2800;
/** A real bow of the afternoon hides behind the first houses, so this one stands a little higher. */
export const BOW_LIFT = 6.5 * RADIAN;
/** Angle of the red border of the first bow. */
export const BOW_ANGLE = 42.2 * RADIAN;

/** Direction to the middle of the bow, which lies below the horizon. */
export function bowMiddle(sun: Vector3, to = new Vector3()): Vector3 {
  const flat = Math.hypot(sun.x, sun.z);
  const down = -Math.atan2(sun.y, flat) + BOW_LIFT;
  return to.set((-sun.x / flat) * Math.cos(down), Math.sin(down), (-sun.z / flat) * Math.cos(down));
}

interface Place {
  x: number;
  y: number;
  z: number;
}

/** Metres to the places that a postcard looks for. */
const CARD = 900;

/** Places along the top of the first bow, as seen from the eye. */
export function bowPlaces(sun: Vector3, eye: Place): Place[] {
  const middle = bowMiddle(sun);
  const flat = Math.hypot(middle.x, middle.z);
  const [c, s] = [Math.cos(BOW_ANGLE), Math.sin(BOW_ANGLE)];
  return [0, -0.35, 0.35, -0.7, 0.7].map((turn) => {
    const [high, wide] = [Math.cos(turn) * s, Math.sin(turn) * s];
    const level = c * flat - high * middle.y;
    return {
      x: eye.x + ((middle.x * level - middle.z * wide) / flat) * CARD,
      y: eye.y + (c * middle.y + high * flat) * CARD,
      z: eye.z + ((middle.z * level + middle.x * wide) / flat) * CARD,
    };
  });
}

/** A soft hill around a place on the way through the band. */
const hill = (angle: Node<'float'>, middle: number, width: number): Node<'float'> => {
  const t = angle.sub(middle).div(width);
  return exp(t.mul(t).negate());
};

/** Double rainbow opposite to the sun. The mesh is only drawn while there is one. */
export class Rainbow {
  readonly mesh: Mesh;
  readonly strength = uniform(0);
  private readonly middle = uniform(new Vector3(0, -1, 0));
  private readonly side = uniform(new Vector3(1, 0, 0));
  private readonly up = uniform(new Vector3(0, 1, 0));

  constructor() {
    const material = new NodeMaterial();
    material.transparent = true;
    material.depthWrite = false;
    material.fog = false;
    material.side = DoubleSide;
    material.blending = CustomBlending;
    material.blendSrc = OneFactor;
    material.blendDst = OneMinusSrcAlphaFactor;
    // The plane bends into a band around the axis.
    const around = positionGeometry.x.mul(Math.PI * 2);
    const away = float((INNER + OUTER) / 2)
      .add(positionGeometry.y.mul(OUTER - INNER))
      .mul(RADIAN);
    const direction = this.middle.mul(cos(away)).add(
      this.side
        .mul(cos(around))
        .add(this.up.mul(sin(around)))
        .mul(sin(away)),
    );
    const place = cameraPosition.add(direction.mul(FAR));
    material.vertexNode = cameraProjectionMatrix.mul(
      cameraViewMatrix.mul(vec4(place, 1)) as never,
    ) as never;
    const ray = varying(direction as Node<'vec3'>);
    material.fragmentNode = Fn(() => {
      const angle = uv()
        .y.mul(OUTER - INNER)
        .add(INNER)
        .toVar();
      const high = ray.y.toVar();
      // The sun is no point, so all colours run into each other. Red is purest, blue is weak.
      const first = vec3(
        hill(angle, 42.1, 0.62).add(hill(angle, 40.1, 0.5).mul(0.13)),
        hill(angle, 41.38, 0.58).mul(0.86),
        hill(angle, 40.62, 0.62).mul(0.92),
      );
      const second = vec3(
        hill(angle, 50.5, 0.95),
        hill(angle, 51.75, 0.9).mul(0.86),
        hill(angle, 53.0, 0.95).mul(0.86),
      ).mul(0.34);
      // Small drops add a second, very faint row of green and violet inside.
      const rows = vec3(
        hill(angle, 39.2, 0.35).mul(0.6),
        hill(angle, 39.5, 0.3),
        hill(angle, 38.9, 0.35),
      ).mul(0.1);
      // Inside of the first bow the sky is brighter, and between both bows it is darker.
      const inside = smoothstep(27, 41, angle)
        .mul(smoothstep(42, 40, angle))
        .mul(0.11);
      const between = smoothstep(42.3, 43.4, angle)
        .mul(smoothstep(51, 49, angle))
        .mul(0.17);
      // Showers are never even: parts of the bow are faint.
      const patches = noise4Sharp(ray.xz.mul(4.2)).x.mul(0.55).add(0.86).clamp(0.4, 1.1);
      const ground = smoothstep(-0.02, 0.03, high);
      const shown = this.strength.mul(ground).mul(patches).toVar();
      const light = first.add(second).add(rows).add(inside).mul(shown);
      return vec4(light, between.mul(shown).add(first.y.add(second.y).mul(shown).mul(0.22)));
    })();
    this.mesh = new Mesh(new PlaneGeometry(1, 1, 180, 1), material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    this.mesh.visible = false;
  }

  /** `sun` points to the sun. */
  update(strength: number, sun: Vector3): void {
    this.mesh.visible = strength > 0.004;
    if (!this.mesh.visible) return;
    this.strength.value = strength;
    const middle = bowMiddle(sun, this.middle.value);
    this.side.value.set(-middle.z, 0, middle.x).normalize();
    this.up.value.crossVectors(this.side.value, middle).normalize();
  }
}
