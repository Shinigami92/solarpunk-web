import type { Wear } from '../../world/life/people.ts';
import { CANE, CHAIR_AXLE, CHAIR_SEAT, CHAIR_WHEEL, GRIP, JOINT } from '../../world/life/poses.ts';
import { clamp, lerp, smoothstep } from '../../world/random.ts';
import { B, rigid, skirtSkin, TAU, torso, trunkSkin, type Body } from './body.ts';
import { onFace, type Face } from './head.ts';
import type { Pieces, Skin, Vertex } from './pieces.ts';
import { REGION } from './region.ts';
import { spline, type P3 } from './weave.ts';

const FRONT = Math.PI / 2;
const bell = (value: number, width: number): number => Math.exp(-((value / width) ** 2));

/** Round bar between two points, or along more of them. */
function bar(
  w: Pieces,
  points: readonly P3[],
  radius: number,
  skin: Skin,
  region: number,
  rows = 8,
  sides = 8,
): void {
  const last = points.length - 1;
  const at = (t: number): P3 => {
    const k = clamp(t, 0, 1) * last;
    const i = Math.min(Math.floor(k), last - 1);
    return [0, 1, 2].map((n) => lerp(points[i]![n]!, points[i + 1]![n]!, k - i)) as P3;
  };
  w.tube(
    rows,
    sides,
    (t) => {
      const a = at(t - 0.02);
      const b = at(t + 0.02);
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const l = Math.hypot(...d) || 1;
      const [x, y, z] = d.map((v) => v / l) as P3;
      let u: P3 = Math.abs(y) > 0.9 ? [1, 0, 0] : [z, 0, -x];
      const m = Math.hypot(...u) || 1;
      u = [u[0] / m, u[1] / m, u[2] / m];
      const v: P3 = [y * u[2] - z * u[1], z * u[0] - x * u[2], x * u[1] - y * u[0]];
      const r = t < 0.001 || t > 0.999 ? radius * 0.3 : radius;
      return { c: at(t), u: [u[0] * r, u[1] * r, u[2] * r], w: [-v[0] * r, -v[1] * r, -v[2] * r] };
    },
    () => ({ skin, region }),
  );
}

/** Ring around the x axis, such as a tyre. */
function ring(
  w: Pieces,
  c: P3,
  radius: number,
  thick: number,
  wide: number,
  skin: Skin,
  region: number,
  rows: number,
  sides = 8,
): void {
  w.grid(
    rows,
    sides,
    (t, s) => {
      const a = t * TAU;
      const b = s * TAU;
      const r = radius + Math.cos(b) * thick;
      return [c[0] + Math.sin(b) * wide, c[1] + Math.cos(a) * r, c[2] + Math.sin(a) * r];
    },
    () => ({ skin, region }),
    { closed: true, flip: true },
  );
}

const plain =
  (skin: Skin, region: number, extra: Partial<Vertex> = {}) =>
  (_: P3, t: number, s: number): Vertex => ({ skin, region, u: s * 0.3, v: t * 0.3, ...extra });

