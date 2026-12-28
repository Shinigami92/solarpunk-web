import {
  BoxGeometry,
  BufferAttribute,
  Color,
  CylinderGeometry,
  MeshStandardNodeMaterial,
  SphereGeometry,
  TorusGeometry,
  type BufferGeometry,
} from 'three/webgpu';
import { attribute, float, mix } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { merged, PALETTE, turned } from './kit.ts';

/** Shapes of the stands, lanterns and gates in the light gardens. */

/** Height of the light above the floor. It stays below the eyes, so that all of it can be seen. */
export const HIGH = 1.32;
const TAU = Math.PI * 2;

const STONE = 0xc9bda6;
const GLAZE = 0x2f8a86;

type Part = readonly [
  geometry: BufferGeometry,
  color: number | ((x: number, y: number, z: number) => number),
  metal?: number,
];

/** Joins parts of different materials, so that one draw call shows all of them. */
export function mixed(parts: readonly Part[]): BufferGeometry {
  const color = new Color();
  const flat = parts.map(([geometry, tint, metal = 0]) => {
    const part = merged(geometry);
    const p = part.getAttribute('position');
    const tone = new Float32Array(p.count * 4);
    for (let i = 0; i < p.count; i++) {
      color.set(typeof tint === 'number' ? tint : tint(p.getX(i), p.getY(i), p.getZ(i)));
      tone.set([color.r, color.g, color.b, metal], i * 4);
    }
    part.setAttribute('tone', new BufferAttribute(tone, 4));
    return part;
  });
  const result = mergeGeometries(flat);
  if (!result) throw new Error('These parts cannot be joined.');
  return result;
}

/** Material that takes its colour and its metal from the parts of `mixed`. */
export function mixedMaterial(): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial();
  const tone = attribute<'vec4'>('tone', 'vec4');
  material.colorNode = tone.xyz;
  material.metalnessNode = tone.w;
  material.roughnessNode = mix(float(0.36), float(0.27), tone.w);
  return material;
}

const brass = (geometry: BufferGeometry): Part => [geometry, PALETTE.metal, 0.95];
const white = (geometry: BufferGeometry): Part => [geometry, PALETTE.ceramic];

/** Lying ring around the upright axis. */
const ring = (r: number, tube: number, y: number, sides = 26, around = 4): BufferGeometry =>
  new TorusGeometry(r, tube, around, sides).rotateX(Math.PI / 2).translate(0, y, 0);

/** Copies of a part in a circle around the upright axis. */
const circle = (count: number, turn: number, part: () => BufferGeometry): BufferGeometry =>
  merged(...Array.from({ length: count }, (_, i) => part().rotateY(turn + (i / count) * TAU)));

const bolts = (count: number, r: number, y: number, size = 0.02): BufferGeometry =>
  circle(count, 0.2, () =>
    new CylinderGeometry(size * 0.8, size, size * 0.9, 6).translate(r, y + size * 0.45, 0),
  );

