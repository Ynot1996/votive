import { WebSocket } from 'ws';
import { CHURCHES, type ChurchId, type ChurchInfo } from '../shared/churches.ts';
import { CANDLE_SIZES, STAND_SLOTS, type CandleSize } from '../shared/layout.ts';
import type { Candle, PlayerPos, ServerMessage, VisitState } from '../shared/protocol.ts';
import { CAPACITY_OVERRIDE } from './config.ts';
import { candles } from './db.ts';

export interface Visitor {
  /** Public id other players see; not tied to the account. */
  id: string;
  ws: WebSocket;
  /** Last reported position, or null until the client has sent one. */
  pos: Omit<PlayerPos, 'id'> | null;
  lastMoveAt: number;
  church: ChurchInfo;
  state: VisitState;
  userId: string | null;
  lastLightAt: number;
  alive: boolean;
}

/** One church's visitors and its line, first come first served. */
interface Room {
  visitors: Set<Visitor>;
  queue: Visitor[];
}

const rooms = new Map<ChurchId, Room>(CHURCHES.map((c) => [c.id, { visitors: new Set(), queue: [] }]));
const room = (church: ChurchId) => rooms.get(church)!;

export const capacityOf = (church: ChurchInfo) => CAPACITY_OVERRIDE ?? church.capacity;

export function send(ws: WebSocket, msg: ServerMessage) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
}

export function broadcast(church: ChurchId, msg: ServerMessage) {
  const data = JSON.stringify(msg);
  for (const v of room(church).visitors) if (v.ws.readyState === WebSocket.OPEN) v.ws.send(data);
}

export function sendToUser(userId: string, msg: ServerMessage) {
  for (const r of rooms.values()) for (const v of r.visitors) if (v.userId === userId) send(v.ws, msg);
}

export function isUserInside(userId: string, church: ChurchId) {
  for (const v of room(church).visitors) if (v.userId === userId && v.state === 'inside') return true;
  return false;
}

export function allVisitors() {
  return [...rooms.values()].flatMap((r) => [...r.visitors]);
}

function insideCount(church: ChurchId): number {
  let n = 0;
  for (const v of room(church).visitors) if (v.state === 'inside') n++;
  return n;
}

function admitFromQueue(church: ChurchInfo) {
  const r = room(church.id);
  let inside = insideCount(church.id);
  while (inside < capacityOf(church) && r.queue.length > 0) {
    const v = r.queue.shift()!;
    v.state = 'inside';
    inside++;
    send(v.ws, { t: 'status', state: 'inside' });
  }
}

function publishOccupancy(church: ChurchInfo) {
  const r = room(church.id);
  broadcast(church.id, { t: 'occupancy', inside: insideCount(church.id), capacity: capacityOf(church), queued: r.queue.length });
  r.queue.forEach((v, i) => send(v.ws, { t: 'status', state: 'queued', position: i + 1 }));
}

export function join(v: Visitor) {
  room(v.church.id).visitors.add(v);
  send(v.ws, {
    t: 'welcome',
    church: v.church.id,
    you: v.id,
    serverNow: Date.now(),
    capacity: capacityOf(v.church),
    candles: candles.burning(v.church.id),
  });
  send(v.ws, { t: 'status', state: 'outside' });
  publishOccupancy(v.church);
}

export function enter(v: Visitor) {
  if (v.state !== 'outside') return;
  const r = room(v.church.id);
  if (r.queue.length === 0 && insideCount(v.church.id) < capacityOf(v.church)) {
    v.state = 'inside';
    send(v.ws, { t: 'status', state: 'inside' });
  } else {
    v.state = 'queued';
    r.queue.push(v);
  }
  publishOccupancy(v.church);
}

export function leave(v: Visitor) {
  if (v.state === 'queued') {
    const q = room(v.church.id).queue;
    const i = q.indexOf(v);
    if (i >= 0) q.splice(i, 1);
  }
  v.state = 'outside';
  admitFromQueue(v.church);
  publishOccupancy(v.church);
}

export function disconnect(v: Visitor) {
  room(v.church.id).visitors.delete(v);
  leave(v);
}

/**
 * Put a candle on a free slot of the stand. With `anyStand`, fall back to
 * another stand in the same church when that one is full (used for paid
 * candles, which must be placed somewhere once the money is taken).
 */
export function placeCandle(opts: {
  church: ChurchInfo;
  standId: string;
  size: CandleSize;
  intention: string;
  userId: string | null;
  purchaseId: string | null;
  anyStand?: boolean;
}): Candle | null {
  const burning = candles.burning(opts.church.id);
  const order = [
    ...opts.church.stands.filter((s) => s.id === opts.standId),
    ...(opts.anyStand ? opts.church.stands.filter((s) => s.id !== opts.standId) : []),
  ];
  for (const stand of order) {
    const taken = new Set(burning.filter((c) => c.standId === stand.id).map((c) => c.slot));
    const free = [...Array(STAND_SLOTS).keys()].filter((i) => !taken.has(i));
    if (free.length === 0) continue;
    const now = Date.now();
    const candle: Candle = {
      id: crypto.randomUUID(),
      standId: stand.id,
      slot: free[Math.floor(Math.random() * free.length)],
      size: opts.size,
      intention: opts.intention,
      litAt: now,
      expiresAt: now + CANDLE_SIZES[opts.size].hours * 3_600_000,
    };
    candles.insert(candle, opts.church.id, opts.userId, opts.purchaseId);
    broadcast(opts.church.id, { t: 'candle', candle });
    return candle;
  }
  return null;
}

export const cleanIntention = (s: unknown, max = 120) =>
  typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().slice(0, max) : '';

/** Tell each church's visitors about candles that burned out since the last sweep. */
let lastSweep = Date.now();
export function sweepBurnedOut() {
  const now = Date.now();
  for (const { id, church } of candles.wentOut(lastSweep, now)) {
    if (rooms.has(church)) broadcast(church, { t: 'candleGone', id });
  }
  lastSweep = now;
}

/** Send each room everyone's position. Clients drop their own entry. */
export function publishPositions() {
  for (const [church, r] of rooms) {
    if (r.visitors.size < 2) continue;
    const players: PlayerPos[] = [];
    for (const v of r.visitors) if (v.pos) players.push({ id: v.id, ...v.pos });
    broadcast(church, { t: 'players', players });
  }
}
