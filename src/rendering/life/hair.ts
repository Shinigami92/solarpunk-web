import type { HairStyle } from '../../world/life/people.ts';
import { clamp, hash, lerp, noise2, smoothstep } from '../../world/random.ts';
import { B, rigid, TAU, torso, type Body } from './body.ts';
import { skull } from './head.ts';
import type { Pieces, Skin } from './pieces.ts';
import { REGION } from './region.ts';
import type { P3 } from './weave.ts';

const FRONT = Math.PI / 2;
const bell = (value: number, width: number): number => Math.exp(-((value / width) ** 2));
/** Distance of an angle to the front, from 0 to half a turn. */
const fromFront = (a: number): number =>
  Math.abs(Math.atan2(Math.sin(a - FRONT), Math.cos(a - FRONT)));

/** Lowest hair around the head: forehead, temples, in front of the ears, behind them and nape. */
function hairline(a: number, forehead: number, temple: number, side: number, nape: number): number {
  const d = fromFront(a);
  if (d < 0.7) return lerp(forehead, temple, smoothstep(0.18, 0.7, d));
  if (d < 1.46) return lerp(temple, side, smoothstep(1.08, 1.42, d));
  // Hair leaves out the ear.
  const ear = 0.02 * bell(d - 1.62, 0.2) * smoothstep(1.55, 1.6, side);
  return lerp(side, nape, smoothstep(1.62, 2.35, d)) + ear;
}

/** Hair hangs down over neck and shoulders and follows both. */
const hangs = ([, y]: P3, loose = 0): Skin => {
  const low = smoothstep(1.55, 1.42, y);
  return [B.head, B.chest, B.chest, low * 0.85, 0, loose * smoothstep(1.5, 1.2, y)];
};

/** Surface around the head at a height, `grow` above the skin. Below the jaw it is the neck. */
function around(body: Body, y: number, a: number, grow: number): P3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const { rx, rf, rb, cz } = skull(Math.max(y, 1.53));
  const low = smoothstep(1.6, 1.53, y);
  const width = Math.max(rx, 0.0705 * low);
  const depth = s > 0 ? Math.max(rf, 0.06 * low) : Math.max(rb, 0.079 * low);
  // The crown is round: up there hair grows upwards.
  const up = clamp((y - 1.655) / 0.102, 0, 1);
  const out = Math.sqrt(1 - up * up);
  const p: P3 = [
    c * (width + grow * out),
    y + Math.max(0, grow) * up,
    cz + s * (depth + grow * out),
  ];
  if (y < 1.5) {
    // Long hair lies on the shoulders, the back and the chest.
    // Jackets and sweaters are up to 25 mm thick.
    const rest = torso(body, y, a, (s < 0 ? 0.031 : 0.024) + grow);
    const k = smoothstep(1.5, 1.44, y);
    const back = s < 0 ? Math.min(p[2], rest[2]) : Math.max(p[2], rest[2]);
    p[2] = lerp(p[2], back, k);
  }
  return p;
}

interface Layer {
  /** Lowest hair for an angle. */
  line: (a: number) => number;
  /** Thickness for a share of the way to the end and an angle. */
  thick: (t: number, a: number) => number;
  /** Number of strands around the head, how deep they are and how uneven they end. */
  strands: number;
  depth: number;
  jag: number;
  /** Bends the strands sideways on their way down, in radians. */
  sweep?: (t: number, a: number) => number;
  /** Angles that the layer covers, all around by default. */
  arc?: readonly [number, number];
  /** Starts below the crown. */
  from?: number;
  rows?: number;
  columns?: number;
  seed?: number;
  shade?: number;
  region?: number;
  loose?: number;
  /** Hair that ends on the skin fades into it. `full` metres from there it has all of its volume. */
  curl?: boolean;
  soft?: boolean | ((a: number) => boolean);
  full?: number;
}

/** Shortest way along the skin from an angle and a height to the hairline. */
function distanceTo(line: (a: number) => number): (a: number, y: number) => number {
  const count = 96;
  const wide = (TAU / count) * 0.075;
  const rim = Array.from({ length: count }, (_, i) => line((i / count) * TAU));
  return (a, y) => {
    const at = (a / TAU) * count;
    const first = Math.floor(at);
    let nearest = 1;
    for (let k = -9; k <= 9; k++) {
      const i = first + k;
      const y0 = rim[((i % count) + count) % count]!;
      const dy = rim[(((i + 1) % count) + count) % count]! - y0;
      const px = (at - i) * wide;
      const f = clamp((px * wide + (y - y0) * dy) / (wide * wide + dy * dy), 0, 1);
      nearest = Math.min(nearest, Math.hypot(px - f * wide, y - y0 - f * dy));
    }
    return nearest;
  };
}

