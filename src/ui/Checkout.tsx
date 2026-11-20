import { useEffect, useRef, useState } from 'react';
import { loadStripe, type Stripe } from '@stripe/stripe-js';
import { CANDLE_SIZES, formatPrice } from '../../shared/layout.ts';
import type { CheckoutRequest, CheckoutResponse } from '../../shared/protocol.ts';
import { account, api, refreshMyCandles } from '../account.ts';
import { net } from '../net.ts';
import { createStore, useStore } from '../store.ts';

/** The checkout in progress, if any. Created by `startCheckout`, shown by `<CheckoutDialog />`. */
export const checkout = createStore<{ request: CheckoutRequest | null; session: CheckoutResponse | null; busy: boolean }>({
  request: null,
  session: null,
  busy: false,
});

let stripePromise: Promise<Stripe | null> | null = null;
const stripe = (key: string) => (stripePromise ??= loadStripe(key));

/**
 * Ask our server for a Checkout Session. The server records a pending
 * purchase and sets the price; the browser never decides what it costs.
 */
export async function startCheckout(request: CheckoutRequest) {
  checkout.set({ request, session: null, busy: true });
  try {
    checkout.set({ session: await api<CheckoutResponse>('/api/checkout', request), busy: false });
  } catch (e) {
    checkout.set({ request: null, busy: false });
    net.set({ error: (e as Error).message });
  }
}

export function CheckoutDialog() {
  const { request, session } = useStore(checkout, (s) => s);
  const key = useStore(account, (s) => s.config?.stripePublishableKey ?? null);
  const mount = useRef<HTMLDivElement>(null);
  const [done, setDone] = useState(false);
  const close = () => {
    checkout.set({ request: null, session: null });
    setDone(false);
  };

  useEffect(() => {
    if (!session || !key) return;
    let cancelled = false;
    let instance: { destroy(): void } | null = null;
    stripe(key)
      .then((s) =>
        s?.createEmbeddedCheckoutPage({
          clientSecret: session.clientSecret,
          onComplete: async () => {
            setDone(true);
            // Light the candle now rather than waiting for Stripe's webhook to arrive.
            await api('/api/checkout/confirm', { purchaseId: session.purchaseId }).catch(() => {});
            void refreshMyCandles();
            setTimeout(close, 1800);
          },
        }),
      )
      .then((c) => {
        if (!c) return;
        // React may have unmounted us while Stripe loaded (StrictMode does this on purpose in development).
        if (cancelled) return c.destroy();
        instance = c;
        if (mount.current) c.mount(mount.current);
      })
      .catch((e: Error) => net.set({ error: e.message }));
    return () => {
      cancelled = true;
      instance?.destroy();
    };
  }, [session, key]);

  if (!request) return null;
  const spec = CANDLE_SIZES[request.size];

  return (
    <div className="dialog-backdrop">
      <div className="dialog panel checkout">
        <button className="close" aria-label="Close" onClick={close}>
          ×
        </button>
        <h2>
          {spec.label} candle · {formatPrice(spec.priceCents)}
        </h2>
        {done ? (
          <p>Thank you. Your candle is being lit.</p>
        ) : (
          <>
            <p className="muted">Paid securely with Stripe. Your candle lights as soon as payment goes through.</p>
            {!session && <p className="muted">Preparing checkout…</p>}
            <div ref={mount} className="stripe-mount" />
          </>
        )}
      </div>
    </div>
  );
}