/** Column whose surface has upright grooves between two heights. */
function fluted(
  profile: readonly (readonly [number, number])[],
  from: number,
  to: number,
  grooves: number,
): BufferGeometry {
  const geometry = turned(profile, grooves * 4);
  const p = geometry.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    if (y < from || y > to) continue;
    const a = Math.atan2(p.getZ(i), p.getX(i));
    const k = 1 - 0.13 * Math.abs(Math.sin((a * grooves) / 2)) ** 1.5;
    p.setXYZ(i, p.getX(i) * k, y, p.getZ(i) * k);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** Foot of stone with a glazed step, a bolted brass plate and marks for the directions. */
const foot = (wide: number): Part[] => [
  [
    turned(
      [
        [wide, 0],
        [wide, 0.045],
        [wide - 0.015, 0.06],
        [wide - 0.06, 0.06],
      ],
      32,
    ),
    STONE,
  ],
  [
    turned(
      [
        [wide - 0.06, 0.06],
        [wide - 0.06, 0.09],
        [wide - 0.075, 0.102],
        [wide - 0.14, 0.104],
      ],
      32,
    ),
    GLAZE,
  ],
  brass(
    merged(
      ring(wide - 0.055, 0.009, 0.062),
      circle(8, 0, () => new BoxGeometry(0.075, 0.008, 0.012).translate(wide - 0.1, 0.105, 0)),
    ),
  ),
];

/** Stand below mirrors, crystals and flowers, with a bearing on top. */
export const stand = (): BufferGeometry =>
  mixed([
    ...foot(0.5),
    brass(
      merged(
        turned(
          [
            [0.36, 0.1],
            [0.355, 0.118],
            [0.24, 0.13],
          ],
          32,
        ),
        bolts(8, 0.3, 0.118),
        ring(0.118, 0.014, 0.335, 24),
        ring(0.112, 0.01, HIGH - 0.755, 24),
        turned(
          [
            [0.1, HIGH - 0.67],
            [0.172, HIGH - 0.645],
            [0.176, HIGH - 0.615],
            [0.15, HIGH - 0.6],
            [0, HIGH - 0.598],
          ],
          24,
        ),
        circle(4, 0.4, () => new SphereGeometry(0.016, 6, 5).translate(0.176, HIGH - 0.63, 0)),
      ),
    ),
    white(
      fluted(
        [
          [0.27, 0.118],
          [0.235, 0.16],
          [0.165, 0.22],
          [0.122, 0.3],
          [0.106, 0.36],
          [0.097, 0.45],
          [0.092, HIGH - 0.77],
          [0.1, HIGH - 0.74],
          [0.142, HIGH - 0.68],
          [0.15, HIGH - 0.65],
        ],
        0.36,
        HIGH - 0.77,
        9,
      ),
    ),
  ]);

/** Ring of a mirror with rivets, held in a fork with two bearings and turning knobs. */
export const mirrorFrame = (): BufferGeometry => {
  const upright = (r: number, tube: number, around = 8): BufferGeometry =>
    new TorusGeometry(r, tube, around, 36).rotateY(Math.PI / 2).translate(0, HIGH, 0);
  const parts: BufferGeometry[] = [
    upright(0.615, 0.034, 7),
    // Two thin hoops hold the glass from both sides.
    upright(0.585, 0.014, 4).translate(0.034, 0, 0),
    upright(0.585, 0.014, 4).translate(-0.034, 0, 0),
    new TorusGeometry(0.72, 0.03, 8, 26, Math.PI)
      .rotateZ(Math.PI)
      .rotateY(Math.PI / 2)
      .translate(0, HIGH, 0),
    // Post, collar and pointer that turns over the marks of the stand
    new CylinderGeometry(0.045, 0.06, 0.12, 12).translate(0, HIGH - 0.67, 0),
    ring(0.062, 0.014, HIGH - 0.72, 16),
    new CylinderGeometry(0, 0.022, 0.16, 6).rotateZ(-Math.PI / 2).translate(0.16, HIGH - 0.6, 0),
    // Finial on the ring
    turned(
      [
        [0.03, HIGH + 0.63],
        [0.055, HIGH + 0.655],
        [0.024, HIGH + 0.68],
        [0.056, HIGH + 0.72],
        [0.044, HIGH + 0.765],
        [0, HIGH + 0.82],
      ],
      12,
    ),
  ];
  for (const side of [-1, 1]) {
    parts.push(
      new CylinderGeometry(0.03, 0.03, 0.16, 10)
        .rotateX(Math.PI / 2)
        .translate(0, HIGH, side * 0.68),
      new CylinderGeometry(0.062, 0.062, 0.05, 14)
        .rotateX(Math.PI / 2)
        .translate(0, HIGH, side * 0.72),
      new SphereGeometry(0.045, 12, 8).translate(0, HIGH, side * 0.79),
    );
  }
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) / 12) * TAU;
    for (const side of [-1, 1])
      parts.push(
        new SphereGeometry(0.013, 5, 3).translate(
          side * 0.031,
          HIGH + Math.cos(a) * 0.624,
          Math.sin(a) * 0.624,
        ),
      );
  }
  return merged(...parts);
};

