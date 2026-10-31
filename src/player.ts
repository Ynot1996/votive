import { SPAWN } from '../shared/layout.ts';
import { createStore } from './store.ts';

export type Zone = 'square' | 'portal' | 'inside';

export interface PlayerState {
  zone: Zone;
  seat: { x: number; z: number } | null;
  nearStandId: string | null;
}

export const player = createStore<PlayerState>({ zone: 'square', seat: null, nearStandId: null });

/** Live position, written every frame; read it directly rather than subscribing. */
export const playerPos = { x: SPAWN.x as number, z: SPAWN.z as number };

/** Set to request a teleport; the Player component applies and clears it. */
export const teleport: { to: { x: number; z: number } | null } = { to: null };

export interface UiState {
  standId: string | null;
  candleId: string | null;
}

export const ui = createStore<UiState>({ standId: null, candleId: null });
