import Stripe from 'stripe';
import { churchById } from '../shared/churches.ts';
import { CANDLE_SIZES, CURRENCY } from '../shared/layout.ts';
import type { CheckoutRequest, CheckoutResponse, User } from '../shared/protocol.ts';
import { PUBLIC_URL, STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET } from './config.ts';
import { purchases } from './db.ts';
import { cleanIntention, isUserInside, placeCandle, sendToUser } from './rooms.ts';

const stripe = STRIPE_SECRET_KEY ? new Stripe(STRIPE_SECRET_KEY) : null;
export const paymentsEnabled = stripe !== null;

export class HttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/**
 * Record a pending purchase and open an embedded Stripe Checkout for it.
 * The price always comes from the server, never from the request.
 */
export async function createCheckout(user: User, body: Partial<CheckoutRequest>): Promise<CheckoutResponse> {
  if (!stripe) throw new HttpError(503, 'Payments are not set up on this server.');
  const church = churchById(body.church);
  const stand = church?.stands.find((s) => s.id === body.standId);
  const spec = body.size && Object.hasOwn(CANDLE_SIZES, body.size) ? CANDLE_SIZES[body.size] : undefined;
  if (!church || !stand || !spec || !body.size) throw new HttpError(400, 'That candle stand does not exist.');
  if (spec.priceCents === 0) throw new HttpError(400, 'That candle is free; light it directly.');
  if (!isUserInside(user.id, church.id)) {
    throw new HttpError(403, 'You need to be inside the church to light a candle.');
  }

  const purchaseId = crypto.randomUUID();
  const intention = cleanIntention(body.intention);
  purchases.create(
    { id: purchaseId, userId: user.id, church: church.id, standId: stand.id, size: body.size, intention, amountCents: spec.priceCents },
    CURRENCY,
  );

  const session = await stripe.checkout.sessions.create({
    ui_mode: 'embedded_page',
    mode: 'payment',
    // The browser stays in the 3D world and closes the dialog itself, so it keeps its place inside.
    redirect_on_completion: 'if_required',
    return_url: `${PUBLIC_URL}/?church=${church.id}&purchase=${purchaseId}`,
    client_reference_id: purchaseId,
    customer_email: user.email ?? undefined,
    metadata: { purchaseId },
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: CURRENCY,
          unit_amount: spec.priceCents,
          product_data: {
            name: `${spec.label} candle`,
            description: `${stand.name}, ${church.name}. Burns about ${spec.hours} hours.`,
          },
        },
      },
    ],
  });
  purchases.setSession(purchaseId, session.id);
  if (!session.client_secret) throw new HttpError(502, 'Stripe did not return a checkout session.');
  return { purchaseId, clientSecret: session.client_secret };
}

/**
 * Light the candle for a paid purchase. Safe to call more than once and from
 * both the webhook and the browser: only the first call does anything.
 */
async function fulfil(purchaseId: string) {
  const p = purchases.get(purchaseId);
  const church = churchById(p?.church);
  if (!p || !church || p.status !== 'pending') return;
  if (!purchases.claim(p.id)) return;

  const candle = placeCandle({
    church,
    standId: p.standId,
    size: p.size,
    intention: p.intention,
    userId: p.userId,
    purchaseId: p.id,
    anyStand: true,
  });
  if (candle) {
    purchases.setCandle(p.id, candle.id);
    sendToUser(p.userId, { t: 'lit', candle });
    return;
  }
  // Every stand in the church is full: give the money back rather than keep it.
  purchases.markRefunded(p.id);
  await refund(p.stripeSessionId);
  sendToUser(p.userId, { t: 'error', message: 'Every stand was full, so your payment has been refunded.' });
}

async function refund(sessionId: string | null) {
  if (!stripe || !sessionId) return;
  const session = await stripe.checkout.sessions.retrieve(sessionId);
  const intent = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id;
  if (intent) await stripe.refunds.create({ payment_intent: intent });
}

/** Called by the browser right after Checkout completes, so the candle lights without waiting for the webhook. */
export async function confirmCheckout(user: User, purchaseId: unknown) {
  if (!stripe) throw new HttpError(503, 'Payments are not set up on this server.');
  const p = typeof purchaseId === 'string' ? purchases.get(purchaseId) : undefined;
  if (!p || p.userId !== user.id || !p.stripeSessionId) throw new HttpError(404, 'Purchase not found.');
  const session = await stripe.checkout.sessions.retrieve(p.stripeSessionId);
  if (session.payment_status === 'paid') await fulfil(p.id);
  return { status: purchases.get(p.id)!.status };
}

/** Stripe's server-to-server notification; the reliable path if the browser closes mid-payment. */
export async function handleWebhook(rawBody: Buffer, signature: string | undefined) {
  if (!stripe || !STRIPE_WEBHOOK_SECRET) throw new HttpError(503, 'Webhooks are not configured.');
  let event: Stripe.Event;
  try {
    // Verifies the request really came from Stripe; it needs the raw, unparsed body.
    event = stripe.webhooks.constructEvent(rawBody, signature ?? '', STRIPE_WEBHOOK_SECRET);
  } catch {
    throw new HttpError(400, 'Invalid signature.');
  }
  if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
    const session = event.data.object;
    if (session.payment_status === 'paid' && session.metadata?.purchaseId) await fulfil(session.metadata.purchaseId);
  }
}