/** Lantern on a fork. Its horn sends the light along +x. */
export const lantern = (): BufferGeometry => {
  const neck = fluted(
    [
      [0.29, 0.1],
      [0.28, 0.13],
      [0.19, 0.19],
      [0.14, 0.3],
      [0.115, 0.5],
      [0.105, HIGH - 0.6],
      [0.1, HIGH - 0.47],
    ],
    0.29,
    HIGH - 0.46,
    8,
  );
  // It leans back, so that the lantern stands over the middle of its foot.
  const p = neck.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const t = Math.min(1, Math.max(0, (p.getY(i) - 0.13) / (HIGH - 0.6)));
    p.setX(i, p.getX(i) - 0.24 * t * t * (3 - 2 * t));
  }
  // Shapes that are turned around the axis of the light
  const lying = (geometry: BufferGeometry): BufferGeometry =>
    geometry.rotateZ(-Math.PI / 2).translate(0, HIGH, 0);
  return mixed([
    ...foot(0.44),
    white(
      lying(
        turned(
          [
            [0.05, -0.55],
            [0.17, -0.52],
            [0.27, -0.44],
            [0.318, -0.32],
            [0.32, -0.2],
            [0.28, -0.1],
            [0.2, -0.04],
            [0.198, 0.02],
            [0.23, 0.12],
            [0.3, 0.28],
            [0.39, 0.42],
            [0.445, 0.5],
            [0.45, 0.515],
            [0.43, 0.52],
            [0.4, 0.47],
          ],
          28,
        ),
      ),
    ),
    [
      lying(
        merged(
          ...[-0.3, -0.26, -0.22].map((x) => ring(0.32, 0.013, x, 28, 5)),
          ring(0.255, 0.012, 0.18, 28, 5),
        ),
      ),
      GLAZE,
    ],
    brass(
      merged(
        lying(
          merged(
            ring(0.45, 0.02, 0.51, 32),
            ring(0.203, 0.022, -0.01, 24),
            turned(
              [
                [0, -0.63],
                [0.035, -0.62],
                [0.045, -0.585],
                [0.02, -0.56],
                [0.06, -0.545],
                [0.17, -0.515],
              ],
              14,
            ),
          ),
        ),
        // Handle on top
        new TorusGeometry(0.11, 0.016, 6, 14, Math.PI).translate(-0.24, HIGH + 0.3, 0),
        // Fork with its axle and two knobs
        new TorusGeometry(0.37, 0.028, 8, 18, Math.PI)
          .rotateZ(Math.PI)
          .rotateY(Math.PI / 2)
          .translate(-0.24, HIGH, 0),
        ...[-1, 1].flatMap((side) => [
          new CylinderGeometry(0.055, 0.055, 0.05, 12)
            .rotateX(Math.PI / 2)
            .translate(-0.24, HIGH, side * 0.37),
          new SphereGeometry(0.038, 10, 7).translate(-0.24, HIGH, side * 0.42),
        ]),
        turned(
          [
            [0.09, HIGH - 0.5],
            [0.13, HIGH - 0.46],
            [0.125, HIGH - 0.43],
            [0.05, HIGH - 0.36],
          ],
          16,
        ).translate(-0.24, 0, 0),
        bolts(6, 0.24, 0.112),
      ),
    ),
    white(neck),
  ]);
};

/** Four posts with a crown, around the ball that locks a gate. */
export const cage = (): BufferGeometry => {
  const top = HIGH + 0.6;
  const posts = [0, 1, 2, 3].map((i) => ((i + 0.5) / 4) * TAU);
  const at = (geometry: () => BufferGeometry, r = 0.62): BufferGeometry =>
    merged(...posts.map((a) => geometry().translate(Math.cos(a) * r, 0, Math.sin(a) * r)));
  return mixed([
    [
      at(() =>
        turned(
          [
            [0.13, 0],
            [0.128, 0.05],
            [0.1, 0.065],
            [0, 0.066],
          ],
          14,
        ),
      ),
      STONE,
    ],
    white(
      merged(
        at(() =>
          turned(
            [
              [0.085, 0.06],
              [0.06, 0.13],
              [0.045, 0.3],
              [0.042, top - 0.2],
              [0.06, top - 0.05],
            ],
            12,
          ),
        ),
        ring(0.62, 0.045, top, 40, 8),
      ),
    ),
    brass(
      merged(
        at(() => ring(0.058, 0.014, 0.16, 14)),
        at(() => ring(0.05, 0.012, top - 0.18, 14)),
        ring(0.62, 0.014, top + 0.05, 40),
        ring(0.62, 0.012, top - 0.052, 40),
        // Four ribs meet over the middle.
        ...posts.map((a) =>
          new TorusGeometry(0.62, 0.018, 6, 12, Math.PI / 2)
            .scale(1, 0.62, 1)
            .rotateY(-a)
            .translate(0, top + 0.03, 0),
        ),
        turned(
          [
            [0.075, top + 0.4],
            [0.085, top + 0.43],
            [0.03, top + 0.46],
            [0.055, top + 0.51],
            [0, top + 0.6],
          ],
          12,
        ),
      ),
    ),
  ]);
};

