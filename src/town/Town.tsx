import { useMemo } from 'react';
import { MeshStandardMaterial } from 'three';
import { bulb, flameGlow, iron, oak } from '../world/materials.ts';
import { signTexture, stripeTexture } from '../world/textures.ts';
import { CAFE_DEPTH, CAFE_WIDTH, CAFES, COUNTER_OUT, STREET_HALF, type Cafe } from './cafes.ts';

// The town's high street, running south from the chapel door: cafés on both
// sides, a fountain in the middle, lamps and flower boxes. Built in a soft,
// toy-like style, so it stays light enough for phones.

const FOUNTAIN = { x: 0, z: -24, r: 2.6 };
const LAMPS_Z = [-6, -22, -40, -54];
/** The quiet houses at the bottom of the street, past the cafés. */
const HOUSES: { side: -1 | 1; z: number; wall: string; roof: string }[] = [
  { side: -1, z: -52, wall: '#e9d7b9', roof: '#8a4b3a' },
  { side: 1, z: -52, wall: '#cfdbe0', roof: '#5a6a7a' },
];

export function Town() {
  return (
    <group>
      {CAFES.map((c) => (
        <CafeFront key={c.id} cafe={c} />
      ))}
      {HOUSES.map((h) => (
        <House key={`${h.side},${h.z}`} {...h} />
      ))}
      <Fountain />
      {LAMPS_Z.flatMap((z) => [-1, 1].map((s) => <Lamp key={`${s},${z}`} x={s * (STREET_HALF - 0.6)} z={z} />))}
    </group>
  );
}

