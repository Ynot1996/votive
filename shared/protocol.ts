import type { ChurchId } from './churches.ts';
import type { CandleSize } from './layout.ts';

export interface Candle {
  id: string;
  standId: string;
  slot: number;
  size: CandleSize;
  intention: string;
  litAt: number;
  expiresAt: number;
}

export type VisitState = 'outside' | 'queued' | 'inside';

export interface User {
  id: string;
  name: string;
  email: string | null;
  provider: 'google' | 'apple' | 'dev';
}

// WebSocket messages. Each client connects to one church: /ws?church=<id>.

export type ClientMessage =
  | { t: 'enter' }
  | { t: 'leave' }
  /** Free candles only; paid sizes go through Stripe checkout over HTTP. */
  | { t: 'light'; standId: string; size: CandleSize; intention: string }
  /** Re-link this connection to whoever is signed in now (null after signing out). */
  | { t: 'auth'; ticket: string | null }
  /** Where I am, sent a few times a second while moving. */
  | { t: 'move'; x: number; z: number; yaw: number; seated: boolean };

/** Another visitor as everyone else sees them. */
export interface PlayerPos {
  id: string;
  x: number;
  z: number;
  yaw: number;
  seated: boolean;
}

export type ServerMessage =
  | { t: 'welcome'; church: ChurchId; you: string; serverNow: number; capacity: number; candles: Candle[] }
  /** Everyone in the same place, a few times a second. */
  | { t: 'players'; players: PlayerPos[] }
  | { t: 'occupancy'; inside: number; capacity: number; queued: number }
  | { t: 'status'; state: VisitState; position?: number }
  | { t: 'candle'; candle: Candle }
  /** Sent only to the person whose candle it is. */
  | { t: 'lit'; candle: Candle }
  | { t: 'candleGone'; id: string }
  | { t: 'error'; message: string };

// HTTP API (all under /api).

export interface PublicConfig {
  googleClientId: string | null;
  appleClientId: string | null;
  /** Local development only: sign in with just a name. */
  devLogin: boolean;
  stripePublishableKey: string | null;
}

export interface SessionInfo {
  user: User | null;
  /** Single-use, short-lived ticket for the 'auth' WebSocket message. */
  ticket: string | null;
}

export type MyCandleStatus = 'paying' | 'burning' | 'burned out' | 'refunded';

export interface MyCandle {
  id: string;
  church: ChurchId;
  standId: string;
  size: CandleSize;
  intention: string;
  status: MyCandleStatus;
  createdAt: number;
  litAt: number | null;
  expiresAt: number | null;
  amountCents: number;
}

export interface CheckoutRequest {
  church: ChurchId;
  standId: string;
  size: CandleSize;
  intention: string;
}

export interface CheckoutResponse {
  purchaseId: string;
  clientSecret: string;
}
