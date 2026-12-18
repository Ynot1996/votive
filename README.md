# Votive

**A cozy town for when you're alone, and never the only one there.**

Votive is a small online town you visit in the browser or on your phone for five to fifteen minutes. You walk a café street, make a real recipe at a counter, light a candle in the chapel, and see other people doing the same. What you do leaves a trace that lasts: a candle keeps burning for hours after you leave, and the next person to walk in sees it.

**Live:** https://132-145-41-124.sslip.io

## The idea

Votive is a place to be with others, not a game to win.

| | A typical online game | Votive |
|---|---|---|
| Why you come | To get stronger and level up | Because you don't want to be alone |
| How long you stay | Hours | Five to fifteen minutes |
| How you relate to others | Teams and competition | Knowing someone else is here too |
| What stays behind | Levels and gear | Traces: a candle still burning, a coffee left on a table |

The daily loop: come in, see others, do one small thing, leave a trace, and come back tomorrow to see if it's still there and whether anyone noticed.

**The test for every feature:** can someone who is alone feel less lonely within five minutes? If not, it waits.

**Safety from the start:** strangers can't message each other without both agreeing, people can be blocked and reported, and anything written in the chapel can be moderated.

## What's in the town

It's Christmas in Votive Town.

- **The plaza** in front of the chapel, with a big lit Christmas tree, benches and lamps.
- **The chapel** at the top of the plaza. It has room for twelve; when it's full, visitors wait at the door. Inside, light a candle at the stand and leave an intention. Candles burn down in real time and can't be relit:

  | Candle | Burns | Price |
  |---|---|---|
  | Tealight | 4 h | Free, anyone |
  | Votive | 15 h | $2, signed in |
  | Pillar | 72 h | $5, signed in |

- **The café street** running south from the plaza, with a small stone fountain, string lights, wreaths and falling snow. Four cafés, each with its own look: Le Petit Croissant (Parisian bakery), Matcha House (Kyoto tea room), Hygge Coffee (Nordic) and Rosé Pâtisserie.
- **Cooking at the counters.** Walk up to a café's counter and tap **Cook at …**. Each recipe is five real decisions, such as how hot to steam milk or how to proof croissants, and a right answer shows a short tip explaining why. Recipes: café latte, pour-over, matcha latte, butter croissant, madeleines, Swedish cinnamon buns. Finished dishes add to a cooking level; it's a small reward, not the goal.
- **Other people** walk around as small rounded avatars, moving in real time.
- **Phones:** a thumb joystick to walk, drag anywhere to look, tap to use things.

The earlier version, where you choose between five churches including Notre-Dame de Paris at real scale, is kept on the `cathedral` branch. Those churches are still reachable in this version from the **Votive** button in the top bar.

## Coming next

In the order they serve the idea:

1. **More traces:** a finished coffee left steaming on a table, or left "for the next person who comes"; a line written on a bench that stays until tomorrow; "12 people were here today".
2. **Care for the chapel:** moderation of intentions, and help resources shown when someone writes about harming themselves.
3. **Regulars:** people who keep meeting at the same café can wave, and start talking only if both agree.
4. **Making it yours:** recipes that unlock with practice (latte art, seasonal drinks), outfits, a dog to look after, decorating, photos.
5. **Seasons:** limited scenes and items for holidays, such as Christmas and Lunar New Year.

## Run it locally

Requires Node 23.6 or newer: the server runs TypeScript directly and uses the built-in `node:sqlite`.

```bash
npm install
npm run dev
```

Open http://localhost:5173. Vite serves the client and proxies `/api` and `/ws` to the Node server on port 8787.

In development you can sign in with just a name (the "Development only" box). For real sign-in and payments, copy `.env.example` to `.env` and fill in the keys it lists; `.env` is git-ignored.

To test the chapel's queue with two browser tabs, limit every place to one visitor:

```bash
CAPACITY=1 npm run dev
```

### Payments in development

Use Stripe **test** keys (`sk_test_…`, `pk_test_…`) and the card `4242 4242 4242 4242` with any future date and CVC. To receive webhooks locally, run the Stripe CLI alongside the dev server and put the secret it prints in `.env` as `STRIPE_WEBHOOK_SECRET`:

```bash
stripe listen --forward-to localhost:8787/api/stripe/webhook
```

The candle also lights without the webhook: the browser confirms the payment with the server as soon as Checkout completes. The webhook is the backup for when the browser closes mid-payment.

### Testing by hand

In development, `window.votive` in the browser console exposes the stores:

```js
votive.teleport.to = { x: 0, z: -20 }          // jump somewhere
votive.ui.set({ cafeId: 'matcha' })            // open a café counter (stand next to it first)
votive.ui.set({ standId: 'mary' })             // open the chapel's candle stand
votive.net.get()                               // connection, queue, players and candles
```

## How it works

- `shared/`: code both sides use. `churches.ts` lists every place's capacity and candle stands; `layout.ts` has candle sizes and prices; `protocol.ts` has every WebSocket message and API type.
- `server/`
  - `index.ts`: HTTP server and WebSocket wiring.
  - `rooms.ts`: per-place capacity, the first-come-first-served queue, players' positions, and placing candles.
  - `auth.ts`: verifies Google and Apple ID tokens and keeps sessions in an HttpOnly cookie (hashed in the database).
  - `payments.ts`: Stripe Checkout (embedded), confirmation and webhook. Prices come from the server, never the browser; fulfilment is idempotent.
  - `api.ts`: the `/api` routes. `db.ts`: SQLite tables (`data/votive.db`).
- `src/churches/`: one file per place: its 3D building, grounds, collision, lighting and sound, each implementing `ChurchWorld` (`types.ts`). `town.tsx` is Votive Town, built around the village chapel.
- `src/town/`: the plaza, café street and decorations (`Town.tsx`), the cafés (`cafes.ts`) and the recipes (`recipes.ts`). `src/cooking.ts` keeps the cooking level, in the browser for now.
- `src/world/`: what every place shares: the scene, the first-person walker, other players' avatars, collision, pews, candle stands, light shafts, and procedural textures. The project ships no image files; every texture is drawn at runtime.
- `src/audio.ts`: all sound is synthesised with the Web Audio API: reverb sized to each building, footsteps, chant or organ, and a bell when your candle lights.
- `src/ui/`: the HUD, cooking dialog, touch joystick, place list (`?places`), sign-in, "My candles" and checkout.

Inside the chapel, the server holds your place. Walk back out through the door and it goes to the next person in line. If you're let in but don't walk through within 90 seconds, your place is given up.

## Deploying

The site runs on an Oracle Cloud server (Ubuntu, Always Free), behind Caddy for HTTPS, with a systemd service that restarts it after crashes and reboots.

- **Automatic:** every push to `main` runs `.github/workflows/deploy.yml`, which typechecks, builds, ships the app and checks the site answers. If the build fails, nothing is deployed and the site keeps the last version. It uses the `DEPLOY_SSH_KEY`, `DEPLOY_KNOWN_HOSTS` and `DEPLOY_HOST` repository secrets; the deploy key is used only by GitHub Actions.
- **By hand:** `deploy/deploy.sh ubuntu@<server-ip> <ssh-key>`.
- **A new server:** copy `deploy/setup-server.sh` to it and run `bash setup-server.sh <domain>` once. Without a domain, use `<ip-with-dashes>.sslip.io`. In Oracle's console, also allow TCP ports 80 and 443 in the subnet's security list.

The server keeps its own `data/` (the database) and `.env`; deploys never touch them.

## Branches

- `main`: Votive Town, the live site. Pushing here deploys.
- `cathedral`: the five-church version.
