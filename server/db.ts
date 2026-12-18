import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { ChurchId } from '../shared/churches.ts';
import type { CandleSize } from '../shared/layout.ts';
import type { Candle, User } from '../shared/protocol.ts';
import { ROOT } from './config.ts';

mkdirSync(join(ROOT, 'data'), { recursive: true });
export const db = new DatabaseSync(join(ROOT, 'data', 'votive.db'));

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  subject TEXT NOT NULL,
  email TEXT,
  name TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE (provider, subject)
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users (id),
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS candles (
  id TEXT PRIMARY KEY,
  stand_id TEXT NOT NULL,
  slot INTEGER NOT NULL,
  size TEXT NOT NULL,
  intention TEXT NOT NULL,
  lit_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS purchases (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users (id),
  church_id TEXT NOT NULL,
  stand_id TEXT NOT NULL,
  size TEXT NOT NULL,
  intention TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  currency TEXT NOT NULL,
  stripe_session_id TEXT,
  -- pending -> fulfilled (candle lit) or refunded (no room left to place it)
  status TEXT NOT NULL,
  candle_id TEXT,
  created_at INTEGER NOT NULL
);
`);

// Columns added after the first prototype; older databases get them here.
function addColumn(table: string, column: string, definition: string) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
  if (!cols.some((c) => c.name === column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
}
addColumn('candles', 'church_id', "TEXT NOT NULL DEFAULT 'notre-dame'");
addColumn('candles', 'user_id', 'TEXT');
addColumn('candles', 'purchase_id', 'TEXT');
db.exec('CREATE INDEX IF NOT EXISTS candles_church_expires ON candles (church_id, expires_at)');
db.exec('CREATE INDEX IF NOT EXISTS candles_user ON candles (user_id)');
db.exec('CREATE INDEX IF NOT EXISTS purchases_user ON purchases (user_id)');

// ---- Users and sessions ----

const selectUserByIdentity = db.prepare(
  'SELECT id, name, email, provider FROM users WHERE provider = ? AND subject = ?',
);
const insertUser = db.prepare(
  'INSERT INTO users (id, provider, subject, email, name, created_at) VALUES (?, ?, ?, ?, ?, ?)',
);
const updateUserEmail = db.prepare('UPDATE users SET email = coalesce(?, email) WHERE id = ?');

export function upsertUser(provider: User['provider'], subject: string, email: string | null, name: string): User {
  const existing = selectUserByIdentity.get(provider, subject) as User | undefined;
  if (existing) {
    updateUserEmail.run(email, existing.id);
    return { ...existing, email: email ?? existing.email };
  }
  const user: User = { id: crypto.randomUUID(), name, email, provider };
  insertUser.run(user.id, provider, subject, email, name, Date.now());
  return user;
}

const insertSession = db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)');
const selectSessionUser = db.prepare(
  `SELECT u.id, u.name, u.email, u.provider FROM sessions s JOIN users u ON u.id = s.user_id
   WHERE s.token_hash = ? AND s.expires_at > ?`,
);
const deleteSession = db.prepare('DELETE FROM sessions WHERE token_hash = ?');

export const sessions = {
  create: (tokenHash: string, userId: string, expiresAt: number) => insertSession.run(tokenHash, userId, expiresAt),
  user: (tokenHash: string) => selectSessionUser.get(tokenHash, Date.now()) as User | undefined,
  delete: (tokenHash: string) => deleteSession.run(tokenHash),
};

// ---- Candles ----

const CANDLE_COLUMNS =
  'id, stand_id AS standId, slot, size, intention, lit_at AS litAt, expires_at AS expiresAt';

const insertCandle = db.prepare(
  `INSERT INTO candles (id, church_id, stand_id, slot, size, intention, lit_at, expires_at, user_id, purchase_id)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
);
const selectBurning = db.prepare(`SELECT ${CANDLE_COLUMNS} FROM candles WHERE church_id = ? AND expires_at > ?`);
// Burned-out candles stay in the table so people can look back on them; this
// finds the ones that went out since the last sweep.
const selectWentOut = db.prepare(
  'SELECT id, church_id AS church FROM candles WHERE expires_at > ? AND expires_at <= ?',
);

