import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BufferAttribute, Color, InstancedMesh, MeshStandardMaterial, Object3D, type Points } from 'three';
import { bulb, flameGlow, iron, oak } from '../world/materials.ts';
import { signTexture, stripeTexture } from '../world/textures.ts';
import { CAFE_DEPTH, CAFE_WIDTH, CAFES, COUNTER_OUT, STREET_HALF, type Cafe } from './cafes.ts';

// The town: a plaza in front of the chapel with a big Christmas tree, then a
// high street running south with cafés on both sides and a small fountain
// between them. Built in a soft, toy-like style, so it stays light on phones.

/** The open square in front of the chapel door. */
export const PLAZA = { halfWidth: 20, front: -2, back: -16 };
const TREE = { x: 0, z: -9, r: 3.2, height: 10 };
const FOUNTAIN = { x: 0, z: -34, r: 1.9 };
/** Street lamps in pairs along the high street, with lights strung between each pair. */
const LAMPS_Z = [-20, -34, -50, -64];
const PLAZA_LAMPS = [-1, 1].flatMap((s) => [-4, -15].map((z) => ({ x: s * 15, z })));
/** Benches round the tree, each facing it. */
const BENCHES = [
  { x: -7, z: -9, rotY: -Math.PI / 2 },
  { x: 7, z: -9, rotY: Math.PI / 2 },
  { x: -5, z: -14.5, rotY: Math.PI * 0.8 },
  { x: 5, z: -14.5, rotY: -Math.PI * 0.8 },
];
/** The quiet houses at the bottom of the street, past the cafés. */
const HOUSES: { side: -1 | 1; z: number; wall: string; roof: string }[] = [
  { side: -1, z: -62, wall: '#e9d7b9', roof: '#8a4b3a' },
  { side: 1, z: -62, wall: '#cfdbe0', roof: '#5a6a7a' },
];
const SNOW_ROOF = new MeshStandardMaterial({ color: '#f6f8fb', roughness: 1 });

export function Town() {
  return (
    <group>
      {CAFES.map((c) => (
        <CafeFront key={c.id} cafe={c} />
      ))}
      {HOUSES.map((h) => (
        <House key={`${h.side},${h.z}`} {...h} />
      ))}
      <ChristmasTree />
      <Fountain />
      {BENCHES.map((b) => (
        <Bench key={`${b.x},${b.z}`} {...b} />
      ))}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (PLAZA.halfWidth + 0.4), 0.5, (PLAZA.front + PLAZA.back) / 2]}>
          <boxGeometry args={[0.8, 1, PLAZA.front - PLAZA.back]} />
          <meshStandardMaterial color="#3f5a3a" roughness={1} />
        </mesh>
      ))}
      {LAMPS_Z.flatMap((z) => [-1, 1].map((s) => <Lamp key={`${s},${z}`} x={s * (STREET_HALF - 0.6)} z={z} />))}
      {PLAZA_LAMPS.map((l) => (
        <Lamp key={`${l.x},${l.z}`} {...l} />
      ))}
      <StringLights />
      <Snowfall />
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
      <mesh position={[-CAFE_DEPTH / 2, H + 0.56, 0]} material={SNOW_ROOF}>
        <boxGeometry args={[CAFE_DEPTH + 0.5, 0.12, CAFE_WIDTH + 0.5]} />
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
      <Wreath x={front + 0.2} y={2.05} />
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

