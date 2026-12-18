import type { IncomingMessage, ServerResponse } from 'node:http';
import type { MyCandle, PublicConfig, SessionInfo, User } from '../shared/protocol.ts';
import { currentUser, devUser, endSession, issueTicket, startSession, verifyApple, verifyGoogle } from './auth.ts';
import { APPLE_CLIENT_ID, DEV_LOGIN, GOOGLE_CLIENT_ID, STRIPE_PUBLISHABLE_KEY } from './config.ts';
import { myCandleRows } from './db.ts';
import { confirmCheckout, createCheckout, handleWebhook, HttpError, paymentsEnabled } from './payments.ts';

const BODY_LIMIT = 16_384;

function readBody(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size > BODY_LIMIT) {
        reject(new HttpError(413, 'Request too large.'));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  // Requiring JSON means a plain HTML form on another site can't post here with our cookie.
  if (!req.headers['content-type']?.startsWith('application/json')) throw new HttpError(415, 'Expected JSON.');
  try {
    const value = JSON.parse((await readBody(req)).toString('utf8'));
    return value && typeof value === 'object' ? value : {};
  } catch (e) {
    throw e instanceof HttpError ? e : new HttpError(400, 'Invalid JSON.');
  }
}

function json(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(body));
}

function requireUser(req: IncomingMessage): User {
  const user = currentUser(req);
  if (!user) throw new HttpError(401, 'Please sign in first.');
  return user;
}

function session(user: User | null): SessionInfo {
  return { user, ticket: user ? issueTicket(user) : null };
}

function myCandles(user: User): MyCandle[] {
  const now = Date.now();
  // A checkout left open for a day has expired at Stripe; there's nothing more to show for it.
  const rows = myCandleRows(user.id).filter((r) => r.state !== 'pending' || now - r.createdAt < 86_400_000);
  return rows.map((r) => ({
    id: r.id,
    church: r.church,
    standId: r.standId,
    size: r.size,
    intention: r.intention,
    status:
      r.state === 'pending' ? 'paying'
      : r.state === 'refunded' ? 'refunded'
      : r.expiresAt !== null && r.expiresAt > now ? 'burning'
      : 'burned out',
    createdAt: r.createdAt,
    litAt: r.litAt,
    expiresAt: r.expiresAt,
    amountCents: r.amountCents,
  }));
}

type Handler = (req: IncomingMessage, res: ServerResponse) => Promise<void> | void;

const routes: Record<string, Handler> = {
  'GET /api/config': (_req, res) => {
    const config: PublicConfig = {
      googleClientId: GOOGLE_CLIENT_ID,
      appleClientId: APPLE_CLIENT_ID,
      devLogin: DEV_LOGIN,
      stripePublishableKey: paymentsEnabled ? STRIPE_PUBLISHABLE_KEY : null,
    };
    json(res, 200, config);
  },
  'GET /api/session': (req, res) => json(res, 200, session(currentUser(req))),

  'POST /api/auth/google': async (req, res) => {
    const { credential } = await readJson(req);
    const user = await verifyGoogle(String(credential ?? '')).catch(() => {
      throw new HttpError(401, 'Google sign-in failed.');
    });
    startSession(res, user);
    json(res, 200, session(user));
  },
  'POST /api/auth/apple': async (req, res) => {
    const { idToken, name } = await readJson(req);
    const user = await verifyApple(String(idToken ?? ''), typeof name === 'string' ? name : null).catch(() => {
      throw new HttpError(401, 'Sign in with Apple failed.');
    });
    startSession(res, user);
    json(res, 200, session(user));
  },
  'POST /api/auth/dev': async (req, res) => {
    if (!DEV_LOGIN) throw new HttpError(404, 'Not found.');
    const { name } = await readJson(req);
    const user = devUser(String(name ?? ''));
    startSession(res, user);
    json(res, 200, session(user));
  },
  'POST /api/auth/logout': (req, res) => {
    endSession(req, res);
    json(res, 200, session(null));
  },

  'GET /api/me/candles': (req, res) => json(res, 200, { candles: myCandles(requireUser(req)) }),

  'POST /api/checkout': async (req, res) => {
    const user = requireUser(req);
    json(res, 200, await createCheckout(user, await readJson(req)));
  },
  'POST /api/checkout/confirm': async (req, res) => {
    const user = requireUser(req);
    const { purchaseId } = await readJson(req);
    json(res, 200, await confirmCheckout(user, purchaseId));
  },
  'POST /api/stripe/webhook': async (req, res) => {
    const sig = req.headers['stripe-signature'];
    await handleWebhook(await readBody(req), Array.isArray(sig) ? sig[0] : sig);
    json(res, 200, { received: true });
  },
};

/** Handles /api requests; returns false for anything else. */
export async function handleApi(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
  const path = new URL(req.url ?? '/', 'http://localhost').pathname;
  if (!path.startsWith('/api/')) return false;
  const route = routes[`${req.method} ${path}`];
  try {
    if (!route) throw new HttpError(404, 'Not found.');
    await route(req, res);
  } catch (e) {
    if (e instanceof HttpError) json(res, e.status, { error: e.message });
    else {
      console.error(e);
      json(res, 500, { error: 'Something went wrong.' });
    }
  }
  return true;
}
