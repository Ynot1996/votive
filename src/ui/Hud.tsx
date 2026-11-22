import { useEffect, useState, type ReactNode } from 'react';
import { CANDLE_SIZES, CANDLE_SIZE_KEYS, formatPrice, type CandleSize } from '../../shared/layout.ts';
import { account, refreshMyCandles } from '../account.ts';
import { setMuted, sound } from '../audio.ts';
import type { ChurchWorld } from '../churches/types.ts';
import { goTo } from '../nav.ts';
import { enterCathedral, leaveCathedral, lightCandle, net, serverNow } from '../net.ts';
import { isTouch, player, teleport, ui } from '../player.ts';
import { useStore } from '../store.ts';
import { cafeById } from '../town/cafes.ts';
import { remaining } from '../world/Stands.tsx';
import { AccountButton, AccountPanels } from './Account.tsx';
import { CheckoutDialog, startCheckout } from './Checkout.tsx';
import { CookingDialog } from './Cooking.tsx';
import { formatDuration } from './format.ts';
import { TouchControls } from './TouchControls.tsx';

/** How long an admitted visitor has to walk through the doors before the place goes to the next in line. */
const ADMIT_WINDOW_S = 90;

export function Hud({ world }: { world: ChurchWorld }) {
  return (
    <div className="hud">
      <TopBar world={world} />
      <StatusBar world={world} />
      <LightDialog world={world} />
      <CandleCard world={world} />
      <Toasts />
      <Controls />
      {isTouch && <TouchControls />}
      <AccountPanels />
      <CheckoutDialog />
      <CookingDialog />
    </div>
  );
}

function TopBar({ world }: { world: ChurchWorld }) {
  const { connected, inside, capacity, queued } = useStore(net, (s) => s);
  const muted = useStore(sound, (s) => s.muted);
  return (
    <header className="topbar">
      <div className="panel topbar-main">
        <button className="brand" onClick={() => goTo(null)} title="Choose another church">
          Votive
        </button>
        <span className="divider" />
        <span className="church-name">{world.info.name}</span>
        <span className="divider" />
        {connected ? (
          <span className="occupancy">
            <span className={inside >= capacity ? 'dot full' : 'dot'} />
            {inside} / {capacity} inside
            {queued > 0 && <span className="muted"> · {queued} waiting</span>}
          </span>
        ) : (
          <span className="muted">Connecting…</span>
        )}
      </div>
      <div className="panel topbar-side">
        <button className="ghost icon" onClick={() => setMuted(!muted)} aria-label={muted ? 'Turn sound on' : 'Mute'} title={muted ? 'Turn sound on' : 'Mute'}>
          {muted ? '🔇' : '🔊'}
        </button>
        <AccountButton />
      </div>
    </header>
  );
}

