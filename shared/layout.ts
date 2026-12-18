// Layout shared by every church, in metres. Each church follows one convention:
// its front wall occupies z in [-1, 0] with the door centred on x = 0, the
// interior runs toward +z, and the square or grounds in front are at z < 0.

export const EYE_HEIGHT = 1.65;

export function range(from: number, to: number, step: number): number[] {
  const out: number[] = [];
  for (let v = from; v <= to + 1e-6; v += step) out.push(Math.round(v * 100) / 100);
  return out;
}

// Queue on the square, snaking in rows of ten to the right of the door.
export const QUEUE_SPOTS: { x: number; z: number }[] = Array.from({ length: 200 }, (_, i) => {
  const row = Math.floor(i / 10);
  const col = i % 10;
  const step = row % 2 === 0 ? col : 9 - col;
  return { x: 1.2 + step * 0.95, z: -3.2 - row * 1.3 };
});

export type CandleSize = 'small' | 'medium' | 'large';

export const CANDLE_SIZES: Record<
  CandleSize,
  { label: string; hours: number; height: number; radius: number; blurb: string; priceCents: number }
> = {
  small: { label: 'Tealight', hours: 4, height: 0.025, radius: 0.02, blurb: 'A short prayer. Burns about 4 hours.', priceCents: 0 },
  medium: { label: 'Votive', hours: 15, height: 0.07, radius: 0.024, blurb: 'In red glass. Burns about 15 hours.', priceCents: 200 },
  large: { label: 'Pillar', hours: 72, height: 0.18, radius: 0.035, blurb: 'For what matters most. Burns about 3 days.', priceCents: 500 },
};
export const CANDLE_SIZE_KEYS = Object.keys(CANDLE_SIZES) as CandleSize[];
export const CURRENCY = 'usd';

export function formatPrice(cents: number) {
  return cents === 0 ? 'Free' : `$${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`;
}

export interface Stand {
  id: string;
  name: string;
  x: number;
  z: number;
  /** Stands face the room; their long axis is local x, so ±π/2 puts them against a side wall. */
  rotY: number;
}

export const STAND_ROWS = 3;
export const STAND_COLS = 16;
export const STAND_SLOTS = STAND_ROWS * STAND_COLS;
/** Half extents of a stand's footprint in its local frame. */
export const STAND_HALF = { x: 0.95, z: 0.3 } as const;

/** Slot position in the stand's local frame (long axis x, front +z), at the top of its shelf. */
export function slotPosition(slot: number): [number, number, number] {
  const row = Math.floor(slot / STAND_COLS);
  const col = slot % STAND_COLS;
  return [-0.75 + col * 0.1, 0.815 + row * 0.13, 0.16 - row * 0.16];
}

/** A bench facing +z (toward the altar), centred on x, z. */
export interface Pew {
  x: number;
  z: number;
  length: number;
}

/** Seat positions along a pew, about 0.9 m apart. */
export function pewSeats(p: Pew): { x: number; z: number }[] {
  const n = Math.max(1, Math.floor(p.length / 0.9));
  return Array.from({ length: n }, (_, i) => ({ x: p.x + (i - (n - 1) / 2) * 0.9, z: p.z }));
}
