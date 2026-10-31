import {
  ALTAR,
  CATHEDRAL,
  CROSSING_PIERS,
  CROSSING_PIER_RADIUS,
  PARVIS,
  PEWS,
  PEW_LENGTH,
  PIERS,
  PIER_RADIUS,
  STANDS,
} from '../../shared/layout.ts';

const BODY = 0.3;

// The west front occupies z in [-1, 0]; the portal is the only way through,
// and only once the server has let you in.
export const PORTAL_OUTER_Z = -1.3;
export const PORTAL_INNER_Z = 0.6;

export function walkable(x: number, z: number, canEnter: boolean): boolean {
  const C = CATHEDRAL;
  if (z < PORTAL_OUTER_Z) return x > PARVIS.minX && x < PARVIS.maxX && z > PARVIS.minZ;
  if (z < PORTAL_INNER_Z) return canEnter && Math.abs(x) < C.doorHalfWidth - 0.4;

  if (Math.abs(x) > C.halfWidth - 0.5) return false;
  if (z > C.apseCenterZ && Math.hypot(x, z - C.apseCenterZ) > C.apseRadius - 0.5) return false;

  for (const [px, pz] of PIERS) {
    if ((x - px) ** 2 + (z - pz) ** 2 < (PIER_RADIUS + BODY) ** 2) return false;
  }
  for (const [px, pz] of CROSSING_PIERS) {
    if ((x - px) ** 2 + (z - pz) ** 2 < (CROSSING_PIER_RADIUS + BODY) ** 2) return false;
  }
  for (const p of PEWS) {
    if (Math.abs(x - p.x) < PEW_LENGTH / 2 + BODY && Math.abs(z - p.z) < 0.3) return false;
  }
  for (const s of STANDS) {
    if (Math.abs(x - s.x) < 0.3 + BODY && Math.abs(z - s.z) < 0.95 + BODY) return false;
  }
  if (Math.abs(x - ALTAR.x) < ALTAR.halfWidth + BODY && Math.abs(z - ALTAR.z) < ALTAR.halfDepth + BODY) {
    return false;
  }
  return true;
}
