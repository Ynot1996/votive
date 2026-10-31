import type { CandleSize } from '../shared/layout.ts';
import type { Candle, ClientMessage, ServerMessage, VisitState } from '../shared/protocol.ts';
import { createStore } from './store.ts';

export interface NetState {
  connected: boolean;
  state: VisitState;
  /** 1-based place in the queue while queued. */
  position: number;
  inside: number;
  capacity: number;
  queued: number;
  candles: Record<string, Candle>;
  /** Add to Date.now() to get server time; candle timestamps are server time. */
  clockOffset: number;
  /** Local time we were let in, used to give the slot back if we never walk in. */
  admittedAt: number | null;
  lastLit: Candle | null;
  error: string | null;
}

export const net = createStore<NetState>({
  connected: false,
  state: 'outside',
  position: 0,
  inside: 0,
  capacity: 0,
  queued: 0,
  candles: {},
  clockOffset: 0,
  admittedAt: null,
  lastLit: null,
  error: null,
});

let socket: WebSocket | null = null;

function send(msg: ClientMessage) {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(msg));
}

export const enterCathedral = () => send({ t: 'enter' });
export const leaveCathedral = () => send({ t: 'leave' });
export const lightCandle = (standId: string, size: CandleSize, intention: string) =>
  send({ t: 'light', standId, size, intention });

export const serverNow = () => Date.now() + net.get().clockOffset;

function handle(msg: ServerMessage) {
  const s = net.get();
  switch (msg.t) {
    case 'welcome':
      net.set({
        capacity: msg.capacity,
        clockOffset: msg.serverNow - Date.now(),
        candles: Object.fromEntries(msg.candles.map((c) => [c.id, c])),
      });
      return;
    case 'occupancy':
      net.set({ inside: msg.inside, capacity: msg.capacity, queued: msg.queued });
      return;
    case 'status':
      net.set({
        state: msg.state,
        position: msg.position ?? 0,
        admittedAt: msg.state === 'inside' ? (s.state === 'inside' ? s.admittedAt : Date.now()) : null,
      });
      return;
    case 'candle':
      net.set({ candles: { ...s.candles, [msg.candle.id]: msg.candle } });
      return;
    case 'lit':
      net.set({ lastLit: msg.candle });
      return;
    case 'candleGone': {
      const { [msg.id]: _gone, ...rest } = s.candles;
      net.set({ candles: rest });
      return;
    }
    case 'error':
      net.set({ error: msg.message });
      return;
  }
}

export function connect() {
  if (socket) return;
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  const ws = new WebSocket(`${proto}://${location.host}/ws`);
  socket = ws;
  ws.onopen = () => net.set({ connected: true });
  ws.onmessage = (e) => handle(JSON.parse(e.data));
  ws.onclose = () => {
    socket = null;
    net.set({ connected: false, state: 'outside', position: 0, admittedAt: null });
    setTimeout(connect, 2000);
  };
}