/** Six-sided frame of a crystal pane with joints at its corners. */
export const paneFrame = (): BufferGeometry => {
  const hexagon = (r: number, tube: number): BufferGeometry =>
    new TorusGeometry(r, tube, 6, 6).rotateY(Math.PI / 2).translate(0, HIGH, 0);
  const corner = (i: number): readonly [y: number, z: number] => {
    // The corners of a torus with six sides
    const a = (i / 6) * TAU;
    return [HIGH + Math.sin(a) * 0.63, Math.cos(a) * 0.63];
  };
  return mixed([
    [hexagon(0.63, 0.034), 0xdfe9f2, 0.95],
    brass(
      merged(
        hexagon(0.595, 0.012).translate(0.034, 0, 0),
        hexagon(0.595, 0.012).translate(-0.034, 0, 0),
        ...Array.from({ length: 6 }, (_, i) => {
          const [y, z] = corner(i);
          return new CylinderGeometry(0.055, 0.055, 0.095, 12)
            .rotateZ(Math.PI / 2)
            .translate(0, y, z);
        }),
        // Saddle on the stand
        new CylinderGeometry(0.05, 0.1, 0.1, 12).translate(0, HIGH - 0.58, 0),
        turned(
          [
            [0.03, HIGH + 0.56],
            [0.06, HIGH + 0.6],
            [0.025, HIGH + 0.63],
            [0.05, HIGH + 0.68],
            [0, HIGH + 0.8],
          ],
          12,
        ),
      ),
    ),
  ]);
};

/** Claws that hold a coloured ball of glass. */
export const claws = (): BufferGeometry =>
  mixed([
    brass(
      merged(
        turned(
          [
            [0.17, HIGH - 0.44],
            [0.2, HIGH - 0.41],
            [0.2, HIGH - 0.39],
            [0.14, HIGH - 0.385],
          ],
          20,
        ),
        ...Array.from({ length: 5 }, (_, i) =>
          new TorusGeometry(0.435, 0.02, 6, 9, 1.05)
            .rotateZ(-1.5)
            .rotateY((i / 5) * TAU)
            .translate(0, HIGH, 0),
        ),
        ring(0.25, 0.012, HIGH - 0.36, 28),
      ),
    ),
  ]);

/** Plates with claws above and below a prism. */
export const prismFrame = (): BufferGeometry => {
  const plate = (y: number): BufferGeometry[] => [
    new CylinderGeometry(0.5, 0.5, 0.03, 3).translate(0, y, 0),
    new CylinderGeometry(0.3, 0.3, 0.05, 3).translate(0, y, 0),
  ];
  return mixed([
    brass(
      merged(
        ...plate(HIGH - 0.485),
        ...plate(HIGH + 0.485),
        ...[0, 1, 2].map((i) => {
          const a = (i / 3) * TAU;
          return new CylinderGeometry(0.018, 0.018, 0.98, 8).translate(
            Math.sin(a) * 0.475,
            HIGH,
            Math.cos(a) * 0.475,
          );
        }),
        new CylinderGeometry(0.05, 0.12, 0.09, 12).translate(0, HIGH - 0.45 - 0.08, 0),
        turned(
          [
            [0.07, HIGH + 0.5],
            [0.03, HIGH + 0.54],
            [0.05, HIGH + 0.58],
            [0, HIGH + 0.68],
          ],
          12,
        ),
      ),
    ),
  ]);
};

/** Glowing heart of a flower with stamens around it. */
export const heart = (): BufferGeometry =>
  merged(
    new SphereGeometry(0.13, 16, 12),
    ...Array.from({ length: 9 }, (_, i) => {
      const a = (i / 9) * TAU;
      const lean = 0.42 + (i % 3) * 0.16;
      const [y, r] = [Math.cos(lean), Math.sin(lean)];
      return merged(
        new CylinderGeometry(0.006, 0.01, 0.22, 4).translate(0, 0.18, 0).rotateZ(-lean).rotateY(a),
        new SphereGeometry(0.022, 6, 5).translate(
          Math.cos(a) * r * 0.3,
          y * 0.3,
          -Math.sin(a) * r * 0.3,
        ),
      );
    }),
  );

/** Closed bud: five petals wrapped around each other. */
export function bud(): BufferGeometry {
  const geometry = new SphereGeometry(0.31, 40, 18);
  const p = geometry.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const t = y / 0.31;
    const a = Math.atan2(z, x) + t * 0.9;
    const wrap = ((((a / TAU) * 5) % 1) + 1) % 1;
    // The edge of each petal lies over the next one. Its tip is pointed.
    const k = (0.9 + 0.14 * wrap ** 3) * (t > 0 ? 1 - 0.25 * t * t : 1);
    p.setXYZ(i, x * k, y * (t > 0 ? 1.5 : 1.15), z * k);
  }
  geometry.computeVertexNormals();
  return geometry.translate(0, HIGH, 0);
}
