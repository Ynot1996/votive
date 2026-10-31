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

export type ClientMessage =
  | { t: 'enter' }
  | { t: 'leave' }
  | { t: 'light'; standId: string; size: CandleSize; intention: string };

export type ServerMessage =
  | { t: 'welcome'; serverNow: number; capacity: number; candles: Candle[] }
  | { t: 'occupancy'; inside: number; capacity: number; queued: number }
  | { t: 'status'; state: VisitState; position?: number }
  | { t: 'candle'; candle: Candle }
  | { t: 'lit'; candle: Candle }
  | { t: 'candleGone'; id: string }
  | { t: 'error'; message: string };