/** One layer of hair around the head, made of many pointed strands. */
function layer(w: Pieces, body: Body, lod: number, own: Layer): void {
  const { line, thick, strands, depth, jag, sweep, arc, from = 0, seed = 1, shade = 1 } = own;
  const { region = REGION.hair, loose = 0, soft = false } = own;
  const rows = [own.rows ?? 24, 16, 4, 4][lod]!;
  const columns = [own.columns ?? 64, 24, 8, 4][lod]!;
  // More columns at the front, where the hairline has corners.
  const angle = (s: number): number =>
    arc ? lerp(arc[0], arc[1], s) : FRONT + Math.PI + s * TAU + 0.38 * Math.sin(s * TAU);
  const awayFrom = distanceTo(line);
  const comb = (a: number, t: number): number => {
    const wobble = noise2(Math.cos(a) * 2.2 + seed, Math.sin(a) * 2.2 + t * 1.6, seed) * 0.9;
    return a * strands * 0.5 + wobble * 2.2;
  };
  const fades = (a: number): boolean => (typeof soft === 'function' ? soft(a) : soft);
  const place = (t: number, s: number): { p: P3; away: number } => {
    const a = angle(s);
    const gentle = fades(a);
    const strand = Math.abs(Math.sin(comb(a, t)));
    const own2 = (hash(Math.floor(comb(a, 0.4) / Math.PI), seed) % 97) / 97;
    const end = line(a) + jag * (1 - strand * 0.75) * (0.5 + own2 * 0.7);
    const top = 1.757;
    const start = lerp(top, end, from);
    // On the crown the way runs along the round of the head. More rows lie near the ends.
    const low = Math.max(end, 1.69);
    const k = 1 - (1 - t) ** 1.3;
    const dome = 0.1 / (0.1 + low - end);
    let y =
      k < dome
        ? top -
          ((top - low) * (1 - Math.cos(((k / dome) * Math.PI) / 2.05))) /
            (1 - Math.cos(Math.PI / 2.05))
        : lerp(low, end, (k - dome) / (1 - dome));
    if (from > 0) y = lerp(start, end, t);
    const ridge = (strand - 0.62) * depth * smoothstep(0.05, 0.4, k);
    const away = y > end ? awayFrom(a, y - end + line(a)) : 0;
    const tuck = Math.sqrt(smoothstep(0, own.full ?? (gentle ? 0.024 : 0.03), away));
    const rim = arc ? smoothstep(0, 0.09, Math.min(s, 1 - s)) : 1;
    const g =
      rim *
      lerp(gentle ? -0.0016 : 0.0015, thick(k, a) + ridge, tuck) *
      (from > 0 ? smoothstep(0, 0.12, t) : 1);
    const turn = a + (sweep ? sweep(k, a) : 0);
    return { p: around(body, y, turn, g), away };
  };
  w.grid(
    rows,
    columns,
    (t, s) => place(t, s).p,
    (p, t, s) => {
      const a = angle(s);
      const strand = Math.abs(Math.sin(comb(a, t)));
      return {
        skin: p[1] > 1.55 ? rigid(B.head) : hangs(p, loose),
        region,
        // Curls run in all directions, so their strands turn with the noise.
        u: own.curl
          ? noise2(p[0] * 90 + p[1] * 40, p[2] * 90 + p[1] * 75, 5) * 0.024
          : comb(a, t) * 0.021,
        v: own.curl ? noise2(p[2] * 80 - p[1] * 60, p[0] * 80 + p[1] * 50, 6) * 0.04 : t * 0.3,
        edge: fades(a) ? place(t, s).away * 0.85 : 0.05,
        shade: shade * (0.6 + 0.4 * strand) * lerp(0.92, 1, smoothstep(0, 0.4, t)),
      };
    },
    { closed: !arc },
  );
}

/** Thin hair close to the skin. It lies below all other layers, so that no skin looks through. */
function cap(
  w: Pieces,
  body: Body,
  lod: number,
  line: (a: number) => number,
  thick = 0.0035,
): void {
  layer(w, body, lod, {
    line,
    thick: (t) => thick * smoothstep(1, 0.7, t) + 0.0012,
    strands: 30,
    depth: 0.001,
    jag: 0.004,
    soft: true,
    rows: 24,
    columns: 64,
    full: 0.03,
    shade: 0.86,
  });
}

