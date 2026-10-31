// World layout in metres, shared by the client (rendering, collision) and the
// server (stands and candle sizes). Proportions follow Notre-Dame de Paris:
// 128 m long, 48 m wide, 33 m nave vault, 69 m towers, 96 m spire.
// +z runs from the west front (z = 0) toward the apse; the square is at z < 0.

export const CATHEDRAL = {
  length: 128,
  halfWidth: 24,
  naveHalfWidth: 6,
  naveHeight: 33,
  aisleHeight: 10,
  transeptStart: 62,
  transeptEnd: 74,
  apseCenterZ: 104,
  apseRadius: 24,
  facadeHeight: 45,
  towerHeight: 69,
  spireHeight: 96,
  doorHalfWidth: 3,
  doorHeight: 10,
} as const;

export const PARVIS = { minX: -60, maxX: 60, minZ: -110 } as const;

export const EYE_HEIGHT = 1.65;
export const SPAWN = { x: 0, z: -45 } as const;

function range(from: number, to: number, step: number): number[] {
  const out: number[] = [];
  for (let v = from; v <= to + 1e-6; v += step) out.push(Math.round(v * 100) / 100);
  return out;
}

// Arcade piers between the nave, the double aisles and the side chapels,
// plus the ring of piers around the high apse.
export const PIERS: [number, number][] = [
  ...[...range(6, 60, 6), ...range(78, 102, 6)].flatMap((z) =>
    [-18, -12, -6, 6, 12, 18].map((x): [number, number] => [x, z]),
  ),
  ...[-60, -30, 0, 30, 60].map((deg): [number, number] => {
    const a = (deg * Math.PI) / 180;
    return [6 * Math.sin(a), CATHEDRAL.apseCenterZ + 6 * Math.cos(a)];
  }),
];
export const PIER_RADIUS = 0.7;

// The four great piers holding up the crossing under the spire.
export const CROSSING_PIERS: [number, number][] = [
  [-6, 62],
  [6, 62],
  [-6, 74],
  [6, 74],
];
export const CROSSING_PIER_RADIUS = 1.2;

// Pews fill the nave in two blocks either side of the centre aisle, facing the altar.
export const PEW_LENGTH = 3.6;
export const PEWS: { x: number; z: number }[] = range(9, 57, 1.1).flatMap((z) =>
  [-3.2, 3.2].map((x) => ({ x, z })),
);
export const PEW_SEAT_OFFSETS = [-1.35, -0.45, 0.45, 1.35];
export const SEATS: { x: number; z: number }[] = PEWS.flatMap((p) =>
  PEW_SEAT_OFFSETS.map((o) => ({ x: p.x + o, z: p.z })),
);

export const ALTAR = { x: 0, z: 96, halfWidth: 2, halfDepth: 0.8 } as const;

// Queue on the square, snaking in rows of ten to the right of the central portal.
export const QUEUE_SPOTS: { x: number; z: number }[] = Array.from({ length: 200 }, (_, i) => {
  const row = Math.floor(i / 10);
  const col = i % 10;
  const step = row % 2 === 0 ? col : 9 - col;
  return { x: 1.2 + step * 0.95, z: -3.2 - row * 1.3 };
});

export type CandleSize = 'small' | 'medium' | 'large';

export const CANDLE_SIZES: Record<
  CandleSize,
  { label: string; hours: number; height: number; radius: number; blurb: string }
> = {
  small: { label: 'Tealight', hours: 4, height: 0.025, radius: 0.02, blurb: 'A short prayer. Burns about 4 hours.' },
  medium: { label: 'Votive', hours: 15, height: 0.07, radius: 0.024, blurb: 'In red glass. Burns about 15 hours.' },
  large: { label: 'Pillar', hours: 72, height: 0.18, radius: 0.035, blurb: 'For what matters most. Burns about 3 days.' },
};
export const CANDLE_SIZE_KEYS = Object.keys(CANDLE_SIZES) as CandleSize[];

export interface Stand {
  id: string;
  name: string;
  x: number;
  z: number;
  rotY: number;
}

// Candle stands sit in the side chapels, facing the nave.
export const STANDS: Stand[] = [
  { id: 'anne', name: 'Chapel of Saint Anne', x: -22.3, z: 21, rotY: Math.PI / 2 },
  { id: 'joseph', name: 'Chapel of Saint Joseph', x: -22.3, z: 39, rotY: Math.PI / 2 },
  { id: 'therese', name: 'Chapel of Saint Thérèse', x: -22.3, z: 51, rotY: Math.PI / 2 },
  { id: 'michael', name: 'Chapel of Saint Michael', x: 22.3, z: 21, rotY: -Math.PI / 2 },
  { id: 'francis', name: 'Chapel of Saint Francis', x: 22.3, z: 39, rotY: -Math.PI / 2 },
  { id: 'peace', name: 'Chapel of Our Lady of Peace', x: 22.3, z: 51, rotY: -Math.PI / 2 },
];

export const STAND_ROWS = 3;
export const STAND_COLS = 16;
export const STAND_SLOTS = STAND_ROWS * STAND_COLS;

/** Slot position in the stand's local frame (long axis x, front +z), at the top of its shelf. */
export function slotPosition(slot: number): [number, number, number] {
  const row = Math.floor(slot / STAND_COLS);
  const col = slot % STAND_COLS;
  return [-0.75 + col * 0.1, 0.815 + row * 0.13, 0.16 - row * 0.16];
}
