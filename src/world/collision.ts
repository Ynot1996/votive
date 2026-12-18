import { STAND_HALF } from '../../shared/layout.ts';
import type { Box, ChurchWorld, Circle } from '../churches/types.ts';

const BODY = 0.3;

// Every front wall occupies z in [-1, 0]; the doorway is the only way through,
// and only once the server has let you in.
export const PORTAL_OUTER_Z = -1.3;
export const PORTAL_INNER_Z = 0.6;

function blocked(obstacles: (Circle | Box)[], x: number, z: number) {
  for (const o of obstacles) {
    if ('r' in o) {
      if ((x - o.x) ** 2 + (z - o.z) ** 2 < (o.r + BODY) ** 2) return true;
    } else if (Math.abs(x - o.x) < o.hw + BODY && Math.abs(z - o.z) < o.hd + BODY) return true;
  }
  return false;
}

/** Pews and candle stands, as boxes; computed once per church. */
const furniture = new WeakMap<ChurchWorld, Box[]>();
function furnitureOf(w: ChurchWorld): Box[] {
  let boxes = furniture.get(w);
  if (!boxes) {
    boxes = [
      ...w.pews.map((p) => ({ x: p.x, z: p.z, hw: p.length / 2, hd: 0 })),
      // Stands sit at ±90°, so their long axis runs along z.
      ...w.info.stands.map((s) => {
        const along = Math.abs(Math.sin(s.rotY)) > 0.5;
        return { x: s.x, z: s.z, hw: along ? STAND_HALF.z : STAND_HALF.x, hd: along ? STAND_HALF.x : STAND_HALF.z };
      }),
    ];
    furniture.set(w, boxes);
  }
  return boxes;
}

export function walkable(w: ChurchWorld, x: number, z: number, canEnter: boolean): boolean {
  if (z < PORTAL_OUTER_Z) {
    const g = w.grounds;
    return x > g.minX && x < g.maxX && z > g.minZ && !blocked(g.obstacles ?? [], x, z);
  }
  if (z < PORTAL_INNER_Z) return canEnter && Math.abs(x) < w.info.door.halfWidth - 0.4;
  return w.interior.contains(x, z) && !blocked(w.interior.obstacles, x, z) && !blocked(furnitureOf(w), x, z);
}
