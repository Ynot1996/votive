# Votive

Walk into a church in your browser and light a candle. Choose from five: Notre-Dame de Paris at real scale, a Romanesque village chapel, a Byzantine domed basilica, a Roman Baroque church, and a modern concrete chapel. Each has a limited number of places inside; when it's full, visitors queue at the door. Candles burn down in real time and can't be relit.

## Run

```bash
npm install
npm run dev
```

Open http://localhost:5173. The Vite client proxies `/api` and `/ws` to the Node server on port 8787.

Requires Node 23.6 or newer (the server runs TypeScript directly and uses the built-in `node:sqlite`).

In development you can sign in with just a name (the "Development only" box). For real sign-in and payments, copy `.env.example` to `.env` and fill in the keys it lists; `.env` is git-ignored.

To test the queue with two browser tabs, limit every church to one visitor:

```bash
CAPACITY=1 npm run dev
```

### Payments in development

Use Stripe **test** keys (`sk_test_…`, `pk_test_…`) and the card `4242 4242 4242 4242` with any future date and CVC. To receive webhooks locally, run the Stripe CLI alongside the dev server and put the secret it prints in `.env` as `STRIPE_WEBHOOK_SECRET`:

```bash
stripe listen --forward-to localhost:8787/api/stripe/webhook
```

The candle also lights without the webhook: the browser confirms the payment with the server as soon as Checkout completes. The webhook is the backup for when the browser closes mid-payment.

## How it works

- `shared/`: code both sides use. `churches.ts` lists each church's capacity and candle stands; `layout.ts` has candle sizes and prices; `protocol.ts` has every WebSocket message and API type.
- `server/`
  - `index.ts`: HTTP server and WebSocket wiring.
  - `rooms.ts`: per-church capacity, the first-come-first-served queue, and placing candles.
  - `auth.ts`: verifies Google and Apple ID tokens and keeps sessions in an HttpOnly cookie (hashed in the database).
  - `payments.ts`: Stripe Checkout (embedded), confirmation and webhook. Prices come from the server, never the browser; fulfilment is idempotent.
  - `api.ts`: the `/api` routes. `db.ts`: SQLite tables (`data/votive.db`).
- `src/churches/`: one file per church: its 3D building, grounds, collision, lighting, light shafts and sound. They all implement `ChurchWorld` (`types.ts`).
- `src/world/`: what every church shares: the scene, the first-person walker, collision, pews, candle stands, light shafts with dust, procedural textures.
- `src/audio.ts`: all sound is synthesised with the Web Audio API: reverb sized to each church, footsteps, organ or chant, and a bell when your candle lights.
- `src/ui/`: the church picker, HUD, sign-in, "My candles", and the checkout dialog.

Inside, the server holds your place. Walk back out through the door and it goes to the next person in line. If you're let in but don't walk through within 90 seconds, your place is given up.

| Candle | Burns | Price |
|---|---|---|
| Tealight | 4 h | Free, anyone |
| Votive | 15 h | $2, signed in |
| Pillar | 72 h | $5, signed in |

## Testing by hand

In development, `window.votive` in the browser console exposes the stores, for example:

```js
votive.teleport.to = { x: 0, z: 10 }           // jump somewhere
votive.ui.set({ standId: 'anne' })             // open a stand's dialog
votive.net.get()                               // connection, queue and candle state
```

## Not built yet

Mobile touch controls and the iOS/Android apps (planned with Capacitor; app stores require their own in-app purchase for digital items), other visitors' live positions, moderation of intentions.
