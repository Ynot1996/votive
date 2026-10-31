# Votive

A walkable 3D cathedral, built to the real scale of Notre-Dame de Paris (128 m long, 48 m wide, 33 m vault, 69 m towers). Visitors arrive on the square, queue when the cathedral is full, and light candles in the side chapels. Each candle burns down in real time and can't be relit.

## Run

```bash
npm install
npm run dev
```

Open http://localhost:5173. The Vite client proxies `/ws` to the Node server on port 8787.

To test the queue with two browser tabs, limit the cathedral to one visitor:

```bash
CAPACITY=1 npm run dev
```

Requires Node 23.6 or newer (the server runs TypeScript directly and uses the built-in `node:sqlite`).

## How it works

- `shared/layout.ts`: all dimensions, pews, piers, chapels, candle sizes. Shared by client and server.
- `server/index.ts`: capacity, the FIFO queue, and candles stored in SQLite (`data/votive.db`).
- `src/world/`: the 3D scene (React Three Fiber): square, west front, nave, chapels, candle stands, the player.
- `src/ui/Hud.tsx`: occupancy, queue status, the light-a-candle dialog, and the candle info card.

Inside, the server holds your place. Walk back out through the portal and it goes to the next person in line. If you're let in but don't walk through within 90 seconds, your place is given up.

| Candle | Burns | Look |
|---|---|---|
| Tealight | 4 h | tin cup |
| Votive | 15 h | red glass |
| Pillar | 72 h | tall wax |

## Not built yet

Payments (Stripe) for candles, accounts, other visitors' live positions, mobile touch controls, moderation of intentions.
