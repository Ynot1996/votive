import { useEffect, useRef, useState } from 'react';
import { churchById } from '../../shared/churches.ts';
import { CANDLE_SIZES, formatPrice } from '../../shared/layout.ts';
import type { MyCandle } from '../../shared/protocol.ts';
import { account, refreshMyCandles, signInDev, signInWithApple, signInWithGoogle, signOut } from '../account.ts';
import { goTo, nav } from '../nav.ts';
import { net } from '../net.ts';
import { useStore } from '../store.ts';
import { formatDuration } from './format.ts';

// Google Identity Services and Sign in with Apple JS are loaded on demand from
// the providers. Only the parts used here are typed.
declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize(opts: { client_id: string; callback: (r: { credential: string }) => void }): void;
          renderButton(el: HTMLElement, opts: Record<string, string | number>): void;
        };
      };
    };
    AppleID?: {
      auth: {
        init(opts: { clientId: string; scope: string; redirectURI: string; usePopup: boolean }): void;
        signIn(): Promise<{
          authorization: { id_token: string };
          user?: { name?: { firstName?: string; lastName?: string } };
        }>;
      };
    };
  }
}

const scripts = new Map<string, Promise<void>>();
function loadScript(src: string) {
  let p = scripts.get(src);
  if (!p) {
    p = new Promise((resolve, reject) => {
      const el = document.createElement('script');
      el.src = src;
      el.async = true;
      el.onload = () => resolve();
      el.onerror = () => reject(new Error(`Couldn't load ${src}`));
      document.head.appendChild(el);
    });
    scripts.set(src, p);
  }
  return p;
}

export function AccountButton() {
  const user = useStore(account, (s) => s.user);
  const loaded = useStore(account, (s) => s.config !== null);
  if (!loaded) return null;
  return user ? (
    <button className="ghost account" onClick={() => account.set({ panel: 'candles' })}>
      <span className="avatar">{user.name.slice(0, 1).toUpperCase()}</span>
      My candles
    </button>
  ) : (
    <button className="ghost account" onClick={() => account.set({ panel: 'signin', error: null })}>
      Sign in
    </button>
  );
}

export function AccountPanels() {
  const panel = useStore(account, (s) => s.panel);
  if (panel === 'signin') return <SignInDialog />;
  if (panel === 'candles') return <MyCandles />;
  return null;
}

function SignInDialog() {
  const config = useStore(account, (s) => s.config);
  const error = useStore(account, (s) => s.error);
  const close = () => account.set({ panel: null });
  const none = config && !config.googleClientId && !config.appleClientId && !config.devLogin;
  return (
    <div className="dialog-backdrop" onClick={close}>
      <div className="dialog panel signin" onClick={(e) => e.stopPropagation()}>
        <h2>Sign in</h2>
        <p className="muted">
          Signing in lets you light a Votive or Pillar candle, and keeps a record of every candle you've lit so you can come back and see it burning.
        </p>
        <div className="providers">
          {config?.googleClientId && <GoogleButton clientId={config.googleClientId} />}
          {config?.appleClientId && <AppleButton clientId={config.appleClientId} />}
          {config?.devLogin && <DevSignIn />}
          {none && <p className="warn">Sign-in isn't set up on this server yet. Add a Google or Apple client ID to .env.</p>}
        </div>
        {error && <p className="warn">{error}</p>}
        <div className="actions">
          <button className="ghost" onClick={close}>
            Not now
          </button>
        </div>
      </div>
    </div>
  );
}

function GoogleButton({ clientId }: { clientId: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let cancelled = false;
    loadScript('https://accounts.google.com/gsi/client').then(() => {
      if (cancelled || !ref.current || !window.google) return;
      window.google.accounts.id.initialize({ client_id: clientId, callback: (r) => void signInWithGoogle(r.credential) });
      window.google.accounts.id.renderButton(ref.current, { theme: 'filled_black', shape: 'pill', size: 'large', text: 'continue_with', width: 280 });
    }, () => account.set({ error: "Couldn't reach Google." }));
    return () => {
      cancelled = true;
    };
  }, [clientId]);
  return <div ref={ref} className="google" />;
}

