import { createStore } from './store.ts';

export type Zone = 'square' | 'portal' | 'inside';

export interface PlayerState {
  zone: Zone;
  seat: { x: number; z: number } | null;
  nearStandId: string | null;
  /** A usable spot outside (such as a café counter) within reach. */
  nearSpotId: string | null;
}

export const player = createStore<PlayerState>({ zone: 'square', seat: null, nearStandId: null, nearSpotId: null });

/** Live position, written every frame; read it directly rather than subscribing. */
export const playerPos = { x: 0, z: 0 };

/** Set to request a teleport; the Player component applies and clears it. */
export const teleport: { to: { x: number; z: number } | null } = { to: null };

/** Phones and tablets: show the on-screen joystick and say "tap" rather than "click". */
export const isTouch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

/** On-screen joystick, written by TouchControls and read every frame by Player. Each axis is -1..1. */
export const stick = { forward: 0, strafe: 0, run: false };

export interface UiState {
  standId: string | null;
  candleId: string | null;
  /** The café whose counter you are cooking at. */
  cafeId: string | null;
}

export const ui = createStore<UiState>({ standId: null, candleId: null, cafeId: null });
