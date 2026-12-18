import { churchById } from '../../shared/churches.ts';
import { CAFES, counterOf, STREET_HALF } from '../town/cafes.ts';
import { PLAZA, Town, TOWN_OBSTACLES } from '../town/Town.tsx';
import type { ChurchWorld } from './types.ts';
import { Chapel, village } from './village.tsx';

// The café town at Christmas: the Saint-Martin chapel looks onto a plaza with
// a big tree, and a high street of cafés runs south from it. Inside, it is
// the same chapel, so the interior comes from there.

/** The far end of the street. */
const MIN_Z = -74;

function TownBuilding({ doorsOpen }: { doorsOpen: boolean }) {
  return (
    <>
      <Chapel doorsOpen={doorsOpen} path={false} />
      <Town />
    </>
  );
}

export const town: ChurchWorld = {
  ...village,
  info: churchById('town')!,
  Building: TownBuilding,
  spawn: { x: 0, z: -70 },
  grounds: {
    minX: -PLAZA.halfWidth,
    maxX: PLAZA.halfWidth,
    minZ: MIN_Z,
    surface: 'paving',
    surround: '#e9edf0',
    queue: false,
    trees: [
      { kind: 'cypress', x: -7, z: -3 },
      { kind: 'cypress', x: 7, z: -3 },
    ],
    obstacles: [
      ...TOWN_OBSTACLES,
      { x: -7, z: -3, r: 0.4 },
      { x: 7, z: -3, r: 0.4 },
      // Past the plaza the street narrows between the buildings.
      ...[-1, 1].map((s) => ({
        x: (s * (PLAZA.halfWidth + STREET_HALF)) / 2,
        z: (PLAZA.back + MIN_Z) / 2,
        hw: (PLAZA.halfWidth - STREET_HALF) / 2,
        hd: (PLAZA.back - MIN_Z) / 2,
      })),
    ],
  },
  spots: CAFES.map((c) => ({ id: c.id, ...counterOf(c) })),
  light: { ...village.light, sky: '#d3dde6' },
};