function AppleButton({ clientId }: { clientId: string }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    loadScript('https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js').then(() => {
      window.AppleID?.auth.init({ clientId, scope: 'name email', redirectURI: location.origin, usePopup: true });
      setReady(true);
    }, () => account.set({ error: "Couldn't reach Apple." }));
  }, [clientId]);
  const click = async () => {
    try {
      const res = await window.AppleID!.auth.signIn();
      const n = res.user?.name;
      const name = n ? [n.firstName, n.lastName].filter(Boolean).join(' ') : null;
      await signInWithApple(res.authorization.id_token, name);
    } catch {
      // The person closed Apple's popup; nothing to do.
    }
  };
  return (
    <button className="apple" disabled={!ready} onClick={click}>
      Continue with Apple
    </button>
  );
}

function DevSignIn() {
  const [name, setName] = useState('');
  return (
    <form
      className="dev-signin"
      onSubmit={(e) => {
        e.preventDefault();
        void signInDev(name);
      }}
    >
      <span className="eyebrow">Development only</span>
      <div className="row">
        <input value={name} placeholder="Any name" maxLength={40} onChange={(e) => setName(e.target.value)} />
        <button className="primary" type="submit" disabled={!name.trim()}>
          Sign in
        </button>
      </div>
    </form>
  );
}

const STATUS_LABEL: Record<MyCandle['status'], string> = {
  paying: 'Awaiting payment',
  burning: 'Burning',
  'burned out': 'Burned out',
  refunded: 'Refunded',
};

function MyCandles() {
  const user = useStore(account, (s) => s.user);
  const candles = useStore(account, (s) => s.myCandles);
  const lastLit = useStore(net, (s) => s.lastLit);
  const here = useStore(nav, (s) => s.church);
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    void refreshMyCandles();
    const id = setInterval(() => {
      setNow(Date.now());
      void refreshMyCandles();
    }, 30_000);
    return () => clearInterval(id);
  }, [lastLit]);

  if (!user) return null;
  const close = () => account.set({ panel: null });
  const burning = candles?.filter((c) => c.status === 'burning').length ?? 0;

  return (
    <div className="drawer-backdrop" onClick={close}>
      <aside className="drawer panel" onClick={(e) => e.stopPropagation()}>
        <button className="close" aria-label="Close" onClick={close}>
          ×
        </button>
        <span className="eyebrow">Signed in as {user.name}</span>
        <h2>My candles</h2>
        <p className="muted">{candles === null ? 'Loading…' : candles.length === 0 ? "You haven't lit a candle yet." : `${burning} burning now.`}</p>
        <ul className="my-candles">
          {candles?.map((c) => {
            const church = churchById(c.church);
            const stand = church?.stands.find((s) => s.id === c.standId);
            const left = c.expiresAt ? c.expiresAt - now : 0;
            const pct = c.litAt && c.expiresAt ? Math.max(0, Math.min(1, left / (c.expiresAt - c.litAt))) : 0;
            return (
              <li key={c.id} className={`my-candle ${c.status.replace(' ', '-')}`}>
                <div className="my-candle-head">
                  <span className={`swatch ${c.size}`} />
                  <strong>{CANDLE_SIZES[c.size].label}</strong>
                  <span className="badge">{STATUS_LABEL[c.status]}</span>
                </div>
                <p className="intention-small">{c.intention ? `“${c.intention}”` : 'A silent intention.'}</p>
                <p className="muted small">
                  {stand?.name ?? 'A stand'} · {church?.name}
                  {c.amountCents > 0 && ` · ${formatPrice(c.amountCents)}`}
                </p>
                {c.status === 'burning' && (
                  <>
                    <div className="meter" aria-label={`${Math.round(pct * 100)}% left`}>
                      <span style={{ width: `${pct * 100}%` }} />
                    </div>
                    <p className="muted small">{formatDuration(left)} left</p>
                  </>
                )}
                {c.status === 'burned out' && c.expiresAt && <p className="muted small">Went out {formatDuration(now - c.expiresAt)} ago</p>}
                {c.status === 'burning' && c.church !== here && (
                  <button
                    className="link"
                    onClick={() => {
                      close();
                      goTo(c.church);
                    }}
                  >
                    Visit {church?.name}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        <div className="actions">
          <button className="ghost" onClick={() => void signOut()}>
            Sign out
          </button>
        </div>
      </aside>
    </div>
  );
}