export const candles = {
  insert(c: Candle, church: ChurchId, userId: string | null, purchaseId: string | null) {
    insertCandle.run(c.id, church, c.standId, c.slot, c.size, c.intention, c.litAt, c.expiresAt, userId, purchaseId);
  },
  burning: (church: ChurchId) => selectBurning.all(church, Date.now()) as unknown as Candle[],
  wentOut: (since: number, now: number) => selectWentOut.all(since, now) as unknown as { id: string; church: ChurchId }[],
};

// ---- Purchases ----

export interface Purchase {
  id: string;
  userId: string;
  church: ChurchId;
  standId: string;
  size: CandleSize;
  intention: string;
  amountCents: number;
  status: 'pending' | 'fulfilled' | 'refunded';
  stripeSessionId: string | null;
}

const PURCHASE_COLUMNS = `id, user_id AS userId, church_id AS church, stand_id AS standId, size, intention,
  amount_cents AS amountCents, status, stripe_session_id AS stripeSessionId`;

const insertPurchase = db.prepare(
  `INSERT INTO purchases (id, user_id, church_id, stand_id, size, intention, amount_cents, currency, status, created_at)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
);
const setPurchaseSession = db.prepare('UPDATE purchases SET stripe_session_id = ? WHERE id = ?');
const selectPurchase = db.prepare(`SELECT ${PURCHASE_COLUMNS} FROM purchases WHERE id = ?`);
// Only one caller can move a purchase out of 'pending', which makes fulfilment
// safe to attempt from both the webhook and the browser's confirm call.
const claimPurchase = db.prepare("UPDATE purchases SET status = ? WHERE id = ? AND status = 'pending'");
const markRefunded = db.prepare("UPDATE purchases SET status = 'refunded' WHERE id = ?");
const setPurchaseCandle =db.prepare('UPDATE purchases SET candle_id = ? WHERE id = ?');

export const purchases = {
  create(p: Omit<Purchase, 'status' | 'stripeSessionId'>, currency: string) {
    insertPurchase.run(p.id, p.userId, p.church, p.standId, p.size, p.intention, p.amountCents, currency, Date.now());
  },
  setSession: (id: string, sessionId: string) => setPurchaseSession.run(sessionId, id),
  get: (id: string) => selectPurchase.get(id) as Purchase | undefined,
  /** Returns true only for the single caller that won the claim. */
  claim: (id: string) => claimPurchase.run('fulfilled', id).changes === 1,
  markRefunded: (id: string) => markRefunded.run(id),
  setCandle: (id: string, candleId: string) => setPurchaseCandle.run(candleId, id),
};

// ---- A person's own candles ----

// Every free candle they lit, plus every purchase (which may not have a candle yet).
const selectMine = db.prepare(`
  SELECT c.id, c.church_id AS church, c.stand_id AS standId, c.size, c.intention,
         'lit' AS state, c.lit_at AS createdAt, c.lit_at AS litAt, c.expires_at AS expiresAt, 0 AS amountCents
  FROM candles c WHERE c.user_id = ? AND c.purchase_id IS NULL
  UNION ALL
  SELECT p.id, p.church_id, coalesce(c.stand_id, p.stand_id), p.size, p.intention,
         p.status, p.created_at, c.lit_at, c.expires_at, p.amount_cents
  FROM purchases p LEFT JOIN candles c ON c.id = p.candle_id WHERE p.user_id = ?
  ORDER BY createdAt DESC LIMIT 100
`);

export function myCandleRows(userId: string) {
  return selectMine.all(userId, userId) as unknown as {
    id: string;
    church: ChurchId;
    standId: string;
    size: CandleSize;
    intention: string;
    state: 'lit' | 'pending' | 'fulfilled' | 'refunded';
    createdAt: number;
    litAt: number | null;
    expiresAt: number | null;
    amountCents: number;
  }[];
}