/** Things that people carry or wear on top. `ease` is the air below the clothes at the chest. */
export function buildThing(
  w: Pieces,
  name: Wear,
  body: Body,
  face: Face,
  ease: number,
  lod: number,
): void {
  const inHead = rigid(B.head);
  const onBack = rigid(B.chest);
  const few = lod > 1;
  switch (name) {
    case 'straw': {
      // Wide brim, slightly waved.
      w.grid(
        [32, 16, 8, 4][lod]!,
        [48, 32, 12, 8][lod]!,
        (t, s) => {
          const [r, y] = spline(
            [
              [0.0005, 1.806],
              [0.045, 1.804],
              [0.077, 1.793],
              [0.0895, 1.765],
              [0.0935, 1.735],
              [0.096, 1.708],
              [0.106, 1.699],
              [0.145, 1.694],
              [0.19, 1.686],
              [0.232, 1.672],
              [0.234, 1.668],
              [0.19, 1.681],
              [0.1, 1.694],
            ],
            t,
          ) as [number, number];
          const a = s * TAU;
          return [
            Math.cos(a) * r,
            y +
              0.009 * Math.sin(a * 2 + 1) * smoothstep(0.1, 0.23, r) +
              // The brim is turned up in front, so that the player can see the eyes.
              Math.sin(a) * 0.026 * smoothstep(0.09, 0.23, r) -
              0.008 * bell(r, 0.04) * bell(Math.cos(a), 0.4),
            Math.sin(a) * r * 1.05 - 0.008,
          ];
        },
        (p, t, s) => ({
          skin: inHead,
          region: REGION.straw,
          u: s * 0.9,
          v: Math.hypot(p[0], p[2]) + (t < 0.4 ? p[1] : 0),
          shade: t > 0.8 ? 0.6 : 1,
        }),
        { closed: true },
      );
      if (lod < 3)
        w.grid(
          lod === 2 ? 4 : 8,
          [48, 24, 8][lod]!,
          (t, s) => {
            const a = s * TAU;
            const r = 0.0975 + 0.0022 * Math.sin(t * Math.PI) ** 0.4;
            return [Math.cos(a) * r, 1.739 - t * 0.032, Math.sin(a) * r * 1.05 - 0.008];
          },
          (_, t, s) => ({ skin: inHead, region: REGION.trim, u: s * 0.6, v: t * 0.03, edge: 0.03 }),
          { closed: true },
        );
      return;
    }
    case 'glasses': {
      if (lod > 1) return;
      const z = onFace(face, 0, 1.631, 0)[2] - 0.001;
      w.both(() => {
        w.grid(
          lod === 0 ? 24 : 16,
          8,
          (t, s) => {
            const a = t * TAU;
            const b = s * TAU;
            const c = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.82;
            const d = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.82;
            const r = 1 + 0.062 * Math.cos(b);
            const x = 0.0335 + c * 0.0232 * r;
            return [
              x,
              1.6225 + d * 0.0196 * r,
              z - 0.002 - 0.0085 * (x / 0.056) ** 2.2 + 0.0017 * Math.sin(b),
            ];
          },
          plain(inHead, REGION.rubber),
          { closed: true, flip: true },
        );
        const end: P3 = [0.0565, 1.626, z - 0.0105];
        bar(
          w,
          [end, [0.074, 1.6265, z - 0.03], [0.0795, 1.624, 0.004], [0.0785, 1.606, -0.022]],
          0.0016,
          inHead,
          REGION.rubber,
          8,
        );
      });
      bar(
        w,
        [
          [0.0115, 1.627, z - 0.0015],
          [0, 1.6295, z + 0.0012],
          [-0.0115, 1.627, z - 0.0015],
        ],
        0.0015,
        inHead,
        REGION.rubber,
        8,
      );
      return;
    }
    case 'earrings':
      if (lod > 0) return;
      w.both(() => {
        w.grid(
          16,
          8,
          (t, s) => {
            const a = t * TAU;
            const r = 0.0115 + 0.0013 * Math.cos(s * TAU);
            return [
              0.081 + 0.0013 * Math.sin(s * TAU),
              1.573 + Math.cos(a) * r,
              -0.008 + Math.sin(a) * r,
            ];
          },
          plain(inHead, REGION.metal),
          { closed: true, flip: true },
        );
      });
      return;
    case 'necklace': {
      if (lod > 1) return;
      const point = (a: number): P3 => {
        const front = Math.max(0, Math.sin(a));
        const y = 1.455 - 0.075 * front ** 2.4;
        const p = torso(body, y, a, 0.0045 + (y < 1.41 ? ease * 0.7 : 0));
        return p;
      };
      w.tube(
        lod === 0 ? 48 : 24,
        8,
        (t) => {
          const a = FRONT + Math.PI + t * TAU;
          const bead =
            lod === 0 ? 0.0032 * (0.45 + 0.55 * Math.abs(Math.sin(t * 24 * Math.PI))) : 0.0026;
          return { c: point(a), u: [Math.cos(a) * bead, 0, Math.sin(a) * bead], w: [0, bead, 0] };
        },
        (p) => ({ skin: trunkSkin(p), region: REGION.trim }),
      );
      const p = point(FRONT);
      w.block(
        [p[0], p[1] - 0.012, p[2] + 0.002],
        [0.0105, 0.0125, 0.0035],
        () => ({ skin: trunkSkin(p), region: REGION.metal }),
        8,
        8,
        0.9,
      );
      return;
    }
    case 'scarf': {
      w.tube(
        [48, 24, 8, 4][lod]!,
        [16, 8, 4, 4][lod]!,
        (t) => {
          const a = t * TAU + 1.2;
          const r = 0.021 + 0.004 * Math.sin(a * 5) + 0.0025 * Math.sin(a * 11);
          const base = torso(body, 1.462, a, 0.019);
          const c: P3 = [
            base[0],
            1.474 + 0.01 * Math.sin(a + 2.4) - Math.max(0, Math.sin(a)) * 0.02,
            base[2] + 0.004,
          ];
          return { c, u: [Math.cos(a) * -r, 0, Math.sin(a) * -r], w: [0, r * 1.3, 0] };
        },
        (_, t, s) => ({
          skin: [B.chest, B.head, B.head, 0.2, 0, 0],
          region: REGION.second,
          u: t * 0.6,
          v: s * 0.15,
          edge: 0.1,
          shade: 0.85 + 0.15 * Math.sin(s * TAU * 2 + t * 9),
          fold: 1,
        }),
      );
      if (lod > 2) return;
      w.grid(
        [24, 16, 4][lod]!,
        [8, 8, 4][lod]!,
        (t, s) => {
          const y = 1.46 - t * 0.36;
          const x = 0.045 + (s - 0.5) * -0.085 * (0.7 + t * 0.35);
          const p = torso(body, y, FRONT - clamp(x * 5.5, -0.4, 0.8), ease + 0.017);
          return [x, y, p[2] + 0.004 * Math.sin(s * 9 + t * 5) + 0.01 * bell(t, 0.2)];
        },
        (_, t, s) => ({
          skin: [B.chest, B.chest, B.chest, 0, 0, t * 0.6],
          region: REGION.second,
          u: s * 0.09,
          v: t * 0.36,
          edge: (1 - t) * 0.36,
          fold: 0.7,
        }),
      );
      return;
    }
    case 'cape': {
      w.grid(
        [40, 16, 8, 4][lod]!,
        [64, 24, 8, 8][lod]!,
        (t, s) => {
          const open = lerp(0.36, 0.5, smoothstep(0.12, 0.42, t));
          const a = lerp(open, 1.5 - open, s) * TAU;
          const [y, out] = spline(
            [
              [1.476, 0.019],
              [1.45, 0.023],
              [1.42, 0.032],
              [1.36, 0.054],
              [1.22, 0.086],
              [1.02, 0.112],
              [0.84, 0.128],
              [0.68, 0.145],
            ],
            t,
          ) as [number, number];
          const back = Math.max(0, -Math.sin(a));
          const side = Math.abs(Math.cos(a));
          const fold = 0.016 * t * Math.sin(a * 9 + 1) + 0.0085 * t * Math.sin(a * 17);
          const p = torso(body, y, a, out * lerp(0.55, 1.0, side) + fold);
          return [
            p[0],
            y + (1 - back) * t * 0.1 + 0.01 * side * bell(t - 0.16, 0.14),
            p[2] - back * t * 0.05,
          ];
        },
        ([x, y], t, s) => ({
          skin: [
            B.chest,
            x > 0 ? B.arm : B.arm + 3,
            B.hips,
            smoothstep(0.12, 0.28, Math.abs(x)) * 0.3,
            smoothstep(1.1, 0.7, y) * 0.3,
            smoothstep(1.35, 0.7, y),
          ],
          region: REGION.second,
          u: s * 1.2,
          v: y,
          edge: Math.min((1 - t) * 0.78, Math.min(s, 1 - s) * 1.1) + 0.0004,
          fold: 0.25,
        }),
      );
      if (lod === 0)
        w.block(
          [0, 1.446, torso(body, 1.446, FRONT, 0.026)[2]],
          [0.014, 0.014, 0.005],
          plain(onBack, REGION.metal),
          8,
          8,
          0.9,
        );
      return;
    }
    case 'pack': {
      const z = torso(body, 1.25, -FRONT, ease)[2] - 0.072;
      w.block(
        [0, 1.24, z],
        [0.128, 0.17, 0.074],
        (p, t, s) => ({
          skin: onBack,
          region: REGION.leather,
          u: s * 0.8,
          v: t * 0.4,
          edge: 0.006 + 0.1 * Math.abs(Math.sin(t * 9)),
          shade: 1 - 0.3 * bell(p[1] - 1.09, 0.03),
        }),
        [16, 8, 4, 4][lod],
        [24, 16, 8, 4][lod],
        0.42,
      );
      if (lod < 3)
        w.block(
          [0, 1.255, z - 0.075],
          [0.088, 0.105, 0.009],
          plain(onBack, REGION.solar),
          few ? 4 : 8,
          few ? 4 : 8,
          0.2,
        );
      if (few) return;
      // Lid, side pockets, straps and a rolled blanket.
      w.block(
        [0, 1.385, z - 0.006],
        [0.131, 0.042, 0.084],
        plain(onBack, REGION.leather, { edge: 0.05 }),
        8,
        16,
        0.5,
      );
      w.both(() =>
        w.block(
          [0.133, 1.175, z],
          [0.027, 0.075, 0.052],
          plain(onBack, REGION.leather, { edge: 0.05, shade: 0.92 }),
          8,
          8,
          0.55,
        ),
      );
      w.tube(
        8,
        16,
        (t) => {
          const r = 0.045 * Math.sin(Math.min(1, Math.min(t, 1 - t) * 14 + 0.02) * 1.57);
          return { c: [(t - 0.5) * 0.31, 1.46, z - 0.005], u: [0, 0, r], w: [0, r, 0] };
        },
        (_, t, s) => ({
          skin: onBack,
          region: REGION.second,
          u: t * 0.36,
          v: s * 0.28,
          edge: 0.1,
          shade: 0.8 + 0.2 * Math.abs(Math.sin(s * 20)),
        }),
      );
      w.both(() => {
        w.grid(
          lod === 0 ? 40 : 16,
          8,
          (t, s) => {
            // Over the shoulder, down the chest and back below the arm.
            const k = t * 2;
            const across = (0.5 - s) * 0.042;
            const y =
              k < 0.5
                ? lerp(1.38, 1.452, Math.sin(k * Math.PI))
                : lerp(1.452, 1.14, ((k - 0.5) / 1.5) ** 1.25);
            const turn =
              lerp(-1.15, 1.12, smoothstep(0.1, 0.85, k)) - 1.05 * smoothstep(1.25, 2, k);
            const p = torso(body, y, turn, ease + 0.009);
            return [
              p[0] + across * smoothstep(2, 1.3, k),
              p[1] + across * 0.9 * smoothstep(1.3, 2, k),
              p[2],
            ];
          },
          (p, t, s) => ({
            skin: trunkSkin(p),
            region: REGION.leather,
            u: s * 0.04,
            v: t * 0.7,
            edge: Math.min(s, 1 - s) * 0.042 + 0.0004,
          }),
        );
      });
      return;
    }
    case 'satchel': {
      if (lod > 2) return;
      const at: P3 = [-(Math.abs(torso(body, 0.95, 0, ease)[0]) + 0.058), 0.93, 0.03];
      const skin: Skin = [B.hips, B.chest, B.chest, 0.25, 0, 0];
      w.block(
        at,
        [0.042, 0.088, 0.118],
        (_, t, s) => ({ skin, region: REGION.leather, u: s * 0.5, v: t * 0.2, edge: 0.05 }),
        few ? 4 : 8,
        few ? 4 : 16,
        0.35,
      );
      if (few) return;
      w.block(
        [at[0] - 0.012, at[1] + 0.036, at[2]],
        [0.036, 0.056, 0.121],
        (p, t, s) => ({
          skin,
          region: REGION.leather,
          u: s * 0.5,
          v: t * 0.13,
          edge: Math.max(0.0005, p[1] - at[1] + 0.018),
        }),
        8,
        16,
        0.32,
      );
      if (lod === 0)
        w.block(
          [at[0] - 0.05, at[1] - 0.006, at[2]],
          [0.004, 0.012, 0.0105],
          plain(skin, REGION.metal),
          8,
          8,
          0.4,
        );
      w.grid(
        lod === 0 ? 48 : 24,
        8,
        (t, s) => {
          // From the bag over the other shoulder and back.
          const a = t * TAU - 0.18;
          const height = 1.205 - Math.cos(a) * 0.255;
          const y = Math.min(1.455, height);
          const p = torso(body, y, Math.PI - a, ease + 0.01);
          const lie = smoothstep(1.4, 1.45, y);
          return [
            p[0],
            p[1] + (0.5 - s) * 0.034 * (1 - lie) + lie * 0.003,
            p[2] + (0.5 - s) * 0.034 * lie,
          ];
        },
        (p, t, s) => ({
          skin: trunkSkin(p),
          region: REGION.leather,
          u: s * 0.034,
          v: t * 1.4,
          edge: Math.min(s, 1 - s) * 0.034 + 0.0004,
        }),
        { closed: false },
      );
      return;
    }
    case 'apron': {
      w.grid(
        [40, 16, 8, 4][lod]!,
        [32, 16, 8, 4][lod]!,
        (t, s) => {
          const y = lerp(1.325, 0.6, t);
          const wide = lerp(0.4, 1.02, smoothstep(0.2, 0.42, t));
          const a = FRONT + lerp(-wide, wide, s);
          return torso(
            body,
            y,
            a,
            ease +
              0.012 +
              0.16 * Math.max(0, 0.95 - y) +
              smoothstep(0.95, 0.6, y) * 0.009 * Math.sin(a * 9),
          );
        },
        (p, t, s) => ({
          skin: skirtSkin(body, p, 0.5),
          region: REGION.second,
          u: s * 0.48,
          v: p[1],
          edge: Math.min((1 - t) * 0.72, t * 0.72, Math.min(s, 1 - s) * 0.4) + 0.0004,
          fold: 0.45,
        }),
      );
      if (few) return;
      w.grid(
        8,
        48,
        (t, s) => torso(body, lerp(1.075, 1.045, t), FRONT + Math.PI + s * TAU, ease + 0.016),
        (p, t, s) => ({
          skin: trunkSkin(p),
          region: REGION.second,
          u: s,
          v: t * 0.03,
          edge: Math.min(t, 1 - t) * 0.03 + 0.0004,
        }),
        { closed: true },
      );
      w.both(() => {
        bar(
          w,
          [
            [0.07, 1.32, torso(body, 1.32, 1.15, ease + 0.013)[2]],
            [0.085, 1.42, torso(body, 1.42, 1.0, ease + 0.012)[2]],
            [0.065, 1.468, -0.01],
            [0.0, 1.472, -0.075],
          ],
          0.006,
          onBack,
          REGION.second,
          16,
        );
      });
      return;
    }
    case 'basket': {
      if (lod > 2) return;
      const c: P3 = [0.19, 0.985, 0.27];
      w.grid(
        [16, 8, 4][lod]!,
        [32, 16, 8][lod]!,
        (t, s) => {
          const k = t < 0.8 ? t / 0.8 : 1;
          const base = t > 0.8 ? 1 - (t - 0.8) / 0.2 : 1;
          const r =
            lerp(0.122, 0.088, k ** 1.6) * base +
            (t < 0.06 ? 0.006 : 0) +
            (lod === 0 ? 0.0028 * Math.sin(t * 60 + Math.round(s * 32) * Math.PI) * base : 0);
          return [
            c[0] + Math.cos(s * TAU) * r * 1.25,
            c[1] - k * 0.13,
            c[2] + Math.sin(s * TAU) * r,
          ];
        },
        (_, t, s) => ({
          skin: onBack,
          region: REGION.straw,
          u: s * 0.7,
          v: t * 0.2,
          shade: 1 - 0.3 * t,
        }),
        { closed: true },
      );
      w.tube(
        few ? 4 : 16,
        few ? 4 : 8,
        (t) => {
          const a = t * Math.PI;
          return {
            c: [c[0] + Math.cos(a) * 0.15, c[1] + Math.sin(a) * 0.155, c[2]],
            u: [Math.cos(a) * 0.008, Math.sin(a) * 0.008, 0],
            w: [0, 0, -0.012],
          };
        },
        plain(onBack, REGION.straw),
      );
      const count = [8, 5, 2][lod]!;
      for (let i = 0; i < count; i++) {
        const a = i * 2.4;
        const r = 0.078 * Math.sqrt(i / count);
        const region = [REGION.trim, REGION.main, REGION.second][i % 3]!;
        w.block(
          [
            c[0] + Math.cos(a) * r * 1.3,
            c[1] + 0.01 + (i === 0 ? 0.014 : 0),
            c[2] + Math.sin(a) * r,
          ],
          [0.034, 0.033, 0.034],
          (p) => ({
            skin: onBack,
            region,
            edge: 0.2,
            u: 0,
            v: 0,
            shade: smoothstep(c[1] - 0.03, c[1] + 0.02, p[1]) * 0.5 + 0.5,
          }),
          few ? 4 : 8,
          few ? 4 : 8,
          1,
        );
      }
      return;
    }
    case 'parasol': {
      const held = rigid(B.prop);
      const [gx, gy, gz] = GRIP;
      if (lod < 3)
        bar(
          w,
          [
            [gx, gy + 1.03, gz],
            [gx, gy + 0.3, gz],
            [gx, gy - 0.14, gz],
          ],
          0.0085,
          held,
          REGION.straw,
          few ? 4 : 8,
          few ? 4 : 8,
        );
      const height = (t: number, a: number): P3 => {
        const rib = Math.abs(Math.cos(a * 4));
        const r = Math.sin(t * 1.35) * 0.6 * (1 - 0.1 * (1 - rib) * t);
        return [
          gx + Math.cos(a) * r,
          gy + 1.04 - (1 - Math.cos(t * 1.35)) * 0.36 - (1 - rib) * 0.03 * t,
          gz + Math.sin(a) * r,
        ];
      };
      w.grid(
        [16, 8, 4, 4][lod]!,
        [64, 32, 16, 8][lod]!,
        (t, s) => height(t, s * TAU),
        (_, t, s) => ({
          skin: held,
          region: REGION.second,
          u: s * 2.4,
          v: t * 0.62,
          edge: (1 - t) * 0.62 + 0.001,
        }),
        { closed: true },
      );
      if (lod < 2)
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU;
          const [p, q, r] = [height(0.1, a), height(0.55, a), height(0.97, a)].map(
            ([x, y, z]) => [x, y - 0.007, z] as P3,
          ) as [P3, P3, P3];
          bar(w, [p, q, r], 0.0028, held, REGION.straw, 8);
        }
      return;
    }
    case 'cane': {
      const held = rigid(B.prop);
      const [gx, gy, gz] = GRIP;
      const low = gy - CANE;
      bar(
        w,
        [
          [gx, gy - 0.004, gz],
          [gx, low + 0.03, gz],
        ],
        0.0095,
        held,
        REGION.straw,
        few ? 4 : 8,
        few ? 4 : 8,
      );
      if (few) return;
      bar(
        w,
        [
          [gx, low + 0.035, gz],
          [gx, low, gz],
        ],
        0.0125,
        held,
        REGION.rubber,
      );
      bar(
        w,
        [
          [gx, gy + 0.002, gz - 0.045],
          [gx, gy + 0.012, gz - 0.01],
          [gx, gy + 0.011, gz + 0.03],
          [gx, gy - 0.004, gz + 0.062],
        ],
        0.0125,
        held,
        REGION.straw,
        16,
      );
      w.block([gx, gy - 0.03, gz], [0.0125, 0.008, 0.0125], plain(held, REGION.metal), 8, 8, 0.7);
      return;
    }
    case 'chair':
      wheelchair(w, lod);
      return;
    case 'short':
    case 'belt':
    case 'seat':
  }
}