function useAdmitCountdown() {
  const admittedAt = useStore(net, (s) => s.admittedAt);
  const zone = useStore(player, (s) => s.zone);
  const [left, setLeft] = useState(ADMIT_WINDOW_S);
  useEffect(() => {
    if (admittedAt === null || zone === 'inside') return;
    const tick = () => {
      const s = Math.ceil(ADMIT_WINDOW_S - (Date.now() - admittedAt) / 1000);
      setLeft(s);
      if (s <= 0) leaveCathedral();
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [admittedAt, zone]);
  return left;
}

function StatusBar({ world }: { world: ChurchWorld }) {
  const { connected, state, position } = useStore(net, (s) => s);
  const { zone, seat, nearStandId, nearSpotId } = useStore(player, (s) => s);
  const countdown = useAdmitCountdown();
  if (!connected) return null;
  // In the town, the place you walk into is its chapel.
  const isTown = Boolean(world.spots);
  const name = isTown ? 'the chapel' : world.info.name;
  const cafe = cafeById(nearSpotId);

  let body: ReactNode;
  if (state === 'queued') {
    body = (
      <>
        <p>
          You are <strong>#{position}</strong> in line. {name[0].toUpperCase() + name.slice(1)} is full; please wait outside.
        </p>
        <button className="ghost" onClick={leaveCathedral}>
          Leave the queue
        </button>
      </>
    );
  } else if (state === 'inside' && zone !== 'inside') {
    body = <p>The doors are open for you. Walk through ({Math.max(0, countdown)}s).</p>;
  } else if (state === 'outside' && cafe) {
    body = (
      <button className="primary" onClick={() => ui.set({ cafeId: cafe.id })}>
        Cook at {cafe.name}
      </button>
    );
  } else if (state === 'outside' && zone === 'portal') {
    body = (
      <button className="primary" onClick={enterCathedral}>
        Enter {name}
      </button>
    );
  } else if (state === 'outside') {
    body = isTown ? <p>Visit a café counter to cook, or walk up the street to the chapel.</p> : <p>Walk up to the door of {name}.</p>;
  } else if (seat) {
    body = <p>You are seated. Move to stand up.</p>;
  } else if (nearStandId) {
    body = <p>{isTouch ? 'Tap' : 'Click'} the candle stand to light a candle.</p>;
  } else {
    body = <p>Find a candle stand to light a candle.{world.pews.length > 0 && ` ${isTouch ? 'Tap' : 'Click'} a pew to sit.`}</p>;
  }
  return <div className="status panel">{body}</div>;
}

function LightDialog({ world }: { world: ChurchWorld }) {
  const standId = useStore(ui, (s) => s.standId);
  const nearStandId = useStore(player, (s) => s.nearStandId);
  const insideState = useStore(net, (s) => s.state === 'inside');
  const user = useStore(account, (s) => s.user);
  const paymentsOn = useStore(account, (s) => Boolean(s.config?.stripePublishableKey));
  const [size, setSize] = useState<CandleSize>('small');
  const [intention, setIntention] = useState('');
  const stand = world.info.stands.find((s) => s.id === standId);
  if (!stand) return null;

  const close = () => ui.set({ standId: null });
  const tooFar = nearStandId !== stand.id;
  const spec = CANDLE_SIZES[size];
  const paid = spec.priceCents > 0;
  const needsSignIn = paid && !user;
  const blocked = tooFar || !insideState || (paid && !paymentsOn);

  const submit = () => {
    if (needsSignIn) return account.set({ panel: 'signin', error: null });
    if (paid) void startCheckout({ church: world.info.id, standId: stand.id, size, intention });
    else lightCandle(stand.id, size, intention);
    setIntention('');
    close();
  };

  return (
    <div className="dialog-backdrop" onClick={close}>
      <form
        className="dialog panel"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <h2>{stand.name}</h2>
        <p className="muted">Choose a candle. Once lit, it burns down on its own and can't be relit.</p>
        <div className="sizes">
          {CANDLE_SIZE_KEYS.map((key) => {
            const s = CANDLE_SIZES[key];
            return (
              <label key={key} className={size === key ? 'size selected' : 'size'}>
                <input type="radio" name="size" value={key} checked={size === key} onChange={() => setSize(key)} />
                <span className={`swatch ${key}`} />
                <strong>{s.label}</strong>
                <span className="price">{formatPrice(s.priceCents)}</span>
                <span className="muted">{s.blurb}</span>
              </label>
            );
          })}
        </div>
        <label className="field">
          <span>Your intention (optional, visible to others)</span>
          <textarea
            maxLength={120}
            rows={2}
            value={intention}
            placeholder="For my grandmother's recovery…"
            onChange={(e) => setIntention(e.target.value)}
          />
        </label>
        {tooFar && <p className="warn">Walk up to the stand to light a candle.</p>}
        {!insideState && <p className="warn">You need to be inside the church.</p>}
        {paid && !paymentsOn && <p className="warn">Paid candles aren't available on this server yet.</p>}
        {needsSignIn && !blocked && <p className="muted">Sign in to light a {spec.label.toLowerCase()}, so you can follow it as it burns.</p>}
        <div className="actions">
          <button type="button" className="ghost" onClick={close}>
            Cancel
          </button>
          <button type="submit" className="primary" disabled={blocked}>
            {needsSignIn ? 'Sign in to continue' : paid ? `Continue to payment · ${formatPrice(spec.priceCents)}` : 'Light the candle'}
          </button>
        </div>
      </form>
    </div>
  );
}

function CandleCard({ world }: { world: ChurchWorld }) {
  const candleId = useStore(ui, (s) => s.candleId);
  const candle = useStore(net, (s) => (candleId ? s.candles[candleId] : undefined));
  if (!candle) return null;
  const now = serverNow();
  const stand = world.info.stands.find((s) => s.id === candle.standId);
  return (
    <aside className="card panel">
      <button className="close" aria-label="Close" onClick={() => ui.set({ candleId: null })}>
        ×
      </button>
      <span className="eyebrow">
        {CANDLE_SIZES[candle.size].label} · {stand?.name}
      </span>
      <p className="intention">{candle.intention ? `“${candle.intention}”` : 'A silent intention.'}</p>
      <p className="muted">
        Lit {formatDuration(now - candle.litAt)} ago · {formatDuration(candle.expiresAt - now)} left (
        {Math.round(remaining(candle, now) * 100)}%)
      </p>
    </aside>
  );
}

function Toasts() {
  const { error, lastLit } = useStore(net, (s) => s);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    if (!lastLit) return;
    const spec = CANDLE_SIZES[lastLit.size];
    setMsg(`Your ${spec.label.toLowerCase()} is burning. It will last about ${spec.hours} hours.`);
    net.set({ lastLit: null });
    void refreshMyCandles();
  }, [lastLit]);
  useEffect(() => {
    if (!error) return;
    setMsg(error);
    net.set({ error: null });
  }, [error]);
  useEffect(() => {
    if (!msg) return;
    const id = setTimeout(() => setMsg(null), 4500);
    return () => clearTimeout(id);
  }, [msg]);
  return msg ? <div className="toast panel">{msg}</div> : null;
}

function Controls() {
  const zone = useStore(player, (s) => s.zone);
  return (
    <div className="controls muted">
      {isTouch ? 'Joystick to walk, push it all the way to hurry · drag to look' : 'W A S D move · ← → turn · drag to look · Shift to walk faster'}
      {zone !== 'square' && zone !== 'portal' && (
        <button className="link" onClick={() => (teleport.to = { x: 0, z: 4 })}>
          Back to the entrance
        </button>
      )}
    </div>
  );
}
