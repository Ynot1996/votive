import http from 'node:http';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { WebSocket, WebSocketServer } from 'ws';
import { CANDLE_SIZES, STANDS, STAND_SLOTS } from '../shared/layout.ts';
import type { Candle, ClientMessage, ServerMessage, VisitState } from '../shared/protocol.ts';

const PORT = Number(process.env.PORT ?? 8787);
// How many visitors may be inside the cathedral at once; everyone else queues on the square.
const CAPACITY = Math.max(1, Number(process.env.CAPACITY ?? 50));
const LIGHT_COOLDOWN_MS = 10_000;
const INTENTION_MAX = 120;

const root = fileURLToPath(new URL('..', import.meta.url));
const distDir = join(root, 'dist');
mkdirSync(join(root, 'data'), { recursive: true });

const db = new DatabaseSync(join(root, 'data', 'votive.db'));
db.exec(`CREATE TABLE IF NOT EXISTS candles (
  id TEXT PRIMARY KEY,
  stand_id TEXT NOT NULL,
  slot INTEGER NOT NULL,
  size TEXT NOT NULL,
  intention TEXT NOT NULL,
  lit_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
)`);
db.exec('CREATE INDEX IF NOT EXISTS candles_expires ON candles (expires_at)');

const insertCandle = db.prepare(
  'INSERT INTO candles (id, stand_id, slot, size, intention, lit_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
);
const selectBurning = db.prepare(
  'SELECT id, stand_id AS standId, slot, size, intention, lit_at AS litAt, expires_at AS expiresAt FROM candles WHERE expires_at > ?',
);
const selectBurnedOut = db.prepare('SELECT id FROM candles WHERE expires_at <= ?');
const deleteBurnedOut = db.prepare('DELETE FROM candles WHERE expires_at <= ?');

function burningCandles(): Candle[] {
  return selectBurning.all(Date.now()) as unknown as Candle[];
}

interface Visitor {
  ws: WebSocket;
  state: VisitState;
  lastLightAt: number;
  alive: boolean;
}

const visitors = new Map<WebSocket, Visitor>();
const queue: Visitor[] = [];

function insideCount(): number {
  let n = 0;
  for (const v of visitors.values()) if (v.state === 'inside') n++;
  return n;
}

function send(ws: WebSocket, msg: ServerMessage) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
}

function broadcast(msg: ServerMessage) {
  const data = JSON.stringify(msg);
  for (const ws of visitors.keys()) if (ws.readyState === WebSocket.OPEN) ws.send(data);
}

function admitFromQueue() {
  let inside = insideCount();
  while (inside < CAPACITY && queue.length > 0) {
    const v = queue.shift()!;
    v.state = 'inside';
    inside++;
    send(v.ws, { t: 'status', state: 'inside' });
  }
}

function publishOccupancy() {
  broadcast({ t: 'occupancy', inside: insideCount(), capacity: CAPACITY, queued: queue.length });
  queue.forEach((v, i) => send(v.ws, { t: 'status', state: 'queued', position: i + 1 }));
}

function leave(v: Visitor) {
  if (v.state === 'queued') {
    const i = queue.indexOf(v);
    if (i >= 0) queue.splice(i, 1);
  }
  v.state = 'outside';
  admitFromQueue();
  publishOccupancy();
}

function light(v: Visitor, msg: Extract<ClientMessage, { t: 'light' }>) {
  if (v.state !== 'inside') {
    return send(v.ws, { t: 'error', message: 'You need to be inside the cathedral to light a candle.' });
  }
  const now = Date.now();
  if (now - v.lastLightAt < LIGHT_COOLDOWN_MS) {
    return send(v.ws, { t: 'error', message: 'Please take a moment before lighting another candle.' });
  }
  const spec = Object.hasOwn(CANDLE_SIZES, msg.size) ? CANDLE_SIZES[msg.size] : undefined;
  const stand = STANDS.find((s) => s.id === msg.standId);
  if (!spec || !stand) return send(v.ws, { t: 'error', message: 'That candle stand does not exist.' });

  const taken = new Set(burningCandles().filter((c) => c.standId === stand.id).map((c) => c.slot));
  const free: number[] = [];
  for (let i = 0; i < STAND_SLOTS; i++) if (!taken.has(i)) free.push(i);
  if (free.length === 0) {
    return send(v.ws, { t: 'error', message: 'This stand is full. Try another chapel.' });
  }

  const intention =
    typeof msg.intention === 'string' ? msg.intention.replace(/\s+/g, ' ').trim().slice(0, INTENTION_MAX) : '';
  const candle: Candle = {
    id: randomUUID(),
    standId: stand.id,
    slot: free[Math.floor(Math.random() * free.length)],
    size: msg.size,
    intention,
    litAt: now,
    expiresAt: now + spec.hours * 3_600_000,
  };
  insertCandle.run(candle.id, candle.standId, candle.slot, candle.size, candle.intention, candle.litAt, candle.expiresAt);
  v.lastLightAt = now;
  broadcast({ t: 'candle', candle });
  send(v.ws, { t: 'lit', candle });
}

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json',
};

// Serves the production build; in development Vite serves the client and proxies /ws here.
const server = http.createServer((req, res) => {
  if (!existsSync(distDir)) {
    res.writeHead(404).end('No build found. Use `npm run dev`, or `npm run build` first.');
    return;
  }
  const url = new URL(req.url ?? '/', 'http://localhost');
  let file = normalize(join(distDir, decodeURIComponent(url.pathname)));
  if (!file.startsWith(distDir) || !existsSync(file) || statSync(file).isDirectory()) {
    file = join(distDir, 'index.html');
  }
  res.writeHead(200, { 'Content-Type': MIME[extname(file)] ?? 'application/octet-stream' });
  res.end(readFileSync(file));
});

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4096 });

wss.on('connection', (ws) => {
  const v: Visitor = { ws, state: 'outside', lastLightAt: 0, alive: true };
  visitors.set(ws, v);
  send(ws, { t: 'welcome', serverNow: Date.now(), capacity: CAPACITY, candles: burningCandles() });
  send(ws, { t: 'status', state: 'outside' });
  publishOccupancy();

  ws.on('pong', () => (v.alive = true));
  ws.on('message', (raw) => {
    let msg: ClientMessage;
    try {
      msg = JSON.parse(String(raw));
    } catch {
      return;
    }
    switch (msg.t) {
      case 'enter':
        if (v.state !== 'outside') return;
        if (queue.length === 0 && insideCount() < CAPACITY) {
          v.state = 'inside';
          send(ws, { t: 'status', state: 'inside' });
        } else {
          v.state = 'queued';
          queue.push(v);
        }
        publishOccupancy();
        return;
      case 'leave':
        if (v.state === 'outside') return;
        leave(v);
        send(ws, { t: 'status', state: 'outside' });
        return;
      case 'light':
        return light(v, msg);
    }
  });
  ws.on('close', () => {
    visitors.delete(ws);
    leave(v);
  });
});

setInterval(() => {
  for (const v of visitors.values()) {
    if (!v.alive) {
      v.ws.terminate();
      continue;
    }
    v.alive = false;
    v.ws.ping();
  }
}, 30_000);

setInterval(() => {
  const now = Date.now();
  const gone = selectBurnedOut.all(now) as unknown as { id: string }[];
  if (gone.length === 0) return;
  deleteBurnedOut.run(now);
  for (const { id } of gone) broadcast({ t: 'candleGone', id });
}, 30_000);

server.listen(PORT, () => {
  console.log(`Votive server on http://localhost:${PORT} (capacity ${CAPACITY})`);
});
