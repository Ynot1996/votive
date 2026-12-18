// The cafés along the town's high street, which runs south from the plaza in
// front of the chapel. Each faces the street; `side` says which side it stands
// on (-1 west, 1 east) and `z` is the middle of its front.

export interface Cafe {
  id: string;
  name: string;
  vibe: string;
  side: -1 | 1;
  z: number;
  wall: string;
  trim: string;
  awning: [string, string];
  recipes: string[];
}

/** Distance from the middle of the street to each building's front. */
export const STREET_HALF = 11;
/** How far a building runs along the street. */
export const CAFE_WIDTH = 12;
export const CAFE_DEPTH = 10;
/** Where the counter stands in front of each café, out from its front wall. */
export const COUNTER_OUT = 1.6;

export const CAFES: Cafe[] = [
  {
    id: 'croissant',
    name: 'Le Petit Croissant',
    vibe: 'Parisian bakery',
    side: -1,
    z: -24,
    wall: '#efe2c8',
    trim: '#24345a',
    awning: ['#24345a', '#f4efe6'],
    recipes: ['croissant', 'madeleine'],
  },
  {
    id: 'matcha',
    name: 'Matcha House',
    vibe: 'Kyoto tea room',
    side: 1,
    z: -24,
    wall: '#d9c7a4',
    trim: '#3c5a3a',
    awning: ['#3c5a3a', '#e8e0cc'],
    recipes: ['matcha-latte'],
  },
  {
    id: 'hygge',
    name: 'Hygge Coffee',
    vibe: 'Nordic coffee bar',
    side: -1,
    z: -44,
    wall: '#f2f1ec',
    trim: '#7a5a3a',
    awning: ['#7a5a3a', '#f2f1ec'],
    recipes: ['pour-over', 'kanelbulle'],
  },
  {
    id: 'rose',
    name: 'Rosé Pâtisserie',
    vibe: 'Pink pâtisserie',
    side: 1,
    z: -44,
    wall: '#f3d6d8',
    trim: '#b0476a',
    awning: ['#b0476a', '#fff3f4'],
    recipes: ['latte', 'madeleine'],
  },
];

export const cafeById = (id: string | null) => CAFES.find((c) => c.id === id);

/** The point in front of a café's counter, in world coordinates. */
export const counterOf = (c: Cafe) => ({ x: c.side * (STREET_HALF - COUNTER_OUT), z: c.z });