/** A strand, braid or rope through points. */
function rope(
  w: Pieces,
  points: readonly P3[],
  radius: (t: number, a: number) => number,
  skin: (p: P3) => Skin,
  rows: number,
  sides: number,
  shade = 1,
  region: number = REGION.hair,
): void {
  const last = points.length - 1;
  const at = (t: number): P3 => {
    const k = clamp(t, 0, 1) * last;
    const i = Math.min(Math.floor(k), last - 1);
    const f = k - i;
    const [a, b, c, d] = [
      points[Math.max(0, i - 1)]!,
      points[i]!,
      points[i + 1]!,
      points[Math.min(last, i + 2)]!,
    ];
    return [0, 1, 2].map(
      (n) =>
        0.5 *
        (2 * b[n]! +
          (c[n]! - a[n]!) * f +
          (2 * a[n]! - 5 * b[n]! + 4 * c[n]! - d[n]!) * f * f +
          (3 * b[n]! - a[n]! - 3 * c[n]! + d[n]!) * f ** 3),
    ) as P3;
  };
  w.grid(
    rows,
    sides,
    (t, s) => {
      const a = s * TAU;
      const p = at(t);
      const [q, r] = [at(t - 0.03), at(t + 0.03)];
      const d: P3 = [r[0] - q[0], r[1] - q[1], r[2] - q[2]];
      const l = Math.hypot(...d) || 1;
      const [dx, dy, dz] = [d[0] / l, d[1] / l, d[2] / l];
      // Two directions across the rope.
      let ux = dy;
      let uy = -dx;
      let uz = 0;
      if (Math.hypot(ux, uy) < 0.2) [ux, uy, uz] = [0, dz, -dy];
      const m = Math.hypot(ux, uy, uz) || 1;
      [ux, uy, uz] = [ux / m, uy / m, uz / m];
      const vx = dy * uz - dz * uy;
      const vy = dz * ux - dx * uz;
      const vz = dx * uy - dy * ux;
      const rr = radius(t, a);
      const c = Math.cos(a) * rr;
      const e = -Math.sin(a) * rr;
      return [p[0] + ux * c + vx * e, p[1] + uy * c + vy * e, p[2] + uz * c + vz * e];
    },
    (p, t, s) => ({
      skin: skin(p),
      region,
      u: s * 0.09,
      v: t * 0.3,
      edge: 0.05,
      shade: shade * lerp(0.8, 1, smoothstep(0, 0.12, t)),
    }),
    { closed: true },
  );
}

const plait =
  (r: number, turns: number) =>
  (t: number, a: number): number => {
    // Three strands that cross each other look like two rows of bulges.
    const side = Math.cos(a) > 0 ? 0 : 0.5;
    const wave = Math.abs(Math.sin((t * turns + side) * Math.PI));
    return (
      r *
      (0.72 + 0.36 * wave ** 0.7) *
      (1 - 0.45 * t ** 2) *
      (t > 0.985 ? 0.05 : 1) *
      (1 + 0.1 * Math.abs(Math.cos(a)))
    );
  };

const WOMAN = (a: number): number =>
  hairline(a, 1.706, 1.688, 1.6, 1.535) + 0.002 * Math.sin(a * 19) * bell(fromFront(a), 0.6);
const MAN = (a: number): number =>
  hairline(a, 1.709, 1.706, 1.6, 1.53) + 0.0025 * Math.sin(a * 17) * bell(fromFront(a), 0.6);

