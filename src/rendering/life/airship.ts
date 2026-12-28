import {
  abs,
  attribute,
  cos,
  float,
  Fn,
  fract,
  fwidth,
  If,
  max,
  mix,
  mx_noise_float,
  normalLocal,
  normalize,
  normalView,
  positionGeometry,
  positionPrevious,
  select,
  sin,
  smoothstep,
  step,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import { DoubleSide, Group, MeshStandardNodeMaterial, type Node } from 'three/webgpu';
import { FLOOR, GATE, type Airline, type ShipPose } from '../../world/life/airline.ts';
import { GANGWAY, halfAt, OPENING, SIDE } from '../../world/life/gondola.ts';
import { emptySample, sampleRoute, type Route } from '../../world/life/routes.ts';
import { AIRSHIP_LENGTH, buildAirship, MOVE, PROPELLER, RAIL_IN, SHIP } from './airship-model.ts';
import type { Vehicle } from './index.ts';
import { Moving, ownValues } from './moving.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;

/** Speed of the propellers in radians per second. */
const SPIN = 7;

/**
 * Moves the parts of a ship. Its four numbers are: a seed plus 2 for the second livery, how lively
 * it swims from 0 to 1, the angle of the propellers, and how far the gangway is out.
 */
function shipPosition(clock: F, tick: F): V3 {
  const own = attribute<'vec4'>('own', 'vec4') as unknown as V4;
  const move = (attribute<'vec4'>('tint', 'vec4') as unknown as V4).w;
  const swims = step(0.5, move).mul(step(move, 2.5));
  const turns = step(3.5, abs(move));
  const is = (value: number): F => step(abs(move.sub(value)), 0.5) as unknown as F;
  const side = move.sign().negate();
  const p = positionGeometry;

  const shape = (time: F, back: F, turned: boolean): V3 => {
    // The body swims slowly: the tail moves up and down, the fins follow.
    const beat = time.mul(0.55).add(own.x.mul(3));
    const z = mix(p.z, PROPELLER.z, turns);
    const tail = smoothstep(4, -27, z);
    const swim = sin(beat.sub(tail.mul(1.6)))
      .mul(tail.mul(tail))
      .mul(2.1);
    const share = (attribute<'vec4'>('look', 'vec4') as unknown as V4).z;
    const flap = sin(beat.sub(0.9)).mul(move.sub(1).max(0).mul(swims)).mul(share.clamp()).mul(1.5);
    const lift = swim.add(flap).mul(own.y).mul(max(swims, turns));
    const angle = own.z.sub(back).mul(side).mul(turns).toVar();
    // Both leaves of the gate swing out and become handrails.
    const open = smoothstep(0, 1, own.w).mul(1.5);
    const front = is(MOVE.leafFront);
    const rear = is(MOVE.leafBack);
    const swing = open.mul(front.sub(rear)).mul(SIDE).toVar();
    const hinge = vec3(
      SIDE * (halfAt(GATE) - RAIL_IN),
      0,
      front.sub(rear).mul(OPENING).add(GATE),
    ).mul(front.add(rear));
    const spun = (v: V3): V3 => {
      const c = cos(angle);
      const s = sin(angle);
      const a = vec3(v.x.mul(c).sub(v.y.mul(s)), v.x.mul(s).add(v.y.mul(c)), v.z).toVar();
      const q = cos(swing);
      const r = sin(swing);
      return vec3(a.x.mul(q).sub(a.z.mul(r)), a.y, a.x.mul(r).add(a.z.mul(q))) as unknown as V3;
    };
    if (turned) normalLocal.assign(spun(normalLocal as unknown as V3));
    // The gangway slides out from below the floor.
    const hidden = smoothstep(0, 1, own.w).oneMinus().mul(is(MOVE.plank));
    const shift = vec3(hidden.mul(-SIDE * (GANGWAY - halfAt(GATE) + 0.2)), hidden.mul(-0.05), 0);
    const pivot = vec3(side.mul(PROPELLER.x), PROPELLER.y, PROPELLER.z).mul(turns);
    return spun(p.sub(hinge) as unknown as V3)
      .add(hinge)
      .add(pivot)
      .add(shift)
      .add(vec3(0, lift, 0)) as unknown as V3;
  };
  return (Fn as unknown as (f: (builder: { needsPreviousData(): boolean }) => Node) => () => V3)(
    (builder) => {
      const rows = (name: string, at: V3): V3 => {
        const local = vec4(at, 1).toVar();
        const [a, b, c] = [0, 1, 2].map(
          (i) => attribute<'vec4'>(`${name}${i}`, 'vec4') as unknown as V4,
        );
        return vec3(a!.dot(local), b!.dot(local), c!.dot(local)) as unknown as V3;
      };
      const none = float(0) as unknown as F;
      if (builder.needsPreviousData()) {
        const back = own.y.mul(0.8).add(0.2).mul(SPIN).mul(tick) as unknown as F;
        positionPrevious.assign(
          rows('before', shape(clock.sub(tick) as unknown as F, back, false)),
        );
      }
      const place = shape(clock, none, true).toVar();
      const n = normalLocal;
      const [a, b, c] = [0, 1, 2].map(
        (i) => (attribute<'vec4'>(`now${i}`, 'vec4') as unknown as V4).xyz,
      );
      normalLocal.assign(normalize(vec3(a!.dot(n), b!.dot(n), c!.dot(n))));
      return rows('now', place as unknown as V3);
    },
  )();
}

/** Line of a given width around zero, as sharp as the picture allows. */
const stroke = (distance: F, half: number): F => {
  const soft = max(fwidth(distance), 0.0008);
  return smoothstep(float(half).add(soft), float(half).sub(soft).max(0), abs(distance)) as F;
};

/** Wood whose grain runs along the second coordinate. */
const grain = (at: V2, tint: V3): V3 => {
  const long = mx_noise_float(vec3(at.x.mul(34), at.y.mul(2.2), 3.1));
  const fine = mx_noise_float(vec3(at.x.mul(170), at.y.mul(6), 7.7));
  const near = smoothstep(0.02, 0.004, fwidth(at.x));
  const far = smoothstep(0.12, 0.03, fwidth(at.x));
  const tone = long.mul(0.5).mul(far).add(fine.mul(0.28).mul(near)).add(0.5).clamp();
  return mix(vec3(0.24, 0.115, 0.05), vec3(0.5, 0.285, 0.135), tone).mul(tint) as unknown as V3;
};

export function createAirshipMaterial(clock: F, tick: F, dusk: F): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial({ side: DoubleSide });
  material.positionNode = shipPosition(clock, tick);
  const p = varying(positionGeometry) as unknown as V3;
  const look = varying(attribute<'vec4'>('look', 'vec4')) as unknown as V4;
  const tint = varying(attribute<'vec4'>('tint', 'vec4')).xyz as unknown as V3;
  const uv = look.zw as unknown as V2;
  const is = (part: number): Node<'bool'> =>
    look.x.sub(part).abs().lessThan(0.5) as unknown as Node<'bool'>;
  const second = step(1.5, ownValues.x);
  const seed = ownValues.x.sub(second.mul(2));

  const cloth = mix(vec3(0.83, 0.76, 0.62), vec3(0.76, 0.47, 0.31), second);
  const accent = mix(vec3(0.05, 0.29, 0.29), vec3(0.42, 0.12, 0.07), second);
  const gold = vec3(0.62, 0.4, 0.17);
  // Where the solar cells end on the back, with a hem that waves from rib to rib
  const wave = sin(p.z.mul(0.31).add(0.6)).mul(0.5);
  const hem = p.y
    .sub(abs(p.x).mul(0.1))
    .sub(p.z.negate().max(0).mul(0.05))
    .sub(wave.mul(0.5))
    .sub(0.65);
  const seam = fract(uv.x.add(0.5)).sub(0.5);
  const hoop = fract(uv.y.div(3.1)).sub(0.5);

  /** Colour of the hull. The second value tells how much of it is a solar cell. */
  const skin = Fn(() => {
    const near = smoothstep(0.03, 0.006, fwidth(p.z)).toVar();
    // Bolts of cloth differ a little, and they are darker where they are sewn together.
    const bolt = mx_noise_float(
      vec3(uv.x.add(0.5).floor().mul(1.7), uv.y.div(3.1).floor().mul(2.3), seed.mul(9)),
    );
    const color = cloth.mul(bolt.mul(0.09).add(1)).toVar();
    const thread = sin(uv.y.mul(420))
      .mul(sin(uv.x.mul(1300)))
      .mul(0.05)
      .mul(near);
    color.mulAssign(thread.add(1));
    color.mulAssign(mix(float(1), 0.72, stroke(hoop.mul(3.1) as unknown as F, 0.035)));
    color.mulAssign(mix(float(1), 0.8, smoothstep(0.07, 0, abs(seam))));
    // Two rows of stitches beside every seam
    const stitch = stroke(abs(hoop.mul(3.1)).sub(0.07) as unknown as F, 0.007).mul(
      step(0.4, fract(uv.x.mul(38))),
    );
    color.assign(mix(color, gold.mul(1.2), stitch.mul(near)));
    // A painted band with a brass line that follows the hem of the cells
    const band = smoothstep(-1.5, -1.42, hem).mul(smoothstep(0.02, -0.02, hem));
    color.assign(mix(color, accent, band));
    color.assign(mix(color, gold, stroke(hem.add(1.62) as unknown as F, 0.035)));
    const tendril = hem.add(0.75).sub(sin(p.z.mul(1.24)).mul(0.36));
    color.assign(mix(color, gold, stroke(tendril as unknown as F, 0.03).mul(band)));
    const sun = vec2(p.z.sub(6.5), p.y.add(2.45)).length();
    const ray = step(0, sin(p.y.add(2.45).atan(p.z.sub(6.5)).mul(16)));
    const emblem = max(
      stroke(sun.sub(0.55) as unknown as F, 0.05),
      max(step(sun, 0.36), step(0.66, sun).mul(step(sun, 0.95)).mul(ray)),
    ).mul(step(sun, 1));
    color.assign(mix(color, accent, emblem));

    const cell = vec2(p.x.mul(0.95), p.z.mul(0.95));
    const wide = max(fwidth(cell.x), fwidth(cell.y));
    const around = abs(fract(cell).sub(0.5));
    const gap = smoothstep(float(0.455).sub(wide), 0.475, max(around.x, around.y)).mul(
      smoothstep(0.6, 0.2, wide),
    );
    const bars = stroke(fract(cell.x.mul(6)).sub(0.5).div(6) as unknown as F, 0.004).mul(
      smoothstep(0.03, 0.01, wide),
    );
    const glass = mix(vec3(0.012, 0.05, 0.09), vec3(0.09, 0.12, 0.15), bars);
    const solar = mix(glass, cloth.mul(0.6), gap);
    const cells = smoothstep(0, 0.03, hem).toVar();
    return vec4(mix(color, solar, cells), cells.mul(gap.oneMinus()));
  })().toVar() as unknown as V4;

  /** Boards of the floor with dark joints, along the ship. */
  const boards = Fn(() => {
    const across = uv.x.div(0.17);
    const row = across.floor();
    const along = uv.y.add(row.mul(1.37)).div(3.4);
    const board = mx_noise_float(vec3(row.mul(3.1), along.floor().mul(5.3), 1));
    const near = smoothstep(0.05, 0.015, fwidth(uv.x));
    const color = grain(
      vec2(uv.x.add(row.mul(0.37)), uv.y.add(row)) as unknown as V2,
      tint.mul(board.mul(0.3).add(1.05)) as unknown as V3,
    ).toVar();
    const joint = max(
      stroke(fract(across).sub(0.5).abs().sub(0.5).mul(0.17) as unknown as F, 0.004),
      stroke(fract(along).sub(0.5).abs().sub(0.5).mul(3.4) as unknown as F, 0.004),
    );
    color.mulAssign(mix(float(1), 0.22, joint.mul(near)));
    return color;
  });

  const color = Fn(() => {
    const result = vec3(tint).toVar();
    If(is(SHIP.skin), () => {
      result.assign(skin.xyz);
    })
      .ElseIf(is(SHIP.fin), () => {
        const half = abs(uv.y);
        const vein = stroke(
          fract(uv.x.mul(9).sub(half.mul(3.2)))
            .sub(0.5)
            .div(9) as unknown as F,
          0.006,
        );
        const leaf = mix(accent.mul(1.5), cloth, smoothstep(0.1, 0.5, half.add(uv.x.mul(0.35))));
        result.assign(mix(leaf, gold, max(vein, stroke(half as unknown as F, 0.012))));
      })
      .ElseIf(is(SHIP.wood), () => {
        result.assign(grain(uv, tint));
      })
      .ElseIf(is(SHIP.pole), () => {
        result.assign(grain(uv.yx as unknown as V2, tint));
      })
      .ElseIf(is(SHIP.floor), () => {
        result.assign(boards());
      })
      .ElseIf(is(SHIP.brass), () => {
        result.assign(tint.mul(vec3(0.72, 0.47, 0.2)));
      })
      .ElseIf(is(SHIP.blade), () => {
        const tip = step(1.42, uv.y);
        result.assign(mix(grain(uv, vec3(0.95, 0.8, 0.66) as unknown as V3), gold, tip));
      })
      .ElseIf(is(SHIP.rope), () => {
        const twist = sin(uv.x.mul(150).add(uv.y.mul(70)));
        const near = smoothstep(0.02, 0.004, fwidth(uv.x));
        result.assign(vec3(0.5, 0.4, 0.27).mul(twist.mul(0.3).mul(near).add(0.85)));
      })
      .ElseIf(is(SHIP.cushion), () => {
        const at = p.xz.mul(26);
        const near = smoothstep(0.5, 0.1, fwidth(at.y));
        const cross = sin(at.x.add(at.y))
          .mul(sin(at.x.sub(at.y)))
          .mul(0.5)
          .add(0.5);
        result.assign(mix(accent.mul(1.2), gold, step(0.86, cross).mul(near).mul(0.8)));
      })
      .ElseIf(is(SHIP.garden), () => {
        const petal = mix(
          vec3(0.86, 0.3, 0.27),
          mix(vec3(0.95, 0.66, 0.18), vec3(0.82, 0.72, 0.9), step(0.66, tint.y)),
          step(0.33, tint.y),
        );
        // Dark inside, and every leaf has its own green and a pale rib.
        const green = mix(
          vec3(0.012, 0.04, 0.01),
          mix(vec3(0.3, 0.46, 0.07), vec3(0.17, 0.4, 0.12), fract(tint.y.mul(7))),
          tint.x,
        );
        const rib = smoothstep(0.35, 0, uv.y).mul(0.3).mul(step(0.2, tint.x));
        result.assign(mix(green.mul(rib.add(1)), petal, step(0.5, tint.z)));
      });
    return result;
  })().toVar() as unknown as V3;

  material.colorNode = color as never;
  material.metalnessNode = select(is(SHIP.brass), float(0.92), float(0)) as never;
  material.roughnessNode = Fn(() => {
    const rough = float(0.6).toVar();
    If(is(SHIP.skin), () => {
      rough.assign(mix(float(0.72), 0.17, skin.w));
    })
      .ElseIf(is(SHIP.shell), () => {
        rough.assign(0.26);
      })
      .ElseIf(is(SHIP.brass), () => {
        rough.assign(0.28);
      })
      .ElseIf(is(SHIP.floor).or(is(SHIP.wood)).or(is(SHIP.pole)), () => {
        rough.assign(0.42);
      })
      .ElseIf(is(SHIP.garden).or(is(SHIP.cushion)), () => {
        rough.assign(0.9);
      });
    return rough;
  })() as never;
  material.aoNode = look.y as never;

  // In the evening the belly glows like a paper lantern, and the lamps light the deck.
  const facing = abs(normalView.z);
  const lantern = smoothstep(-27, 12, p.z)
    .mul(mix(float(0.55), 1, smoothstep(0, 0.12, abs(hoop))))
    .mul(mix(float(0.7), 1, smoothstep(0, 0.1, abs(seam))))
    .mul(facing.mul(facing).mul(0.75).add(0.2))
    .mul(smoothstep(1, -5.5, p.y).mul(0.8).add(0.2))
    .mul(skin.w.oneMinus());
  const blink = smoothstep(0.93, 0.97, sin(clock.mul(1.6).add(seed.mul(9))));
  material.emissiveNode = Fn(() => {
    const warm = vec3(1, 0.68, 0.36);
    const glow = vec3(0).toVar();
    If(is(SHIP.skin), () => {
      glow.assign(vec3(1, 0.5, 0.18).mul(lantern).mul(dusk).mul(0.5));
      // Sun that shines through the cloth
      glow.addAssign(skin.xyz.mul(0.035).mul(skin.w.oneMinus()));
    })
      .ElseIf(is(SHIP.fin), () => {
        glow.assign(color.mul(0.05).add(warm.mul(color).mul(dusk).mul(0.12)));
      })
      .ElseIf(is(SHIP.lamp), () => {
        const beacon = step(-3, p.y);
        glow.assign(
          tint.mul(mix(float(0.6), 5, dusk)).mul(mix(float(0.8), blink.add(0.35), beacon)),
        );
      })
      .Else(() => {
        const height = p.y.sub(FLOOR);
        const reach = smoothstep(4.6, 1.2, height).mul(smoothstep(-0.12, 0.02, height));
        // Leaves let the sun through.
        const leaf = select(is(SHIP.garden), float(0.07), float(0));
        glow.assign(color.mul(warm.mul(reach).mul(dusk).mul(0.34).add(leaf)));
      });
    return glow;
  })() as never;
  return material;
}

