import { clamp, float, mix, select, sin, smoothstep, uniformArray, vec3 } from 'three/tsl';
import { Vector4, type Node } from 'three/webgpu';
import { ISLAND, ROOT, type Ground } from '../../world/roots/layout.ts';
import type { RootLevel } from '../../world/roots/riddle.ts';

type Vec3Node = Node<'vec3'>;
type FloatNode = Node<'float'>;

/** Strands, jetties and islands that one level can have at most. */
export const STRANDS = 20;
export const ISLES = 10;
const LEDGE = 1.35;
/** How far a level sinks below the lake. */
export const DOWN = 4.6;
/** Width of a risen root, compared with one that can be walked. */
const SLENDER = 0.42;
/** Metres between the middle of a twin root and each of its strands. */
const APART = 0.36;

/** One strand of a root or a jetty, with everything that changes about it. */
export interface Strand {
  way: number;
  /** 0 or 1 for the two strands of a twin root. */
  half: number;
  twin: boolean;
  jetty: boolean;
  color: number;
  arrow: boolean;
  length: number;
}

const vectors = (count: number): Vector4[] => Array.from({ length: count }, () => new Vector4());

/** Shape and light of all roots in the lake, shared by every shader that draws something on them. */
export class StrandState {
  strands: Strand[] = [];
  /** Beginning x and z, and direction x and z. */
  readonly line = vectors(STRANDS);
  /** Length, height at the end, 1 for a jetty, and metres to the side. */
  readonly form = vectors(STRANDS);
  /** Risen, lit, how much has drunk, and 1 if it drinks from the end. */
  readonly drink = vectors(STRANDS);
  /** Colour, how open it is (1 is open, 0 is neutral, -1 is closed), arrows, and a random number. */
  readonly sign = vectors(STRANDS);
  /** Width as a factor, help, how deep it lies below the lake, and 1 if it opens from the end. */
  readonly more = vectors(STRANDS);
  /** Islands: x, z, how open the flower is, and its light. */
  readonly isle = vectors(ISLES);
  /** Islands: help, how deep, 1 with the light on it, and a random number. */
  readonly mark = vectors(ISLES);
  private readonly lineNode = uniformArray<'vec4'>(this.line, 'vec4');
  private readonly formNode = uniformArray<'vec4'>(this.form, 'vec4');
  private readonly drinkNode = uniformArray<'vec4'>(this.drink, 'vec4');
  private readonly signNode = uniformArray<'vec4'>(this.sign, 'vec4');
  private readonly moreNode = uniformArray<'vec4'>(this.more, 'vec4');
  private readonly isleNode = uniformArray<'vec4'>(this.isle, 'vec4');
  private readonly markNode = uniformArray<'vec4'>(this.mark, 'vec4');

  /** Lays out the roots of a level. */
  lay(level: RootLevel, ground: Ground): void {
    this.strands = [];
    ground.ways.forEach(({ kind, index, ax, az, bx, bz, length, end }, way) => {
      const jetty = kind === 'jetty';
      const root = jetty ? undefined : level.roots[index]!;
      const count = root?.strands ?? 1;
      for (let half = 0; half < count; half++) {
        const k = this.strands.length;
        const twin = count === 2;
        this.strands.push({
          way,
          half,
          twin,
          jetty,
          color: root?.color ?? 0,
          arrow: root?.oneWay ?? false,
          length,
        });
        this.line[k]!.set(ax, az, (bx - ax) / length, (bz - az) / length);
        this.form[k]!.set(length, end, jetty ? 1 : 0, twin ? (half ? APART : -APART) : 0);
        this.drink[k]!.set(0, 0, 0, 0);
        this.sign[k]!.set(root?.color ?? 0, 0, root?.oneWay ? 1 : 0, (k * 0.618) % 1);
        this.more[k]!.set(twin ? 0.56 : 1, 0, 0, 0);
      }
    });
    // What is left over lies far below the lake.
    for (let k = this.strands.length; k < STRANDS; k++) {
      this.line[k]!.set(0, 0, 1, 0);
      this.form[k]!.set(9, 0, 0, 0);
      this.drink[k]!.set(0, 0, 0, 0);
      this.more[k]!.set(0, 0, 9, 0);
    }
    this.isle.forEach((isle, i) => {
      const spot = ground.islands[i];
      isle.set(spot?.x ?? 0, spot?.z ?? 0, 0, 0);
      this.mark[i]!.set(0, spot ? 0 : 9, 0, (i * 0.618) % 1);
    });
  }

