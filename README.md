# Votive

A cozy online town you explore with other people, in the browser and on phones. You land on **Votive Town**: a high street of cafés where you learn real recipes at the counters, with a small chapel at the top of the street where you can light a candle. Everyone else who is there walks around as an avatar.

The candle-lighting churches are still here too: tap **Votive** in the top bar to see every place, including Notre-Dame de Paris at real scale, a Romanesque village chapel, a Byzantine domed basilica, a Roman Baroque church, and a modern concrete chapel. Each has a limited number of places inside; when it's full, visitors queue at the door. Candles burn down in real time and can't be relit.

## Votive Town

- **Cafés:** Le Petit Croissant (Parisian bakery), Matcha House (Kyoto tea room), Hygge Coffee (Nordic) and Rosé Pâtisserie. Walk up to a café's counter and tap **Cook at …**.
- **Cooking:** each recipe is five real decisions, such as how hot to steam milk or how to proof croissants. A right answer shows a short tip explaining why. Finished dishes earn experience toward a cooking level; mistakes earn less. Recipes: café latte, pour-over, matcha latte, butter croissant, madeleines, Swedish cinnamon buns.
- **Other players:** positions are shared a few times a second and drawn as small rounded avatars.
- **The chapel:** the same chapel as Saint-Martin, with its queue and candle stand.

Cooking progress is saved in the browser for now, not to the account.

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
  - `rooms.ts`: per-place capacity, the first-come-first-served queue, players' positions, and placing candles.
  - `auth.ts`: verifies Google and Apple ID tokens and keeps sessions in an HttpOnly cookie (hashed in the database).
  - `payments.ts`: Stripe Checkout (embedded), confirmation and webhook. Prices come from the server, never the browser; fulfilment is idempotent.
  - `api.ts`: the `/api` routes. `db.ts`: SQLite tables (`data/votive.db`).
- `src/churches/`: one file per place: its 3D building, grounds, collision, lighting, light shafts and sound. They all implement `ChurchWorld` (`types.ts`). `town.tsx` is the café town, built around the village chapel.
- `src/town/`: the town's street and cafés (`Town.tsx`, `cafes.ts`) and the recipes (`recipes.ts`). `src/cooking.ts` keeps the cooking level.
- `src/world/`: what every place shares: the scene, the first-person walker (keyboard, or the on-screen joystick on phones), other players' avatars, collision, pews, candle stands, light shafts with dust, procedural textures.
- `src/audio.ts`: all sound is synthesised with the Web Audio API: reverb sized to each church, footsteps, organ or chant, and a bell when your candle lights.
- `src/ui/`: the place list (`?places`), HUD, cooking dialog, touch joystick, sign-in, "My candles", and the checkout dialog.

Inside, the server holds your place. Walk back out through the door and it goes to the next person in line. If you're let in but don't walk through within 90 seconds, your place is given up.

| Candle | Burns | Price |
|---|---|---|
| Tealight | 4 h | Free, anyone |
| Votive | 15 h | $2, signed in |
| Pillar | 72 h | $5, signed in |

## Deploying

The site runs on an Oracle Cloud server at https://132-145-41-124.sslip.io, behind Caddy (HTTPS) with a systemd service that restarts it.

- **Automatic:** every push to `main` runs `.github/workflows/deploy.yml`, which typechecks, builds and ships the app. A failed build deploys nothing. It uses the `DEPLOY_SSH_KEY`, `DEPLOY_KNOWN_HOSTS` and `DEPLOY_HOST` repository secrets.
- **By hand:** `deploy/deploy.sh ubuntu@<server-ip> <ssh-key>`.
- **A new server:** copy `deploy/setup-server.sh` to it and run `bash setup-server.sh <domain>` once.

The server keeps its own `data/` (the database) and `.env`; deploys never touch them.

The earlier version with five churches to choose from is kept on the `cathedral` branch.

## Testing by hand

In development, `window.votive` in the browser console exposes the stores, for example:

```js
votive.teleport.to = { x: 0, z: 10 }           // jump somewhere
votive.ui.set({ standId: 'anne' })             // open a stand's dialog
votive.ui.set({ cafeId: 'matcha' })            // open a café counter (stand next to it first)
votive.net.get()                               // connection, queue and candle state
```

## Not built yet

- **Town:** going inside the cafés, raising a dog, decorating, photos, names and chat over avatars, cooking progress saved to the account.
- **Meeting people:** invite-only sign-up (women invite men they vouch for, with ID or selfie checks), a daily match from in-game habits, mutual step-by-step reveal of profile details, private kindness ratings and reports, a chat filter, and real-life date safety tools.
- **Everywhere:** moderation of candle intentions, and the iOS/Android apps (planned with Capacitor; app stores require their own in-app purchase for digital items).