/** Metres up to which a ship is drawn with all its details. */
const NEAR = 135;
const FREE_SPEED = 4.6;

/** All airships: those of the line and the whales that never land. */
export class AirshipView {
  readonly group = new Group();
  /** Ships of the line come first. */
  readonly vehicles: Vehicle[];
  private readonly near: Moving;
  private readonly far: Moving;
  private readonly line: Airline;
  private readonly loops: readonly Route[];
  private readonly at: number[];
  private readonly turn: number[];
  private readonly isNear: boolean[];
  private readonly sample = emptySample();
  private readonly pose: ShipPose = { x: 0, y: 0, z: 0, yaw: 0 };
  private time = 0;

  constructor(line: Airline, loops: readonly Route[], clock: F, tick: F, dusk: F) {
    this.line = line;
    this.loops = loops;
    const count = line.ships.length + loops.length;
    const material = createAirshipMaterial(clock, tick, dusk);
    this.near = new Moving(buildAirship(true), material, count, 'airships');
    this.far = new Moving(buildAirship(false), material, count, 'far airships');
    this.at = loops.map(({ length }, i) => length * ((i * 0.37 + 0.1) % 1));
    this.turn = Array.from({ length: count }, (_, i) => i * 1.3);
    this.isNear = Array.from({ length: count }, () => false);
    this.vehicles = this.turn.map(() => ({
      kind: 'airship',
      x: 0,
      y: 0,
      z: 0,
      angle: 0,
      length: AIRSHIP_LENGTH,
      width: 16,
      speed: 0,
    }));
    this.group.add(this.near.mesh, this.far.mesh);
    this.update(0, { x: 0, y: 0, z: 0 });
  }

