import type { ChurchId } from '../shared/churches.ts';
import type { CandleSize } from '../shared/layout.ts';
import type { Candle, ClientMessage, PlayerPos, ServerMessage, VisitState } from '../shared/protocol.ts';
import { bell } from './audio.ts';
import { createStore } from './store.ts';

export interface NetState {
  connected: boolean;
  /** The church this connection belongs to, once the server has welcomed us. */
  church: ChurchId | null;
  state: VisitState;
  /** 1-based place in the queue while queued. */
  position: number;
  inside: number;
  capacity: number;
  queued: number;
  candles: Record<string, Candle>;
  /** My public id, so I can leave myself out of the player list. */
  you: string | null;
  /** Everyone else here, as of the last update. */
  players: PlayerPos[];
  /** Add to Date.now() to get server time; candle timestamps are server time. */
  clockOffset: number;
  /** Local time we were let in, used to give the slot back if we never walk in. */
  admittedAt: number | null;
  lastLit: Candle | null;
  error: string | null;
}

const initial: NetState = {
  connected: false,
  church: null,
  state: 'outside',
  position: 0,
  inside: 0,
  capacity: 0,
  queued: 0,
  candles: {},
  you: null,
  players: [],
  clockOffset: 0,
  admittedAt: null,
  lastLit: null,
  error: null,
};

export const net = createStore<NetState>(initial);

let socket: WebSocket | null = null;
let wanted: ChurchId | null = null;
let retry: ReturnType<typeof setTimeout> | null = null;

function send(msg: ClientMessage) {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(msg));
}

export const enterCathedral = () => send({ t: 'enter' });
export const leaveCathedral = () => send({ t: 'leave' });
export const lightCandle = (standId: string, size: CandleSize, intention: string) =>
  send({ t: 'light', standId, size, intention });
export const sendMove = (x: number, z: number, yaw: number, seated: boolean) => send({ t: 'move', x, z, yaw, seated });
/** Tell the open connection who is signed in now. */
export const sendAuth = (ticket: string | null) => send({ t: 'auth', ticket });

export const serverNow = () => Date.now() + net.get().clockOffset;

function handle(msg: ServerMessage) {
  const s = net.get();
  switch (msg.t) {
    case 'welcome':
      net.set({
        church: msg.church,
        you: msg.you,
        capacity: msg.capacity,
        clockOffset: msg.serverNow - Date.now(),
        candles: Object.fromEntries(msg.candles.map((c) => [c.id, c])),
      });
      return;
    case 'players':
      net.set({ players: msg.players.filter((p) => p.id !== s.you) });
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
      bell();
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

function open() {
  if (!wanted) return;
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  const ws = new WebSocket(`${proto}://${location.host}/ws?church=${encodeURIComponent(wanted)}`);
  socket = ws;
  ws.onopen = () => net.set({ connected: true });
  ws.onmessage = (e) => handle(JSON.parse(e.data));
  ws.onclose = () => {
    // A socket we replaced on purpose (switching church) closes quietly.
    if (socket !== ws) return;
    socket = null;
    net.set({ connected: false, state: 'outside', position: 0, admittedAt: null, players: [] });
    retry = setTimeout(open, 2000);
  };
}

/** Connect to a church's room, leaving whichever one we were in. */
export function connect(church: ChurchId | null) {
  if (church === wanted && (socket || !church)) return;
  wanted = church;
  if (retry) clearTimeout(retry);
  const old = socket;
  socket = null;
  old?.close();
  net.set({ ...initial, clockOffset: net.get().clockOffset });
  open();
}
