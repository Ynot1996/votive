import { churchById } from '../../shared/churches.ts';
import { CAFES, counterOf } from '../town/cafes.ts';
import { Town, TOWN_OBSTACLES } from '../town/Town.tsx';
import type { ChurchWorld } from './types.ts';
import { Chapel, village } from './village.tsx';

// The café town: the Saint-Martin chapel stands at the top of a high street
// of cafés. Inside, it is the same chapel, so the interior comes from there.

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
  spawn: { x: 0, z: -58 },
  grounds: {
    minX: -10.6,
    maxX: 10.6,
    minZ: -64,
    surface: 'paving',
    surround: '#7d8a5c',
    trees: [
      { kind: 'plane', x: -7, z: -62 },
      { kind: 'plane', x: 7, z: -62 },
      { kind: 'cypress', x: -8, z: -3 },
      { kind: 'cypress', x: 8, z: -3 },
    ],
    obstacles: [
      ...TOWN_OBSTACLES,
      { x: -7, z: -62, r: 0.5 },
      { x: 7, z: -62, r: 0.5 },
      { x: -8, z: -3, r: 0.4 },
      { x: 8, z: -3, r: 0.4 },
    ],
  },
  spots: CAFES.map((c) => ({ id: c.id, ...counterOf(c) })),
  light: { ...village.light, sky: '#c9dbe6' },
};