/** A small stone fountain in the European manner: an octagonal basin, two bowls and a finial. */
function Fountain() {
  const stone = useMemo(() => new MeshStandardMaterial({ color: '#d9d0bf', roughness: 0.85 }), []);
  const water = useMemo(
    () => new MeshStandardMaterial({ color: '#9fcbd8', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.75 }),
    [],
  );
  // Falling water: a faint, thin veil, so the stone shows through.
  const falls = useMemo(
    () => new MeshStandardMaterial({ color: '#d8eef5', roughness: 0.1, transparent: true, opacity: 0.22, depthWrite: false }),
    [],
  );
  return (
    <group position={[FOUNTAIN.x, 0, FOUNTAIN.z]}>
      {/* Octagonal basin: a rim around the water */}
      <mesh position={[0, 0.28, 0]} material={stone}>
        <cylinderGeometry args={[FOUNTAIN.r, FOUNTAIN.r + 0.08, 0.56, 8, 1, true]} />
      </mesh>
      <mesh position={[0, 0.58, 0]} rotation-x={-Math.PI / 2} material={stone}>
        <ringGeometry args={[FOUNTAIN.r - 0.18, FOUNTAIN.r + 0.04, 8]} />
      </mesh>
      <mesh position={[0, 0.46, 0]} rotation-x={-Math.PI / 2} material={water}>
        <circleGeometry args={[FOUNTAIN.r - 0.16, 8]} />
      </mesh>
      {/* Pedestal, lower bowl, stem, upper bowl and finial */}
      <mesh position={[0, 0.95, 0]} material={stone}>
        <cylinderGeometry args={[0.16, 0.26, 1.1, 12]} />
      </mesh>
      <mesh position={[0, 1.55, 0]} material={stone}>
        <cylinderGeometry args={[0.85, 0.3, 0.25, 16]} />
      </mesh>
      <mesh position={[0, 1.66, 0]} rotation-x={-Math.PI / 2} material={water}>
        <circleGeometry args={[0.78, 16]} />
      </mesh>
      <mesh position={[0, 2.05, 0]} material={stone}>
        <cylinderGeometry args={[0.09, 0.13, 0.8, 10]} />
      </mesh>
      <mesh position={[0, 2.5, 0]} material={stone}>
        <cylinderGeometry args={[0.45, 0.14, 0.16, 14]} />
      </mesh>
      <mesh position={[0, 2.72, 0]} material={stone}>
        <sphereGeometry args={[0.12, 12, 10]} />
      </mesh>
      {/* Water spilling from each bowl */}
      <mesh position={[0, 2.03, 0]} material={falls}>
        <cylinderGeometry args={[0.46, 0.52, 0.9, 16, 1, true]} />
      </mesh>
      <mesh position={[0, 1.0, 0]} material={falls}>
        <cylinderGeometry args={[0.86, 0.95, 1.1, 16, 1, true]} />
      </mesh>
    </group>
  );
}

const BULB_COLORS = ['#ff4a3d', '#ffd24a', '#fff4e0', '#4ab0ff', '#ff7ab8'];
const dummy = new Object3D();
const tint = new Color();

