import http from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { WebSocketServer } from 'ws';
import { CANDLE_SIZES } from '../shared/layout.ts';
import { churchById, DEFAULT_CHURCH } from '../shared/churches.ts';
import type { ClientMessage } from '../shared/protocol.ts';
import { handleApi } from './api.ts';
import { currentUser, redeemTicket } from './auth.ts';
import { CAPACITY_OVERRIDE, DEV_LOGIN, PORT, ROOT } from './config.ts';
import { paymentsEnabled } from './payments.ts';
import {
  allVisitors,
  cleanIntention,
  disconnect,
  enter,
  join as joinRoom,
  leave,
  placeCandle,
  publishPositions,
  send,
  sweepBurnedOut,
  type Visitor,
} from './rooms.ts';

const LIGHT_COOLDOWN_MS = 10_000;
const MOVE_INTERVAL_MS = 50;
const POSITIONS_EVERY_MS = 150;
/** Positions are only accepted within this distance of the origin, in metres. */
const WORLD_LIMIT = 500;
const distDir = join(ROOT, 'dist');

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json',
};

// Serves /api, plus the production build; in development Vite serves the client and proxies /api and /ws here.
const server = http.createServer(async (req, res) => {
  if (await handleApi(req, res)) return;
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

function light(v: Visitor, msg: Extract<ClientMessage, { t: 'light' }>) {
  if (v.state !== 'inside') {
    return send(v.ws, { t: 'error', message: 'You need to be inside to light a candle.' });
  }
  const spec = Object.hasOwn(CANDLE_SIZES, msg.size) ? CANDLE_SIZES[msg.size] : undefined;
  if (!spec || !v.church.stands.some((s) => s.id === msg.standId)) {
    return send(v.ws, { t: 'error', message: 'That candle stand does not exist.' });
  }
  if (spec.priceCents > 0) {
    return send(v.ws, { t: 'error', message: `A ${spec.label.toLowerCase()} needs to be paid for first.` });
  }
  const now = Date.now();
  if (now - v.lastLightAt < LIGHT_COOLDOWN_MS) {
    return send(v.ws, { t: 'error', message: 'Please take a moment before lighting another candle.' });
  }
  const candle = placeCandle({
    church: v.church,
    standId: msg.standId,
    size: msg.size,
    intention: cleanIntention(msg.intention),
    userId: v.userId,
    purchaseId: null,
  });
  if (!candle) return send(v.ws, { t: 'error', message: 'This stand is full. Try another one.' });
  v.lastLightAt = now;
  send(v.ws, { t: 'lit', candle });
}

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4096 });

wss.on('connection', (ws, req) => {
  const church = churchById(new URL(req.url ?? '/', 'http://localhost').searchParams.get('church')) ?? churchById(DEFAULT_CHURCH)!;
  const v: Visitor = { id: crypto.randomUUID().slice(0, 8), ws, church, pos: null, lastMoveAt: 0, state: 'outside', userId: currentUser(req)?.id ?? null, lastLightAt: 0, alive: true };
  joinRoom(v);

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
        return enter(v);
      case 'leave':
        if (v.state === 'outside') return;
        leave(v);
        send(ws, { t: 'status', state: 'outside' });
        return;
      case 'light':
        return light(v, msg);
      case 'move': {
        const now = Date.now();
        if (now - v.lastMoveAt < MOVE_INTERVAL_MS) return;
        const ok = [msg.x, msg.z, msg.yaw].every((n) => typeof n === 'number' && Number.isFinite(n));
        if (!ok || Math.abs(msg.x) > WORLD_LIMIT || Math.abs(msg.z) > WORLD_LIMIT) return;
        v.lastMoveAt = now;
        v.pos = { x: msg.x, z: msg.z, yaw: msg.yaw, seated: msg.seated === true };
        return;
      }
      case 'auth':
        v.userId = typeof msg.ticket === 'string' ? redeemTicket(msg.ticket) : null;
        return;
    }
  });
  ws.on('close', () => disconnect(v));
});

// Drop connections that stop answering pings, so they don't hold a place inside.
setInterval(() => {
  for (const v of allVisitors()) {
    if (!v.alive) {
      v.ws.terminate();
      continue;
    }
    v.alive = false;
    v.ws.ping();
  }
}, 30_000);

setInterval(sweepBurnedOut, 30_000);
setInterval(publishPositions, POSITIONS_EVERY_MS);

server.listen(PORT, () => {
  console.log(`Votive server on http://localhost:${PORT}`);
  if (CAPACITY_OVERRIDE) console.log(`  capacity overridden to ${CAPACITY_OVERRIDE} in every church`);
  if (DEV_LOGIN) console.log('  dev sign-in is ON (local development only)');
  if (!paymentsEnabled) console.log('  Stripe is not configured: paid candles are disabled');
});
