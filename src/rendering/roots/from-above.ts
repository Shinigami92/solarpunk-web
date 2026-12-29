import type { RootPlan } from '../../core/bridge.ts';
import type { Roots } from '../../gameplay/roots.ts';
import { LAKE, LAND_ANGLE } from '../../world/roots/layout.ts';

/** Metres from the middle of the plan to its edge, and the share of that which is water. */
const REACH = 29;
export const PLAN_LAKE = LAKE / REACH;
/** The far side of the lake is up, as somebody sees it who has just arrived. */
const [ux, uz] = [-Math.cos(LAND_ANGLE), -Math.sin(LAND_ANGLE)];
const place = (x: number, z: number): { x: number; y: number } => ({
  x: Math.round(((-x * uz + z * ux) / REACH) * 1000) / 1000,
  y: Math.round(((-x * ux - z * uz) / REACH) * 1000) / 1000,
});

/** The current level from above. All places go from -1 to 1, x to the right and y down. */
export function rootPlan(roots: Roots, yaw: number): RootPlan {
  const { walk, paths, hint, held, feet } = roots;
  const { islands, ways } = paths.ground;
  // Whoever walks behind the edge of the plan stays on it.
  const near = Math.min(1, REACH / (Math.hypot(feet.x, feet.z) || 1));
  const angle = Math.atan2(
    -Math.sin(yaw) * -uz + -Math.cos(yaw) * ux,
    -Math.sin(yaw) * ux - Math.cos(yaw) * uz,
  );
  return {
    turns: walk.level.turns,
    asleep: walk.asleep,
    islands: islands.map(({ x, z }, i) =>
      Object.assign(place(x, z), {
        light: walk.at === i && !walk.solved,
        hinted: hint.island === i,
      }),
    ),
    ways: ways.map((way) => {
      const { kind, index } = way;
      const root = kind === 'root' ? walk.level.roots[index]! : undefined;
      return {
        from: place(way.ax, way.az),
        to: place(way.bx, way.bz),
        strands: root?.strands ?? 0,
        left: root ? walk.left[index]! : 0,
        oneWay: root?.oneWay ?? false,
        color: root?.color ?? 0,
        open: held && kind === 'root' && roots.isOpen(way),
        hinted: root !== undefined && hint.root === index,
      };
    }),
    player: {
      ...place(Math.round(feet.x * near * 2) / 2, Math.round(feet.z * near * 2) / 2),
      turn: Math.round((angle * 180) / Math.PI / 5) * 5,
    },
  };
}