/** A tall fir in tiers, hung with coloured lights and topped with a star. */
function ChristmasTree() {
  const bulbs = useRef<InstancedMesh>(null);
  const tiers = [
    { y: 2.2, r: TREE.r, h: 4 },
    { y: 4.6, r: TREE.r * 0.78, h: 3.6 },
    { y: 6.8, r: TREE.r * 0.55, h: 3.2 },
    { y: 8.6, r: TREE.r * 0.32, h: 2.4 },
  ];
  const BULBS = 90;
  useLayoutEffect(() => {
    const m = bulbs.current;
    if (!m) return;
    // Spiral the bulbs up the tree, sitting just outside each tier's cone.
    for (let i = 0; i < BULBS; i++) {
      const t = i / BULBS;
      const y = 1.2 + t * (TREE.height - 2);
      const r = TREE.r * (1 - t) * 0.95 + 0.15;
      const a = t * Math.PI * 2 * 7;
      dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      m.setColorAt(i, tint.set(BULB_COLORS[i % BULB_COLORS.length]));
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, []);
  return (
    <group position={[TREE.x, 0, TREE.z]}>
      <mesh position={[0, 0.6, 0]}>
        <cylinderGeometry args={[0.35, 0.45, 1.2, 10]} />
        <meshStandardMaterial color="#5a3d28" />
      </mesh>
      {/* A low round planter with a red ribbon */}
      <mesh position={[0, 0.35, 0]}>
        <cylinderGeometry args={[1.1, 1.2, 0.7, 20]} />
        <meshStandardMaterial color="#e9e2d4" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.5, 0]}>
        <cylinderGeometry args={[1.13, 1.13, 0.12, 20, 1, true]} />
        <meshStandardMaterial color="#b3202a" roughness={0.6} />
      </mesh>
      {tiers.map((t) => (
        <mesh key={t.y} position={[0, t.y, 0]}>
          <coneGeometry args={[t.r, t.h, 14]} />
          <meshStandardMaterial color="#24502f" roughness={0.95} />
        </mesh>
      ))}
      <instancedMesh ref={bulbs} args={[undefined, undefined, BULBS]} frustumCulled={false}>
        <sphereGeometry args={[0.09, 8, 8]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      {/* Star */}
      <mesh position={[0, TREE.height + 0.1, 0]} rotation-z={Math.PI / 4}>
        <octahedronGeometry args={[0.45]} />
        <meshBasicMaterial color="#ffd86a" toneMapped={false} />
      </mesh>
      <sprite position={[0, TREE.height + 0.1, 0]} scale={2.4} material={flameGlow} />
      <pointLight position={[0, 4, 0]} color="#ffcf8a" intensity={12} distance={16} decay={2} />
    </group>
  );
}

/** Warm bulbs strung across the street between each pair of lamps, sagging in the middle. */
function StringLights() {
  const ref = useRef<InstancedMesh>(null);
  const PER = 22;
  const count = LAMPS_Z.length * PER;
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    LAMPS_Z.forEach((z, row) => {
      for (let i = 0; i < PER; i++) {
        const t = i / (PER - 1);
        const x = (t - 0.5) * 2 * (STREET_HALF - 0.6);
        const y = 3.5 - Math.sin(t * Math.PI) * 0.9;
        dummy.position.set(x, y, z);
        dummy.updateMatrix();
        m.setMatrixAt(row * PER + i, dummy.matrix);
        m.setColorAt(row * PER + i, tint.set(i % 3 === 0 ? '#ffb347' : '#fff1cf'));
      }
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [PER]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false}>
      <sphereGeometry args={[0.07, 6, 6]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}

/** Slow, light snow over the whole town; each flake wraps back to the top when it lands. */
function Snowfall() {
  const ref = useRef<Points>(null);
  const FLAKES = 1800;
  const box = { x: 26, top: 22, z0: -76, z1: 6 };
  const positions = useMemo(() => {
    const p = new Float32Array(FLAKES * 3);
    for (let i = 0; i < FLAKES; i++) {
      p[i * 3] = (Math.random() * 2 - 1) * box.x;
      p[i * 3 + 1] = Math.random() * box.top;
      p[i * 3 + 2] = box.z0 + Math.random() * (box.z1 - box.z0);
    }
    return p;
  }, [box.x, box.top, box.z0, box.z1]);
  useFrame(({ clock }, dt) => {
    const pts = ref.current;
    if (!pts) return;
    const attr = pts.geometry.getAttribute('position') as BufferAttribute;
    const a = attr.array as Float32Array;
    const t = clock.elapsedTime;
    for (let i = 0; i < FLAKES; i++) {
      a[i * 3 + 1] -= dt * (0.6 + (i % 5) * 0.12);
      a[i * 3] += Math.sin(t * 0.7 + i) * dt * 0.25;
      if (a[i * 3 + 1] < 0) a[i * 3 + 1] = box.top;
    }
    attr.needsUpdate = true;
  });
  return (
    <points ref={ref} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color="#ffffff" size={0.09} transparent opacity={0.85} depthWrite={false} />
    </points>
  );
}

function Wreath({ x, y }: { x: number; y: number }) {
  return (
    <group position={[x, y, 0]} rotation-y={Math.PI / 2}>
      <mesh>
        <torusGeometry args={[0.28, 0.09, 8, 20]} />
        <meshStandardMaterial color="#2f5a35" roughness={1} />
      </mesh>
      <mesh position={[0, -0.28, 0.06]}>
        <sphereGeometry args={[0.08, 8, 8]} />
        <meshStandardMaterial color="#b3202a" />
      </mesh>
    </group>
  );
}

function Bench({ x, z, rotY }: { x: number; z: number; rotY: number }) {
  return (
    <group position={[x, 0, z]} rotation-y={rotY}>
      <mesh position={[0, 0.45, 0]} material={oak}>
        <boxGeometry args={[1.8, 0.07, 0.45]} />
      </mesh>
      <mesh position={[0, 0.8, 0.2]} material={oak}>
        <boxGeometry args={[1.8, 0.4, 0.06]} />
      </mesh>
      {[-0.75, 0.75].map((bx) => (
        <mesh key={bx} position={[bx, 0.22, 0]} material={iron}>
          <boxGeometry args={[0.06, 0.45, 0.45]} />
        </mesh>
      ))}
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
  { x: TREE.x, z: TREE.z, r: 1.3 },
  ...BENCHES.map((b) => ({ x: b.x, z: b.z, r: 0.8 })),
  ...LAMPS_Z.flatMap((z) => [-1, 1].map((s) => ({ x: s * (STREET_HALF - 0.6), z, r: 0.15 }))),
  ...PLAZA_LAMPS.map((l) => ({ ...l, r: 0.15 })),
];