/** A haircut. Everything is built around the same skull, so all of them fit on all heads. */
export function buildHair(
  w: Pieces,
  style: HairStyle,
  flat: boolean,
  body: Body,
  lod: number,
): void {
  const fine = lod === 0;
  const few = lod > 1;
  switch (style) {
    case 'bald':
      return;
    case 'crop':
      cap(w, body, lod, MAN, 0.0055);
      return;
    case 'fringe':
      // Only a wreath of hair is left.
      cap(w, body, lod, (a) => hairline(a, 1.75, 1.735, 1.604, 1.535), 0.001);
      layer(w, body, lod, {
        line: (a) => hairline(a, 1.66, 1.66, 1.6, 1.535),
        thick: (t) => 0.001 + 0.0085 * smoothstep(0, 0.65, t),
        strands: 26,
        depth: 0.005,
        jag: 0.01,
        arc: [FRONT + 1.05, FRONT + TAU - 1.05],
        from: 0.32,
        seed: 5,
      });
      return;
    case 'short':
    case 'swept':
    case 'tousled': {
      cap(w, body, lod, MAN, 0.005);
      const wild = style === 'tousled';
      const swept = style === 'swept';
      const high = flat ? 0.3 : swept ? 1.2 : wild ? 1.1 : 0.85;
      const top = (a: number): number => smoothstep(1.5, 0.35, fromFront(a));
      layer(w, body, lod, {
        line: (a) => (wild ? hairline(a, 1.694, 1.69, 1.602, 1.532) : MAN(a) + 0.002),
        thick: (t, a) => {
          const crown = smoothstep(1.02, 0.45, t);
          const front = top(a) * (swept ? smoothstep(0.25, 0.8, t) : bell(t - 0.6, 0.28));
          return (0.0042 + 0.009 * crown + (swept ? 0.0215 : 0.0105) * front) * high;
        },
        strands: wild ? 24 : 34,
        depth: (wild ? 0.0125 : 0.0062) * Math.max(0.45, high),
        jag: wild ? 0.02 : 0.004,
        sweep: (t, a) => (swept ? 0.5 : wild ? 0.2 : 0.3) * t * top(a),
        seed: wild ? 9 : 3,
        columns: 72,
        rows: 32,
        soft: !wild,
        full: swept ? 0.014 : 0.032,
      });
      if (fine && !flat) {
        // Loose strands on top break the smooth outline.
        layer(w, body, lod, {
          line: (a) =>
            lerp(
              swept ? 1.73 : wild ? 1.7 : 1.7245,
              wild ? 1.67 : 1.655,
              smoothstep(0.3, 1.6, fromFront(a)),
            ),
          thick: (t, a) =>
            (0.0105 +
              (swept ? 0.0185 : 0.0085) *
                top(a) *
                (swept ? smoothstep(0.1, 0.9, t) : bell(t - 0.55, 0.3))) *
            high,
          strands: wild ? 19 : 25,
          depth: (wild ? 0.013 : 0.0085) * high,
          jag: wild ? 0.03 : 0.022,
          sweep: (t, a) => (swept ? 0.75 : 0.42) * t * top(a),
          seed: 21,
          rows: 24,
          columns: 64,
        });
      }
      return;
    }
    case 'bob':
    case 'long':
    case 'wavy': {
      cap(w, body, lod, WOMAN, 0.006);
      const end = style === 'bob' ? 1.525 : style === 'long' ? 1.27 : 1.3;
      const wavy = style === 'wavy';
      const volume = flat ? 0.45 : 1;
      const wave = (y: number, a: number): number =>
        (wavy ? 0.009 * Math.sin(y * 62 + a * 3) * smoothstep(1.64, 1.52, y) : 0) +
        // The ears are below it.
        0.008 * bell(fromFront(a) - 1.75, 0.35) * bell(y - 1.625, 0.045);
      const length = (a: number): number => {
        const d = fromFront(a);
        // Bobs have a fringe, long hair is parted and falls to both sides.
        if (d < 0.55)
          return style === 'bob' ? lerp(1.678, 1.66, smoothstep(0.05, 0.55, d)) : WOMAN(a) + 0.003;
        const front = lerp(
          style === 'bob' ? 1.66 : 1.69,
          end + (style === 'bob' ? 0 : 0.04),
          smoothstep(0.55, 0.82, d),
        );
        return lerp(front, end - (style === 'bob' ? -0.012 : 0.03), smoothstep(1.4, 2.6, d));
      };
      const at = (t: number, a: number): number => lerp(1.757, length(a), t);
      layer(w, body, lod, {
        line: length,
        thick: (t, a) => (0.0125 + 0.0055 * smoothstep(0.15, 0.6, t)) * volume + wave(at(t, a), a),
        strands: 26,
        depth: 0.0075,
        jag: style === 'bob' ? 0.014 : 0.026,
        seed: 4,
        rows: 40,
        columns: 72,
        loose: 0.5,
        soft: (a) => style !== 'bob' && fromFront(a) < 0.55,
        full: 0.028,
        sweep: (t, a) =>
          fromFront(a) < 0.9
            ? Math.sign(Math.cos(a) + 0.18) *
              -0.34 *
              smoothstep(0, 0.6, t) *
              smoothstep(0.95, 0.35, fromFront(a))
            : 0,
      });
      if (fine) {
        // A second layer that ends higher gives depth.
        layer(w, body, lod, {
          line: (a) => length(a) + (style === 'bob' ? 0.03 : 0.085),
          arc: [FRONT + 0.8, FRONT + TAU - 0.8],
          thick: (t, a) =>
            (0.0175 + 0.007 * smoothstep(0.1, 0.6, t)) * volume + wave(at(t, a) + 0.03, a),
          strands: 19,
          depth: 0.009,
          jag: style === 'bob' ? 0.02 : 0.04,
          seed: 14,
          rows: 32,
          columns: 64,
          loose: 0.5,
        });
      }
      return;
    }
    case 'bun':
    case 'ponytail':
    case 'braid':
    case 'pigtails': {
      cap(w, body, lod, WOMAN, 0.005);
      layer(w, body, lod, {
        line: (a) => WOMAN(a) + 0.006,
        thick: (t) => (flat ? 0.004 : 0.0085) + 0.0035 * smoothstep(0.8, 0.3, t),
        strands: 30,
        depth: 0.0048,
        jag: 0.004,
        seed: 6,
        soft: true,
        columns: 64,
      });
      const inHead = rigid(B.head);
      if (style === 'bun') {
        w.grid(
          [16, 8, 4, 4][lod]!,
          [24, 16, 4, 4][lod]!,
          (t, s) => {
            const a = s * TAU;
            const b = t * Math.PI;
            const twist = 1 + 0.07 * Math.sin(a * 3 + t * 9) + 0.03 * Math.sin(a * 9 + t * 22);
            return [
              Math.cos(a) * Math.sin(b) * 0.043 * twist,
              1.737 + Math.cos(b) * 0.037 - Math.sin(a) * Math.sin(b) * 0.01,
              -0.083 + Math.sin(a) * Math.sin(b) * 0.041 * twist,
            ];
          },
          (_, t, s) => ({
            skin: inHead,
            region: REGION.hair,
            u: s * 0.2 + t * 0.09,
            v: t * 0.12,
            edge: 0.05,
            shade: 0.72 + 0.28 * Math.abs(Math.sin(s * TAU * 1.5 + t * 4.5)),
          }),
          { closed: true },
        );
        return;
      }
      const rows = [40, 16, 4, 4][lod]!;
      const sides = [16, 8, 4, 4][lod]!;
      if (style === 'pigtails') {
        w.both(() => {
          rope(
            w,
            [
              [0.066, 1.6, -0.045],
              [0.093, 1.585, -0.055],
              [0.101, 1.52, -0.045],
              [0.104, 1.45, -0.022],
              [0.105, 1.385, 0.0],
            ],
            plait(0.0185, 7),
            (p) => hangs(p, 0.35),
            rows,
            sides,
          );
          if (!few)
            w.block(
              [0.086, 1.594, -0.053],
              [0.02, 0.013, 0.02],
              () => ({ skin: inHead, region: REGION.trim }),
              8,
              8,
              0.8,
            );
        });
        return;
      }
      const tail: P3[] =
        style === 'ponytail'
          ? [
              [0, 1.672, -0.1],
              [0, 1.685, -0.134],
              [0.004, 1.635, -0.164],
              [0.008, 1.54, -0.163],
              [0.012, 1.43, -0.153],
              [0.012, 1.35, -0.15],
            ]
          : [
              [0, 1.585, -0.088],
              [0.006, 1.545, -0.112],
              [0.03, 1.48, -0.122],
              [0.045, 1.38, -0.138],
              [0.05, 1.28, -0.132],
              [0.05, 1.2, -0.122],
            ];
      rope(
        w,
        tail,
        style === 'braid'
          ? plait(0.0245, 9)
          : (t, a) =>
              0.0315 *
              Math.sin(Math.min(1, t * 2.6 + 0.35) * 1.57) *
              (1 - 0.86 * t ** 2.4) *
              (1 + 0.16 * Math.sin(a * 5 + t * 6) + 0.05 * Math.sin(a * 11)),
        (p) => hangs(p, 0.6),
        rows,
        sides,
      );
      if (!few) {
        const [x, y, z] = tail[1]!;
        w.block(
          [x, y + (style === 'braid' ? 0.01 : -0.003), z + 0.013],
          [0.0215, 0.012, 0.021],
          () => ({ skin: inHead, region: REGION.trim }),
          8,
          8,
          0.85,
        );
      }
      return;
    }
    case 'afro':
    case 'curls': {
      const big = style === 'afro';
      cap(w, body, lod, WOMAN, 0.012);
      if (flat) return;
      const size = big ? 0.062 : 0.027;
      layer(w, body, lod, {
        line: (a) => WOMAN(a) + (big ? 0.002 : fromFront(a) > 1.7 ? -0.03 : 0.0),
        thick: (t, a) => {
          const y = lerp(1.76, 1.58, t);
          const lump =
            noise2(Math.cos(a) * 5.5 + y * 9, Math.sin(a) * 5.5 + y * 26, 31) * 0.5 +
            noise2(Math.cos(a) * 12, Math.sin(a) * 12 + y * 60, 32) * 0.35;
          const front = smoothstep(0, 1.1, fromFront(a));
          return (
            size * lerp(0.62, 1, front) * lerp(1, 0.86, t) +
            lump * smoothstep(0, 0.2, t) * (big ? 0.015 : 0.0185)
          );
        },
        strands: 34,
        depth: big ? 0.004 : 0.01,
        jag: big ? 0.004 : 0.022,
        seed: 17,
        rows: big ? 40 : 32,
        columns: big ? 80 : 64,
        curl: true,
        soft: big,
        full: big ? 0.045 : 0.035,
      });
      return;
    }
    case 'locks': {
      cap(w, body, lod, WOMAN, 0.008);
      const count = [46, 18, 6, 4][lod]!;
      const radius = [0.0078, 0.0115, 0.021, 0.026][lod]!;
      for (let i = 0; i < count; i++) {
        const u = (i + 0.5) / count;
        const ring = i % 3;
        const a = FRONT + 0.92 + u * (TAU - 1.84);
        const h = [0.18, 0.46, 0.78][ring]!;
        const wild = (n: number): number => (hash(i, n, 77) % 1000) / 1000 - 0.5;
        const start = lerp(1.742, hairline(a, 1.7, 1.69, 1.63, 1.6) + 0.012, h);
        const end = 1.36 + wild(1) * 0.07;
        const points: P3[] = [];
        for (let k = 0; k <= 5; k++) {
          const t = k / 5;
          const y = lerp(start, end, t);
          const g =
            0.004 + [0.017, 0.0105, 0.004][ring]! * smoothstep(0, 0.25, t) + 0.004 * wild(k + 3);
          const p = around(body, y, a + wild(k + 9) * 0.07 * t, g);
          points.push([p[0], p[1] + (k === 0 ? 0.002 : 0), p[2]]);
        }
        rope(
          w,
          points,
          (t, b) =>
            radius * (1 + 0.12 * Math.sin(t * 40 + b + i)) * (t > 0.98 ? 0.25 : 1) * (1 - 0.18 * t),
          (p) => hangs(p, 0.35),
          few ? 4 : 8,
          few ? 4 : 8,
          0.78 + 0.22 * Math.abs(wild(2)) * 2,
        );
      }
      return;
    }
    case 'headscarf': {
      cap(w, body, lod, (a) => WOMAN(a) - 0.002, 0.006);
      layer(w, body, lod, {
        line: (a) => hairline(a, 1.707, 1.69, 1.585, 1.53),
        thick: (t, a) => 0.0155 + 0.004 * Math.sin(a * 5 + t * 8) * smoothstep(0.1, 0.5, t),
        strands: 9,
        depth: 0.006,
        jag: 0,
        seed: 8,
        region: REGION.second,
      });
      rope(
        w,
        [
          [0.0, 1.6, -0.102],
          [0.012, 1.575, -0.128],
          [0.02, 1.5, -0.135],
          [0.03, 1.42, -0.138],
        ],
        (t, a) =>
          0.03 * (0.55 + 0.6 * t) * (Math.abs(Math.cos(a)) * 0.75 + 0.25) * (t > 0.98 ? 0.4 : 1),
        (p) => hangs(p, 0.9),
        [16, 8, 4, 4][lod]!,
        [16, 8, 4, 4][lod]!,
        1,
        REGION.second,
      );
      if (!few)
        w.block(
          [0, 1.602, -0.108],
          [0.022, 0.017, 0.016],
          () => ({ skin: rigid(B.head), region: REGION.second, edge: 0.1 }),
          8,
          8,
          0.9,
        );
    }
  }
}