  /** The ships of the line have to be moved before this. */
  update(delta: number, eye: { x: number; y: number; z: number }): void {
    const { line, near, far, pose, sample } = this;
    this.time += delta;
    near.begin();
    far.begin();
    const put = (
      i: number,
      x: number,
      y: number,
      z: number,
      yaw: number,
      pitch: number,
      roll: number,
      kind: number,
      lively: number,
      gate: number,
    ): void => {
      this.turn[i] = this.turn[i]! + delta * SPIN * (0.2 + 0.8 * lively);
      const distance = Math.hypot(x - eye.x, y - eye.y, z - eye.z);
      const close = distance < NEAR + (this.isNear[i] ? 12 : 0);
      if (close !== this.isNear[i]) (close ? near : far).jump(i);
      this.isNear[i] = close;
      const angle = this.turn[i]!;
      near.put(i, x, y, z, yaw, pitch, roll, close ? 1 : 0, kind, lively, angle, gate);
      far.put(i, x, y, z, yaw, pitch, roll, close ? 0 : 1, kind, lively, angle, gate);
    };
    line.ships.forEach((ship, i) => {
      const { x, y, z, yaw } = line.pose(ship, pose);
      const lively = Math.min(1, ship.speed / 11);
      put(i, x, y, z, yaw, 0, 0, ship.seed + (i % 2) * 2, lively, ship.gate);
      Object.assign(this.vehicles[i]!, { x, y, z, angle: yaw, speed: ship.speed });
    });
    this.loops.forEach((loop, k) => {
      const i = line.ships.length + k;
      this.at[k] = (this.at[k]! + delta * FREE_SPEED) % loop.length;
      const at = this.at[k]!;
      const { x, y, z, dx, dz } = sampleRoute(loop, at, sample);
      const yaw = Math.atan2(dx, dz);
      const later = sampleRoute(loop, at + 22, sample);
      const bend = Math.sin(Math.atan2(later.dx, later.dz) - yaw);
      const rise = this.time * 0.21 + k * 2;
      const height = y + Math.sin(rise) * 1.8;
      const kind = ((k * 0.7) % 1) + (k % 2) * 2;
      put(i, x, height, z, yaw, -Math.cos(rise) * 0.018, -bend * 0.22, kind, 1, 0);
      Object.assign(this.vehicles[i]!, { x, y: height, z, angle: yaw, speed: FREE_SPEED });
    });
    near.end();
    far.end();
  }

  dispose(): void {
    this.near.dispose();
    this.far.dispose();
  }
}
