import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { account, api, loadAccount, refreshMyCandles } from './account.ts';
import { App } from './App.tsx';
import { startAudio } from './audio.ts';
import { takeParam } from './nav.ts';
import { net } from './net.ts';
import { player, teleport, ui } from './player.ts';
import './styles.css';

// Development only: a handle for poking at state from the browser console or a test script,
// e.g. votive.teleport.to = { x: 0, z: 10 }. Vite drops this block from production builds.
if (import.meta.env.DEV) Object.assign(window, { votive: { net, player, teleport, ui, account } });

// Browsers only start audio after a gesture. iOS Safari only counts the end of a tap, so listen
// for that too; startAudio is safe to call again and resumes audio iOS suspended in the background.
for (const type of ['pointerdown', 'touchend', 'keydown']) window.addEventListener(type, startAudio);

void loadAccount().then(async () => {
  // Some payment methods leave the page and come back with ?purchase=<id>.
  const purchase = takeParam('purchase');
  if (purchase && account.get().user) {
    await api('/api/checkout/confirm', { purchaseId: purchase }).catch(() => {});
    await refreshMyCandles();
    account.set({ panel: 'candles' });
  }
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