  private at(node: unknown, index: Node<'int'>): Node<'vec4'> {
    return (node as { element(i: Node<'int'>): Node<'vec4'> }).element(index);
  }
  lineOf = (k: Node<'int'>): Node<'vec4'> => this.at(this.lineNode, k);
  formOf = (k: Node<'int'>): Node<'vec4'> => this.at(this.formNode, k);
  drinkOf = (k: Node<'int'>): Node<'vec4'> => this.at(this.drinkNode, k);
  signOf = (k: Node<'int'>): Node<'vec4'> => this.at(this.signNode, k);
  moreOf = (k: Node<'int'>): Node<'vec4'> => this.at(this.moreNode, k);
  isleOf = (k: Node<'int'>): Node<'vec4'> => this.at(this.isleNode, k);
  markOf = (k: Node<'int'>): Node<'vec4'> => this.at(this.markNode, k);

  /** Height of a strand at some metres from its beginning. */
  private height(k: Node<'int'>, s: FloatNode): FloatNode {
    const form = this.formOf(k);
    const { x: length, y: end, z: jetty } = form;
    const rise = this.drinkOf(k).x;
    const u = clamp(
      s.sub(LEDGE).div(length.sub(mix(float(LEDGE * 2), LEDGE * 1.4, jetty))),
      0,
      1,
    ).toVar();
    const bow = sin(u.mul(Math.PI)).max(1e-4).toVar();
    const arch = mix(float(ROOT.arch), ROOT.arch * 0.7, jetty);
    const flat = arch.mul(bow.pow(1.2));
    const high = arch.add(ROOT.rise).mul(bow.pow(0.72));
    // The ends dive below the moss of their islands.
    const tip = select(
      jetty.greaterThan(0.5),
      s.min(length.sub(s).add(0.55)),
      s.min(length.sub(s)),
    );
    return mix(float(ISLAND.y), end, u)
      .add(mix(flat, high, rise))
      .sub(smoothstep(1.7, 1.0, tip).mul(0.26))
      .sub(this.moreOf(k).z.mul(DOWN));
  }

  /**
   * A place on a strand, and its directions. `t` runs from 0 to 1 along it, `x` to its side and `y`
   * up, both in metres.
   */
  frame(k: Node<'int'>, t: FloatNode, x: FloatNode, y: FloatNode) {
    const line = this.lineOf(k).toVar();
    const form = this.formOf(k).toVar();
    const s = t.mul(form.x).toVar();
    const here = this.height(k, s).toVar();
    const slope = this.height(k, s.add(0.12)).sub(here).div(0.12).toVar();
    const l = slope.mul(slope).add(1).inverseSqrt().toVar();
    const ahead = vec3(line.z, slope, line.w).mul(l).toVar();
    const up = vec3(line.z.mul(slope).negate(), 1, line.w.mul(slope).negate()).mul(l).toVar();
    const side = vec3(line.w.negate(), 0, line.z).toVar();
    // A risen root is a slender bough, so that nobody stands in front of a wall of wood.
    const rise = this.drinkOf(k).x;
    const across = x
      .mul(this.moreOf(k).x)
      .mul(mix(float(1), SLENDER, rise))
      .add(form.w)
      .toVar();
    // The rootlets below keep their length.
    const deep = y
      .max(-0.26)
      .mul(mix(float(1), SLENDER * 1.25, rise))
      .add(y.add(0.26).min(0));
    const place = vec3(line.x.add(line.z.mul(s)), here, line.y.add(line.w.mul(s)))
      .add(side.mul(across))
      .add(up.mul(deep)) as Vec3Node;
    return { place, ahead, up, side };
  }
}

/** Height of the middle of a strand, for lamps and sparks. The shader calculates the same. */
export function crest(state: StrandState, k: number, share: number): [number, number, number] {
  const [line, form] = [state.line[k]!, state.form[k]!];
  const s = share * form.x;
  const jetty = form.z;
  const u = Math.min(1, Math.max(0, (s - LEDGE) / (form.x - LEDGE * (jetty > 0.5 ? 1.4 : 2))));
  const bow = Math.max(1e-4, Math.sin(u * Math.PI));
  const arch = ROOT.arch * (jetty > 0.5 ? 0.7 : 1);
  const rise = state.drink[k]!.x;
  const high = arch * bow ** 1.2 * (1 - rise) + (arch + ROOT.rise) * bow ** 0.72 * rise;
  return [
    line.x + line.z * s - line.w * form.w,
    ISLAND.y + (form.y - ISLAND.y) * u + high - state.more[k]!.z * DOWN,
    line.y + line.w * s + line.z * form.w,
  ];
}
