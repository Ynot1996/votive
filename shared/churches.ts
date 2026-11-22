// Every church a visitor can choose. The server uses this for capacity and the
// candle stands; the client pairs each entry with its 3D building (src/churches/).

import type { Stand } from './layout.ts';

export type ChurchId = 'town' | 'notre-dame' | 'village' | 'byzantine' | 'baroque' | 'concrete';

export interface ChurchInfo {
  id: ChurchId;
  name: string;
  place: string;
  style: string;
  blurb: string;
  /** How many visitors may be inside at once; everyone else queues outside. */
  capacity: number;
  door: { halfWidth: number; height: number };
  stands: Stand[];
}

const LEFT = Math.PI / 2;
const RIGHT = -Math.PI / 2;

export const CHURCHES: ChurchInfo[] = [
  {
    id: 'town',
    name: 'Votive Town',
    place: 'A café town',
    style: 'Cafés, cooking and a little chapel',
    blurb: 'Stroll a square of cafés, learn real recipes at the counters, and light a candle in the chapel at the top of the street.',
    capacity: 12,
    door: { halfWidth: 1, height: 2.8 },
    // Same chapel as Saint-Martin, so the same stand.
    stands: [{ id: 'mary', name: 'Altar of Our Lady', x: -2.3, z: 15.5, rotY: LEFT }],
  },
  {
    id: 'notre-dame',
    name: 'Notre-Dame',
    place: 'Paris',
    style: 'Gothic cathedral',
    blurb: 'Rose windows, a 33 m ribbed vault and six side chapels, at the real scale of the cathedral.',
    capacity: 50,
    door: { halfWidth: 3, height: 10 },
    stands: [
      { id: 'anne', name: 'Chapel of Saint Anne', x: -22.3, z: 21, rotY: LEFT },
      { id: 'joseph', name: 'Chapel of Saint Joseph', x: -22.3, z: 39, rotY: LEFT },
      { id: 'therese', name: 'Chapel of Saint Thérèse', x: -22.3, z: 51, rotY: LEFT },
      { id: 'michael', name: 'Chapel of Saint Michael', x: 22.3, z: 21, rotY: RIGHT },
      { id: 'francis', name: 'Chapel of Saint Francis', x: 22.3, z: 39, rotY: RIGHT },
      { id: 'peace', name: 'Chapel of Our Lady of Peace', x: 22.3, z: 51, rotY: RIGHT },
    ],
  },
  {
    id: 'village',
    name: 'Saint-Martin',
    place: 'A Burgundy village',
    style: 'Romanesque chapel',
    blurb: 'Thick lime-washed walls, round arches, a timber roof and a single candle stand. Room for twelve.',
    capacity: 12,
    door: { halfWidth: 1, height: 2.8 },
    stands: [{ id: 'mary', name: 'Altar of Our Lady', x: -2.3, z: 15.5, rotY: LEFT }],
  },
  {
    id: 'byzantine',
    name: 'Holy Wisdom',
    place: 'Constantinople',
    style: 'Byzantine basilica',
    blurb: 'A great dome ringed with windows, gold mosaics, and oil lamps hung low over a marble floor.',
    capacity: 40,
    door: { halfWidth: 2.5, height: 7 },
    stands: [
      { id: 'theotokos', name: 'Icon of the Theotokos', x: -18.3, z: 14, rotY: LEFT },
      { id: 'nicholas', name: 'Icon of Saint Nicholas', x: -18.3, z: 26, rotY: LEFT },
      { id: 'pantocrator', name: 'Icon of Christ Pantocrator', x: 18.3, z: 14, rotY: RIGHT },
      { id: 'george', name: 'Icon of Saint George', x: 18.3, z: 26, rotY: RIGHT },
    ],
  },
  {
    id: 'baroque',
    name: 'San Carlo',
    place: 'Rome',
    style: 'Baroque church',
    blurb: 'White stucco and gold, a painted sky on the barrel vault, and a gilded altarpiece.',
    capacity: 30,
    door: { halfWidth: 2, height: 6 },
    stands: [
      { id: 'ignatius', name: 'Chapel of Saint Ignatius', x: -11.3, z: 12, rotY: LEFT },
      { id: 'family', name: 'Chapel of the Holy Family', x: -11.3, z: 28, rotY: LEFT },
      { id: 'cecilia', name: 'Chapel of Saint Cecilia', x: 11.3, z: 12, rotY: RIGHT },
      { id: 'heart', name: 'Chapel of the Sacred Heart', x: 11.3, z: 28, rotY: RIGHT },
    ],
  },
  {
    id: 'concrete',
    name: 'Chapel of Light',
    place: 'A hillside',
    style: 'Modern concrete chapel',
    blurb: 'Raw concrete, wooden benches, and a cross of daylight cut through the end wall.',
    capacity: 15,
    door: { halfWidth: 1.2, height: 3.2 },
    stands: [{ id: 'light', name: 'The Light Wall', x: 2.85, z: 19, rotY: RIGHT }],
  },
];

export const DEFAULT_CHURCH: ChurchId = 'town';

export function churchById(id: unknown): ChurchInfo | undefined {
  return CHURCHES.find((c) => c.id === id);
}
