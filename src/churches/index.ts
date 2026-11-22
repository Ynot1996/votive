import type { ChurchId } from '../../shared/churches.ts';
import { baroque } from './baroque.tsx';
import { byzantine } from './byzantine.tsx';
import { concrete } from './concrete.tsx';
import { notreDame } from './notreDame.tsx';
import { town } from './town.tsx';
import type { ChurchWorld } from './types.ts';
import { village } from './village.tsx';

export const WORLDS: Record<ChurchId, ChurchWorld> = {
  town,
  'notre-dame': notreDame,
  village,
  byzantine,
  baroque,
  concrete,
};