function CafeFront({ cafe }: { cafe: Cafe }) {
  const s = cafe.side;
  const m = useMemo(
    () => ({
      wall: new MeshStandardMaterial({ color: cafe.wall, roughness: 0.9 }),
      trim: new MeshStandardMaterial({ color: cafe.trim, roughness: 0.6 }),
      awning: new MeshStandardMaterial({ map: stripeTexture(cafe.awning[0], cafe.awning[1]), roughness: 0.8 }),
      sign: new MeshStandardMaterial({
        map: signTexture(cafe.name, cafe.trim, cafe.awning[1]),
        roughness: 0.6,
        emissive: '#ffffff',
        emissiveIntensity: 0.15,
      }),
      window: new MeshStandardMaterial({ color: '#ffd9a0', emissive: '#ffb860', emissiveIntensity: 0.6, roughness: 0.2 }),
      roof: new MeshStandardMaterial({ color: cafe.trim, roughness: 0.8 }),
    }),
    [cafe],
  );
  const H = 8;
  // Everything below is in the café's own frame: the front faces +x at x = 0,
  // the building runs back to -CAFE_DEPTH, and z runs along the street.
  const front = 0;
  return (
    <group position={[s * STREET_HALF, 0, cafe.z]} rotation-y={s === 1 ? Math.PI : 0}>
      <mesh position={[-CAFE_DEPTH / 2, H / 2, 0]} material={m.wall}>
        <boxGeometry args={[CAFE_DEPTH, H, CAFE_WIDTH]} />
      </mesh>
      {/* Roof: a dark slab with a little overhang */}
      <mesh position={[-CAFE_DEPTH / 2, H + 0.25, 0]} material={m.roof}>
        <boxGeometry args={[CAFE_DEPTH + 0.6, 0.5, CAFE_WIDTH + 0.6]} />
      </mesh>
      {/* Shopfront: painted trim, a door and two big lit windows */}
      <mesh position={[front + 0.06, 1.7, 0]} material={m.trim}>
        <boxGeometry args={[0.12, 3.4, CAFE_WIDTH - 1]} />
      </mesh>
      {[-3.2, 3.2].map((z) => (
        <mesh key={z} position={[front + 0.13, 1.75, z]} rotation-y={Math.PI / 2} material={m.window}>
          <planeGeometry args={[3.6, 2.2]} />
        </mesh>
      ))}
      <mesh position={[front + 0.13, 1.25, 0]} rotation-y={Math.PI / 2}>
        <planeGeometry args={[1.3, 2.4]} />
        <meshStandardMaterial color="#3a2a20" roughness={0.7} />
      </mesh>
      {/* Upstairs windows */}
      {[-3.5, 0, 3.5].map((z) => (
        <mesh key={z} position={[front + 0.02, 5.8, z]} rotation-y={Math.PI / 2}>
          <planeGeometry args={[1.3, 1.7]} />
          <meshStandardMaterial color="#5a6e80" roughness={0.3} />
        </mesh>
      ))}
      {/* Sign board above the awning */}
      <mesh position={[front + 0.14, 4.25, 0]} rotation-y={Math.PI / 2} material={m.sign}>
        <planeGeometry args={[7, 1.5]} />
      </mesh>
      {/* Striped awning, sloping down toward the street */}
      <mesh position={[front + 0.9, 3.25, 0]} rotation-z={-0.45} material={m.awning}>
        <boxGeometry args={[2, 0.05, CAFE_WIDTH - 1.5]} />
      </mesh>
      <Counter at={COUNTER_OUT} trim={m.trim} />
      {/* Two little tables out front, either side of the counter */}
      {[-4, 4].map((z) => (
        <Table key={z} x={2.8} z={z} />
      ))}
      {/* Flower boxes under the windows */}
      {[-3.2, 3.2].map((z) => (
        <group key={z} position={[front + 0.35, 0.55, z]}>
          <mesh material={oak}>
            <boxGeometry args={[0.4, 0.3, 3.4]} />
          </mesh>
          <mesh position={[0, 0.25, 0]}>
            <boxGeometry args={[0.35, 0.25, 3.3]} />
            <meshStandardMaterial color={cafe.awning[0] === '#b0476a' ? '#e8789a' : '#d9606a'} roughness={1} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** The outdoor counter where you cook: a wooden bar with a coffee machine and a cake stand. */
function Counter({ at, trim }: { at: number; trim: MeshStandardMaterial }) {
  return (
    <group position={[at, 0, 0]}>
      <mesh position={[0, 0.5, 0]} material={trim}>
        <boxGeometry args={[0.7, 1, 2.4]} />
      </mesh>
      <mesh position={[0, 1.03, 0]} material={oak}>
        <boxGeometry args={[0.8, 0.06, 2.6]} />
      </mesh>
      {/* Espresso machine */}
      <mesh position={[0, 1.28, -0.6]}>
        <boxGeometry args={[0.45, 0.44, 0.55]} />
        <meshStandardMaterial color="#c9ccd0" metalness={0.8} roughness={0.25} />
      </mesh>
      {/* Cake stand with a dome */}
      <mesh position={[0, 1.12, 0.55]}>
        <cylinderGeometry args={[0.22, 0.22, 0.04, 20]} />
        <meshStandardMaterial color="#f4efe6" />
      </mesh>
      <mesh position={[0, 1.2, 0.55]}>
        <cylinderGeometry args={[0.15, 0.15, 0.12, 16]} />
        <meshStandardMaterial color="#e9b9a0" roughness={0.8} />
      </mesh>
      <mesh position={[0, 1.15, 0.55]}>
        <sphereGeometry args={[0.24, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#ffffff" transparent opacity={0.25} roughness={0.05} />
      </mesh>
    </group>
  );
}

function Table({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.74, 0]}>
        <cylinderGeometry args={[0.4, 0.4, 0.04, 20]} />
        <meshStandardMaterial color="#f4efe6" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.37, 0]} material={iron}>
        <cylinderGeometry args={[0.03, 0.03, 0.74, 8]} />
      </mesh>
      {[-0.65, 0.65].map((dz) => (
        <group key={dz} position={[0, 0, dz]}>
          <mesh position={[0, 0.45, 0]} material={iron}>
            <cylinderGeometry args={[0.2, 0.2, 0.04, 16]} />
          </mesh>
          <mesh position={[0, 0.22, 0]} material={iron}>
            <cylinderGeometry args={[0.02, 0.02, 0.45, 6]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function House({ side, z, wall, roof }: { side: -1 | 1; z: number; wall: string; roof: string }) {
  const x = side * (STREET_HALF + CAFE_DEPTH / 2);
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 4, 0]}>
        <boxGeometry args={[CAFE_DEPTH, 8, CAFE_WIDTH]} />
        <meshStandardMaterial color={wall} roughness={0.9} />
      </mesh>
      <mesh position={[0, 9, 0]} rotation-x={Math.PI / 2} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[3.4, 3.4, CAFE_WIDTH + 0.4, 3, 1]} />
        <meshStandardMaterial color={roof} roughness={0.85} />
      </mesh>
    </group>
  );
}

function Fountain() {
  return (
    <group position={[FOUNTAIN.x, 0, FOUNTAIN.z]}>
      <mesh position={[0, 0.3, 0]}>
        <cylinderGeometry args={[FOUNTAIN.r, FOUNTAIN.r + 0.1, 0.6, 32]} />
        <meshStandardMaterial color="#d8cdb8" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.58, 0]} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[FOUNTAIN.r - 0.2, 32]} />
        <meshStandardMaterial color="#7fb6c8" roughness={0.1} metalness={0.2} />
      </mesh>
      <mesh position={[0, 1.3, 0]}>
        <cylinderGeometry args={[0.25, 0.35, 1.4, 16]} />
        <meshStandardMaterial color="#d8cdb8" roughness={0.8} />
      </mesh>
      <mesh position={[0, 2.05, 0]}>
        <cylinderGeometry args={[0.9, 0.5, 0.2, 24]} />
        <meshStandardMaterial color="#d8cdb8" roughness={0.8} />
      </mesh>
      <mesh position={[0, 2.4, 0]}>
        <sphereGeometry args={[0.35, 16, 12]} />
        <meshStandardMaterial color="#bfe3ef" transparent opacity={0.6} roughness={0.05} />
      </mesh>
    </group>
  );
}

function Lamp({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 1.7, 0]} material={iron}>
        <cylinderGeometry args={[0.05, 0.08, 3.4, 8]} />
      </mesh>
      <mesh position={[0, 3.55, 0]} material={bulb}>
        <sphereGeometry args={[0.18, 12, 10]} />
      </mesh>
      <sprite position={[0, 3.55, 0]} scale={0.9} material={flameGlow} />
    </group>
  );
}

/** Obstacles for the town, in the shape the grounds expect. */
export const TOWN_OBSTACLES = [
  ...[...CAFES, ...HOUSES].map((b) => ({
    x: b.side * (STREET_HALF + CAFE_DEPTH / 2),
    z: b.z,
    hw: CAFE_DEPTH / 2,
    hd: CAFE_WIDTH / 2,
  })),
  // Counters and café tables.
  ...CAFES.flatMap((c) => [
    { x: c.side * (STREET_HALF - COUNTER_OUT), z: c.z, hw: 0.4, hd: 1.3 },
    ...[-4, 4].map((dz) => ({ x: c.side * (STREET_HALF - 2.8), z: c.z + dz, r: 0.9 })),
  ]),
  { x: FOUNTAIN.x, z: FOUNTAIN.z, r: FOUNTAIN.r },
  ...LAMPS_Z.flatMap((z) => [-1, 1].map((s) => ({ x: s * (STREET_HALF - 0.6), z, r: 0.15 }))),
];