/** A light wheelchair. The frame hangs on the hips, which stay still, the wheels on the prop bone. */
function wheelchair(w: Pieces, lod: number): void {
  const frame = rigid(B.hips);
  const wheels = rigid(B.prop);
  // The frame is built where the seated body is and moved back to the standing hips.
  const up = JOINT.hips[1] - CHAIR_SEAT - 0.1;
  const at = (x: number, y: number, z: number): P3 => [x, y + up, z];
  const few = lod > 1;
  const pipe = (points: readonly P3[], r = 0.0115, region: number = REGION.trim): void =>
    bar(w, points, r, frame, region, few ? 4 : 16, few ? 4 : 8);
  const seat = CHAIR_SEAT - 0.055;
  w.block(
    at(0, seat, 0.13),
    [0.205, 0.026, 0.215],
    plain(frame, REGION.second, { edge: 0.05 }),
    few ? 4 : 8,
    few ? 4 : 16,
    0.35,
  );
  w.grid(
    few ? 4 : 16,
    few ? 4 : 16,
    (t, s) => {
      const x = lerp(0.2, -0.2, s);
      return at(
        x,
        lerp(0.84, seat, t),
        -0.135 - 0.03 * (1 - t) - 0.025 * Math.cos((x / 0.2) * 1.4),
      );
    },
    (_, t, s) => ({
      skin: frame,
      region: REGION.second,
      u: s * 0.4,
      v: t * 0.4,
      edge: Math.min(Math.min(s, 1 - s), Math.min(t, 1 - t)) * 0.4 + 0.0004,
    }),
    { flip: false },
  );
  w.both(() => {
    pipe([
      at(0.205, 0.9, -0.235),
      at(0.205, 0.885, -0.165),
      at(0.205, seat - 0.02, -0.13),
      at(0.205, seat - 0.02, 0.33),
      at(0.17, 0.3, 0.42),
      at(0.13, 0.16, 0.45),
    ]);
    if (lod > 2) return;
    pipe(
      [
        at(0.215, seat - 0.02, -0.06),
        at(0.225, CHAIR_AXLE[1], CHAIR_AXLE[2]),
        at(0.215, seat - 0.02, 0.18),
        at(0.2, 0.24, 0.29),
        at(0.19, 0.14, 0.31),
      ],
      0.0095,
    );
    const caster = at(0.19, 0.058, 0.31);
    ring(w, caster, 0.044, 0.014, 0.0125, frame, REGION.rubber, [24, 16, 8][lod]!, few ? 4 : 8);
    if (!few) {
      w.block(caster, [0.008, 0.036, 0.036], plain(frame, REGION.metal), 8, 8, 0.75);
      w.block(at(0.19, 0.135, 0.31), [0.019, 0.012, 0.018], plain(frame, REGION.trim), 8, 8, 0.5);
      for (const x of [0.174, 0.206])
        pipe([at(x, 0.135, 0.31), at(x, 0.1, 0.312), at(x, 0.056, 0.31)], 0.0045);
      // Guards for the clothes.
      w.block(at(0.222, 0.6, 0.02), [0.004, 0.09, 0.15], plain(frame, REGION.trim), 8, 8, 0.4);
    }
    const c: P3 = [0.27, CHAIR_AXLE[1], CHAIR_AXLE[2]];
    ring(
      w,
      c,
      CHAIR_WHEEL - 0.0135,
      0.0135,
      0.0135,
      wheels,
      REGION.rubber,
      [48, 24, 8][lod]!,
      few ? 4 : 8,
    );
    if (few) return;
    ring(w, c, CHAIR_WHEEL - 0.03, 0.006, 0.0095, wheels, REGION.metal, [48, 24][lod]!);
    ring(
      w,
      [0.305, c[1], c[2]],
      CHAIR_WHEEL - 0.034,
      0.0085,
      0.0085,
      wheels,
      REGION.trim,
      [48, 24][lod]!,
    );
    w.block(c, [0.03, 0.026, 0.026], plain(wheels, REGION.metal), 8, 8, 0.8);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      const b = a + (i % 2 ? 0.32 : -0.32);
      const r = CHAIR_WHEEL - 0.034;
      bar(
        w,
        [
          [
            c[0] + (i % 4 < 2 ? 0.022 : -0.022),
            c[1] + Math.cos(b) * 0.022,
            c[2] + Math.sin(b) * 0.022,
          ],
          [c[0], c[1] + Math.cos(a) * r, c[2] + Math.sin(a) * r],
        ],
        0.0014,
        wheels,
        REGION.metal,
        8,
        8,
      );
    }
  });
  w.block(
    at(0, 0.135, 0.47),
    [0.15, 0.009, 0.075],
    plain(frame, REGION.rubber),
    few ? 4 : 8,
    few ? 4 : 8,
    0.35,
  );
}
