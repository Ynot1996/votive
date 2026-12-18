import type { ReactNode } from 'react';
import { CHURCHES, type ChurchId } from '../../shared/churches.ts';
import { goTo } from '../nav.ts';
import { AccountButton, AccountPanels } from './Account.tsx';

/** Simple silhouettes so each card shows the building's shape at a glance. */
const SILHOUETTES: Record<ChurchId, ReactNode> = {
  town: (
    <>
      <path d="M6 80V50h22v30zM92 80V50h22v30z" />
      <path d="M44 80V48l16-14 16 14v32z" />
      <path d="M57 36V26h6v10z" />
      <path d="M6 50l11-8 11 8zM92 50l11-8 11 8z" />
      <path d="M56 80V70q4-6 8 0v10z" className="door" />
    </>
  ),
  'notre-dame': (
    <>
      <path d="M12 80V22h24v14h48V22h24v58z" />
      <circle cx="60" cy="50" r="9" className="glass" />
      <path d="M52 80V64q8-10 16 0v16z" className="door" />
    </>
  ),
  village: (
    <>
      <path d="M32 80V46l28-22 28 22v34z" />
      <path d="M55 26V12h10v14z" />
      <path d="M55 80V68q5-7 10 0v12z" className="door" />
    </>
  ),
  byzantine: (
    <>
      <path d="M10 80V52h18v-6h64v6h18v28z" />
      <path d="M28 46q32-46 64 0z" />
      <path d="M54 80V66q6-8 12 0v14z" className="door" />
    </>
  ),
  baroque: (
    <>
      <path d="M20 80V50h12q2-12 12-14V26l16-10 16 10v10q10 2 12 14h12v30z" />
      <circle cx="60" cy="44" r="5" className="glass" />
      <path d="M54 80V64q6-7 12 0v16z" className="door" />
    </>
  ),
  concrete: (
    <>
      <path d="M26 80V34h68v46z" />
      <path d="M58 38h4v38h-4zM40 52h40v3H40z" className="glass" />
    </>
  ),
};

export function ChurchPicker() {
  return (
    <main className="picker">
      <header className="picker-head">
        <span className="brand">Votive</span>
        <AccountButton />
      </header>
      <section className="picker-intro">
        <h1>Light a candle somewhere quiet.</h1>
        <p className="muted">
          Choose a church to visit. Walk in when there's room, find a stand, and leave a candle burning for someone.
        </p>
      </section>
      <ul className="picker-grid">
        {CHURCHES.map((c) => (
          <li key={c.id}>
            <button className="church-card" onClick={() => goTo(c.id)}>
              <svg viewBox="0 0 120 80" aria-hidden="true" className={`silhouette ${c.id}`}>
                {SILHOUETTES[c.id]}
              </svg>
              <span className="eyebrow">
                {c.style} · {c.place}
              </span>
              <strong>{c.name}</strong>
              <span className="muted">{c.blurb}</span>
              <span className="card-foot muted">
                Room for {c.capacity} · {c.stands.length} {c.stands.length === 1 ? 'stand' : 'stands'}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <AccountPanels />
    </main>
  );
}
