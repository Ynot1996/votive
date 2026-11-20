import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));

const env = (name: string) => process.env[name]?.trim() || null;

export const PORT = Number(env('PORT') ?? 8787);
/** Set to override every church's capacity, e.g. CAPACITY=1 to test the queue. */
export const CAPACITY_OVERRIDE = env('CAPACITY') ? Math.max(1, Number(env('CAPACITY'))) : null;
export const PRODUCTION = process.env.NODE_ENV === 'production';
/** Public URL of the site, used for Stripe's return URL. */
export const PUBLIC_URL = env('PUBLIC_URL') ?? 'http://localhost:5173';

export const GOOGLE_CLIENT_ID = env('GOOGLE_CLIENT_ID');
/** The Services ID registered for Sign in with Apple on the web. */
export const APPLE_CLIENT_ID = env('APPLE_CLIENT_ID');
/** Lets anyone sign in with just a name. `npm run dev` turns it on; never enable it in production. */
export const DEV_LOGIN = env('DEV_LOGIN') === '1' && !PRODUCTION;

export const STRIPE_SECRET_KEY = env('STRIPE_SECRET_KEY');
export const STRIPE_PUBLISHABLE_KEY = env('STRIPE_PUBLISHABLE_KEY');
export const STRIPE_WEBHOOK_SECRET = env('STRIPE_WEBHOOK_SECRET');
