import type { IncomingMessage, ServerResponse } from 'node:http';
import { createHash, randomBytes } from 'node:crypto';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import type { User } from '../shared/protocol.ts';
import { APPLE_CLIENT_ID, GOOGLE_CLIENT_ID, PRODUCTION } from './config.ts';
import { sessions, upsertUser } from './db.ts';

const COOKIE = 'votive_session';
const SESSION_DAYS = 30;
const TICKET_MS = 60_000;

// The browser only ever holds the raw token (in an HttpOnly cookie); the
// database stores its hash, so a leaked database can't be used to sign in.
const hash = (token: string) => createHash('sha256').update(token).digest('hex');

function readCookie(req: IncomingMessage, name: string): string | null {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

export function currentUser(req: IncomingMessage): User | null {
  const token = readCookie(req, COOKIE);
  return token ? (sessions.user(hash(token)) ?? null) : null;
}

export function startSession(res: ServerResponse, user: User) {
  const token = randomBytes(32).toString('base64url');
  const maxAge = SESSION_DAYS * 86_400;
  sessions.create(hash(token), user.id, Date.now() + maxAge * 1000);
  res.setHeader(
    'Set-Cookie',
    `${COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${PRODUCTION ? '; Secure' : ''}`,
  );
}

export function endSession(req: IncomingMessage, res: ServerResponse) {
  const token = readCookie(req, COOKIE);
  if (token) sessions.delete(hash(token));
  res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`);
}

// ---- WebSocket tickets ----
// A WebSocket reads the cookie once, when it connects. Signing in later happens
// over HTTP, so the page asks for a ticket and hands it to its open socket.

const tickets = new Map<string, { userId: string; expires: number }>();

export function issueTicket(user: User): string {
  const ticket = randomBytes(18).toString('base64url');
  tickets.set(ticket, { userId: user.id, expires: Date.now() + TICKET_MS });
  return ticket;
}

export function redeemTicket(ticket: string): string | null {
  const t = tickets.get(ticket);
  tickets.delete(ticket);
  return t && t.expires > Date.now() ? t.userId : null;
}

setInterval(() => {
  const now = Date.now();
  for (const [k, t] of tickets) if (t.expires <= now) tickets.delete(k);
}, TICKET_MS).unref();

// ---- Identity providers ----
// Google and Apple both hand the browser a signed ID token (a JWT). We check
// its signature against the provider's published keys, that it was issued for
// our app (audience), and that it hasn't expired; then we trust its `sub`.

const googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
const appleKeys = createRemoteJWKSet(new URL('https://appleid.apple.com/auth/keys'));

export async function verifyGoogle(credential: string): Promise<User> {
  if (!GOOGLE_CLIENT_ID) throw new Error('Google sign-in is not configured.');
  const { payload } = await jwtVerify(credential, googleKeys, {
    issuer: ['https://accounts.google.com', 'accounts.google.com'],
    audience: GOOGLE_CLIENT_ID,
  });
  const email = payload.email_verified ? String(payload.email) : null;
  const name = typeof payload.name === 'string' ? payload.name : (email?.split('@')[0] ?? 'Visitor');
  return upsertUser('google', String(payload.sub), email, name);
}

/** Apple sends the person's name only on their first sign-in, outside the token. */
export async function verifyApple(idToken: string, firstSignInName: string | null): Promise<User> {
  if (!APPLE_CLIENT_ID) throw new Error('Sign in with Apple is not configured.');
  const { payload } = await jwtVerify(idToken, appleKeys, {
    issuer: 'https://appleid.apple.com',
    audience: APPLE_CLIENT_ID,
  });
  const email = typeof payload.email === 'string' ? payload.email : null;
  const name = firstSignInName?.trim().slice(0, 60) || email?.split('@')[0] || 'Visitor';
  return upsertUser('apple', String(payload.sub), email, name);
}

export function devUser(name: string): User {
  const clean = name.replace(/\s+/g, ' ').trim().slice(0, 40) || 'Visitor';
  return upsertUser('dev', clean.toLowerCase(), null, clean);
}
