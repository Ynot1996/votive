import { useEffect, useState, type ReactNode } from 'react';
import { CANDLE_SIZES, CANDLE_SIZE_KEYS, STANDS, type CandleSize } from '../../shared/layout.ts';
import { enterCathedral, leaveCathedral, lightCandle, net, serverNow } from '../net.ts';
import { player, teleport, ui } from '../player.ts';
import { useStore } from '../store.ts';
import { remaining } from '../world/Stands.tsx';

/** How long an admitted visitor has to walk through the doors before the place goes to the next in line. */
const ADMIT_WINDOW_S = 90;

export function Hud() {
  return (
    <div className="hud">
      <TopBar />
      <StatusBar />
      <LightDialog />
      <CandleCard />
      <Toasts />
      <Controls />
    </div>
  );
}

function TopBar() {
  const { connected, inside, capacity, queued } = useStore(net, (s) => s);
  return (
    <header className="topbar panel">
      <span className="brand">Votive</span>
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

function StatusBar() {
  const { connected, state, position } = useStore(net, (s) => s);
  const { zone, seat, nearStandId } = useStore(player, (s) => s);
  const countdown = useAdmitCountdown();
  if (!connected) return null;

  let body: ReactNode;
  if (state === 'queued') {
    body = (
      <>
        <p>
          You are <strong>#{position}</strong> in line. The cathedral is full; please wait on the square.
        </p>
        <button className="ghost" onClick={leaveCathedral}>
          Leave the queue
        </button>
      </>
    );
  } else if (state === 'inside' && zone !== 'inside') {
    body = (
      <p>
        The doors are open for you. Walk through the central portal ({Math.max(0, countdown)}s).
      </p>
    );
  } else if (state === 'outside' && zone === 'portal') {
    body = (
      <button className="primary" onClick={enterCathedral}>
        Enter the cathedral
      </button>
    );
  } else if (state === 'outside') {
    body = <p>Walk across the square to the central portal.</p>;
  } else if (seat) {
    body = <p>You are seated. Move to stand up.</p>;
  } else if (nearStandId) {
    body = <p>Click the candle stand to light a candle.</p>;
  } else {
    body = <p>Candles are lit in the side chapels. Click a pew to sit.</p>;
  }
  return <div className="status panel">{body}</div>;
}

function LightDialog() {
  const standId = useStore(ui, (s) => s.standId);
  const nearStandId = useStore(player, (s) => s.nearStandId);
  const insideState = useStore(net, (s) => s.state === 'inside');
  const [size, setSize] = useState<CandleSize>('medium');
  const [intention, setIntention] = useState('');
  const stand = STANDS.find((s) => s.id === standId);
  if (!stand) return null;

  const close = () => ui.set({ standId: null });
  const tooFar = nearStandId !== stand.id;

  return (
    <div className="dialog-backdrop" onClick={close}>
      <form
        className="dialog panel"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          lightCandle(stand.id, size, intention);
          setIntention('');
          close();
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
        {!insideState && <p className="warn">You need to be inside the cathedral.</p>}
        <div className="actions">
          <button type="button" className="ghost" onClick={close}>
            Cancel
          </button>
          <button type="submit" className="primary" disabled={tooFar || !insideState}>
            Light the candle
          </button>
        </div>
      </form>
    </div>
  );
}

export function formatDuration(ms: number) {
  const mins = Math.max(0, Math.round(ms / 60000));
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  if (h < 48) return `${h} h ${mins % 60} min`;
  return `${Math.floor(h / 24)} days ${h % 24} h`;
}

function CandleCard() {
  const candleId = useStore(ui, (s) => s.candleId);
  const candle = useStore(net, (s) => (candleId ? s.candles[candleId] : undefined));
  if (!candle) return null;
  const now = serverNow();
  const stand = STANDS.find((s) => s.id === candle.standId);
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
    setMsg(`Your ${CANDLE_SIZES[lastLit.size].label.toLowerCase()} is burning. It will last about ${CANDLE_SIZES[lastLit.size].hours} hours.`);
    net.set({ lastLit: null });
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
      W A S D move · ← → turn · drag to look · Shift to walk faster
      {zone !== 'square' && zone !== 'portal' && (
        <button className="link" onClick={() => (teleport.to = { x: 0, z: 4 })}>
          Back to the entrance
        </button>
      )}
    </div>
  );
}
