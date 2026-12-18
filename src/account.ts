import type { MyCandle, PublicConfig, SessionInfo, User } from '../shared/protocol.ts';
import { sendAuth } from './net.ts';
import { createStore } from './store.ts';

/** POST JSON (or GET without a body) to our API; throws the server's error message on failure. */
export async function api<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: 'same-origin',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
  return data as T;
}

export interface AccountState {
  config: PublicConfig | null;
  user: User | null;
  /** Which account panel is open, if any. */
  panel: 'signin' | 'candles' | null;
  myCandles: MyCandle[] | null;
  error: string | null;
}

export const account = createStore<AccountState>({ config: null, user: null, panel: null, myCandles: null, error: null });

function applySession(s: SessionInfo) {
  account.set({ user: s.user, myCandles: null });
  sendAuth(s.ticket);
}

export async function loadAccount() {
  const [config, session] = await Promise.all([api<PublicConfig>('/api/config'), api<SessionInfo>('/api/session')]);
  account.set({ config, user: session.user });
}

async function signIn(path: string, body: unknown) {
  try {
    applySession(await api<SessionInfo>(path, body));
    account.set({ panel: null, error: null });
  } catch (e) {
    account.set({ error: (e as Error).message });
  }
}

export const signInWithGoogle = (credential: string) => signIn('/api/auth/google', { credential });
export const signInWithApple = (idToken: string, name: string | null) => signIn('/api/auth/apple', { idToken, name });
export const signInDev = (name: string) => signIn('/api/auth/dev', { name });

export async function signOut() {
  applySession(await api<SessionInfo>('/api/auth/logout', {}));
  account.set({ panel: null });
}

export async function refreshMyCandles() {
  if (!account.get().user) return;
  try {
    const { candles } = await api<{ candles: MyCandle[] }>('/api/me/candles');
    account.set({ myCandles: candles });
  } catch (e) {
    account.set({ error: (e as Error).message });
  }
}
