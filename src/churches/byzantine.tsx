import { useMemo } from 'react';
import { DoubleSide, MeshStandardMaterial, Path, PlaneGeometry, Shape, ShapeGeometry, SphereGeometry, Vector2 } from 'three';
import { churchById } from '../../shared/churches.ts';
import { range } from '../../shared/layout.ts';
import { Doors } from '../world/Furniture.tsx';
import { band, both, metreUV, mirror, roundArch, Slab, wall, type Opening } from '../world/geometry.tsx';
import { bulb, daylight, flameGlow, gold, iconPaint, iron, marble, once } from '../world/materials.ts';
import { ashlarTexture, goldMosaicTexture, marbleTexture, opusSectileTexture, tile } from '../world/textures.ts';
import type { ChurchWorld, Shaft } from './types.ts';

// A domed basilica after Hagia Sophia: a square central bay under a great
// dome ringed with forty windows, lower aisles and narthex under flat gold
// ceilings, and an apse with a gilded half-dome.

const HW = 20;
const T = 1.2;
const L = 40;
const LOW = 14; // aisle and narthex ceilings
const DOME_BASE = 24.5;
const DOME_R = 11.5;
const DOME_Z = 20;
const BAY = { x: 12, z0: 8, z1: 32 };
const APSE_R = 6;
const APSE_H = 8;

const PIERS: [number, number][] = [
  [-BAY.x, BAY.z0],
  [BAY.x, BAY.z0],
  [-BAY.x, BAY.z1],
  [BAY.x, BAY.z1],
];

const TYMPANUM_WINDOWS: Opening[] = [-7, -3.5, 0, 3.5, 7].map((at) => ({ at, halfWidth: 0.6, spring: 4.5, sill: 2.6, kind: 'round' }));

const mats = once(() => {
  const brick = ashlarTexture('#b88a6a', 31, 8, 16);
  return {
    brick: new MeshStandardMaterial({ map: tile(brick.map, 2.4), bumpMap: tile(brick.bump, 2.4), bumpScale: 1.2, roughness: 0.95 }),
    mosaic: new MeshStandardMaterial({
      map: tile(goldMosaicTexture(32), 1),
      color: '#ffffff',
      metalness: 0.85,
      roughness: 0.35,
      emissive: '#6a4410',
      emissiveIntensity: 0.55,
      side: DoubleSide,
    }),
    revetment: new MeshStandardMaterial({ map: tile(marbleTexture('#cfc8b8', 'rgba(90,110,95,0.45)', 33), 1.6, 2.4), roughness: 0.25 }),
    floor: new MeshStandardMaterial({ map: tile(opusSectileTexture(34), 4), roughness: 0.3 }),
    porphyry: new MeshStandardMaterial({ color: '#6a2430', roughness: 0.3 }),
    lead: new MeshStandardMaterial({ color: '#77808a', roughness: 0.55, metalness: 0.35 }),
    water: new MeshStandardMaterial({ color: '#3c5a66', roughness: 0.05, metalness: 0.4 }),
  };
});

function Basilica({ doorsOpen }: { doorsOpen: boolean }) {
  const m = mats();
  const front = useMemo(() => wall(-HW - T, HW + T, LOW, 1, [{ at: 0, halfWidth: 2.5, spring: 4.5, kind: 'round' }]), []);
  // The apse arch stops just short of the ceiling so the outline never touches the wall's top edge.
  const back = useMemo(() => wall(-HW - T, HW + T, LOW, T, [{ at: 0, halfWidth: APSE_R, spring: APSE_H - 0.1, kind: 'round' }]), []);
  const tympanum = useMemo(() => wall(-BAY.x, BAY.x, DOME_BASE - LOW, 0.8, TYMPANUM_WINDOWS), []);
  const tympanumLining = useMemo(() => wall(-BAY.x, BAY.x, DOME_BASE - LOW, 0.02, TYMPANUM_WINDOWS), []);
  const arch = useMemo(() => band(roundArch(10.5, 32, DOME_BASE - LOW - 1.4), 0.7, 0.3), []);
  const pendentives = useMemo(() => {
    const s = new Shape([new Vector2(-BAY.x, -12), new Vector2(BAY.x, -12), new Vector2(BAY.x, 12), new Vector2(-BAY.x, 12)]);
    s.holes.push(new Path().absarc(0, 0, DOME_R, 0, Math.PI * 2, false));
    return new ShapeGeometry(s, 48);
  }, []);
  const dome = useMemo(() => new SphereGeometry(DOME_R, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.75, 1), []);
  const outerDome = useMemo(() => new SphereGeometry(DOME_R + 0.6, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.72, 1), []);
  const apseCap = useMemo(() => new SphereGeometry(APSE_R, 32, 12, 0, Math.PI, 0, Math.PI / 2), []);
  const floor = useMemo(() => metreUV(new PlaneGeometry(HW * 2, L + APSE_R), HW * 2, L + APSE_R), []);
  const lining = useMemo(() => metreUV(new PlaneGeometry(L, 7), L, 7), []);
  const goldLining = useMemo(() => metreUV(new PlaneGeometry(L, LOW - 7), L, LOW - 7), []);

  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.01, (L + APSE_R) / 2]} geometry={floor} material={m.floor} />
      {/* The omphalion: a great disc of porphyry under the dome */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.015, DOME_Z]} material={m.porphyry}>
        <circleGeometry args={[2.6, 48]} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.016, DOME_Z]} material={gold}>
        <ringGeometry args={[2.6, 2.8, 48]} />
      </mesh>

      <mesh geometry={front} position-z={-1} material={m.brick} />
      <Doors open={doorsOpen} halfWidth={2.5} height={7} />
      <mesh geometry={back} position-z={L} material={m.brick} />
      {both((s) => (
        <>
          <Slab x={mirror([HW, HW + T], s)} y={[0, LOW]} z={[-1, L + T]} m={m.brick} />
          {/* Marble revetment below, gold mosaic above */}
          <mesh geometry={lining} position={[s * (HW - 0.02), 3.5, L / 2]} rotation-y={-s * (Math.PI / 2)} material={m.revetment} />
          <mesh geometry={goldLining} position={[s * (HW - 0.02), 7 + (LOW - 7) / 2, L / 2]} rotation-y={-s * (Math.PI / 2)} material={m.mosaic} />
          {/* Clerestory windows along the aisles */}
          {range(4, 36, 8).map((z) => (
            <mesh key={z} position={[s * (HW - 0.04), 10.5, z]} rotation-y={-s * (Math.PI / 2)} material={daylight}>
              <planeGeometry args={[1.2, 2.4]} />
            </mesh>
          ))}
          {/* Outer buttress towers at the corners */}
          <Slab x={mirror([HW + T, HW + T + 3], s)} y={[0, 22]} z={[-1, 3]} m={m.brick} />
          <Slab x={mirror([HW + T, HW + T + 3], s)} y={[0, 22]} z={[L - 3, L + T]} m={m.brick} />
        </>
      ))}

      {/* Low gold ceilings over the aisles, narthex and sanctuary */}
      {both((s) => (
        <Slab x={mirror([BAY.x, HW + T], s)} y={[LOW, LOW + 0.5]} z={[-1, L + T]} m={m.mosaic} />
      ))}
      <Slab x={[-BAY.x, BAY.x]} y={[LOW, LOW + 0.5]} z={[-1, BAY.z0]} m={m.mosaic} />
      <Slab x={[-BAY.x, BAY.x]} y={[LOW, LOW + 0.5]} z={[BAY.z1, L + T]} m={m.mosaic} />

      {/* The four great piers */}
      {PIERS.map(([x, z]) => (
        <Slab key={`${x},${z}`} x={[x - 1.5, x + 1.5]} y={[0, DOME_BASE]} z={[z - 1.5, z + 1.5]} m={m.revetment} />
      ))}

      {/* Tympanum walls closing the four great arches, gilded on the inside */}
      {(
        [
          [0, BAY.z0 - 0.4, 0],
          [0, BAY.z1 - 0.4, 0],
          [-BAY.x - 0.4, DOME_Z, Math.PI / 2],
          [BAY.x - 0.4, DOME_Z, Math.PI / 2],
        ] as const
      ).map(([x, z, ry], i) => {
        // The wall spans local z 0–0.8; gild whichever face looks into the dome bay.
        const innerAtFar = ry ? x < 0 : z < DOME_Z;
        return (
          <group key={i} position={[x, LOW, z]} rotation-y={ry}>
            <mesh geometry={tympanum} material={m.brick} />
            <mesh geometry={tympanumLining} position-z={innerAtFar ? 0.82 : -0.04} material={m.mosaic} />
            <mesh geometry={arch} position-z={innerAtFar ? 0.82 : -0.35} material={gold} />
          </group>
        );
      })}
      {TYMPANUM_WINDOWS.flatMap((o) =>
        [
          [o.at, BAY.z0 - 0.42, 0],
          [o.at, BAY.z1 + 0.42, 0],
          [-BAY.x - 0.42, DOME_Z + o.at, Math.PI / 2],
          [BAY.x + 0.42, DOME_Z + o.at, Math.PI / 2],
        ].map(([x, z, ry], i) => (
          <mesh key={`${o.at}-${i}`} position={[x, LOW + 3.8, z]} rotation-y={ry} material={daylight}>
            <planeGeometry args={[1.2, 2.6]} />
          </mesh>
        )),
      )}

      {/* Pendentives, the dome with its ring of forty windows, and Christ at the crown */}
      <mesh geometry={pendentives} position={[0, DOME_BASE, DOME_Z]} rotation-x={Math.PI / 2} material={m.mosaic} />
      <mesh geometry={dome} position={[0, DOME_BASE, DOME_Z]} material={m.mosaic} />
      <mesh geometry={outerDome} position={[0, DOME_BASE + 0.2, DOME_Z]} material={m.lead} />
      <mesh position={[0, DOME_BASE + 0.4, DOME_Z]} material={m.brick}>
        <cylinderGeometry args={[DOME_R + 0.7, DOME_R + 0.7, 1, 40, 1, true]} />
      </mesh>
      {[...Array(40)].map((_, i) => {
        const a = (i / 40) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.sin(a) * (DOME_R - 0.1), DOME_BASE + 0.7, DOME_Z + Math.cos(a) * (DOME_R - 0.1)]} rotation-y={a + Math.PI} material={daylight}>
            <planeGeometry args={[0.6, 1]} />
          </mesh>
        );
      })}
      <mesh position={[0, DOME_BASE + DOME_R * 0.75 - 0.05, DOME_Z]} rotation-x={Math.PI / 2} material={iconPaint}>
        <circleGeometry args={[2.4, 40]} />
      </mesh>
      <mesh position={[0, DOME_BASE + DOME_R * 0.75 - 0.06, DOME_Z]} rotation-x={Math.PI / 2} material={gold}>
        <ringGeometry args={[2.4, 2.75, 40]} />
      </mesh>

      {/* Apse with a gilded half-dome, and the altar under a ciborium */}
      <mesh position={[0, APSE_H / 2, L + T]} material={m.revetment}>
        <cylinderGeometry args={[APSE_R, APSE_R, APSE_H, 32, 1, true, -Math.PI / 2, Math.PI]} />
      </mesh>
      <mesh position={[0, APSE_H / 2, L + T]} material={m.brick}>
        <cylinderGeometry args={[APSE_R + 0.8, APSE_R + 0.8, APSE_H, 32, 1, true, -Math.PI / 2, Math.PI]} />
      </mesh>
      <mesh geometry={apseCap} position={[0, APSE_H, L + T]} material={m.mosaic} />
      <mesh position={[0, APSE_H + 0.3, L + T]} material={m.lead} scale={[1, 0.85, 1]}>
        <sphereGeometry args={[APSE_R + 0.8, 32, 12, 0, Math.PI, 0, Math.PI / 2]} />
      </mesh>
      {[-3, 0, 3].map((x) => (
        <mesh key={x} position={[x, 4.2, L + T + Math.sqrt(APSE_R ** 2 - x * x) - 0.08]} rotation-y={Math.PI - Math.asin(x / APSE_R)} material={daylight}>
          <planeGeometry args={[0.8, 2]} />
        </mesh>
      ))}
      <Ciborium />
      <Templon />
      <Lamps />
      <Fountain />
    </group>
  );
}

/** A canopy on four columns over the altar. */
function Ciborium() {
  const z = L + 2.2;
  return (
    <group position={[0, 0, z]}>
      <mesh position={[0, 0.55, 0]} material={marble}>
        <boxGeometry args={[1.8, 1.1, 1]} />
      </mesh>
      {[-1.4, 1.4].flatMap((x) =>
        [-1.1, 1.1].map((dz) => (
          <mesh key={`${x},${dz}`} position={[x, 2.2, dz]} material={marble}>
            <cylinderGeometry args={[0.12, 0.14, 4.4, 12]} />
          </mesh>
        )),
      )}
      <mesh position={[0, 4.6, 0]} material={gold}>
        <boxGeometry args={[3.2, 0.4, 2.6]} />
      </mesh>
      <mesh position={[0, 5.4, 0]} material={gold}>
        <coneGeometry args={[1.9, 1.4, 8]} />
      </mesh>
      <pointLight position={[0, 3.5, -1.5]} color="#ffc070" intensity={40} distance={16} decay={2} />
    </group>
  );
}

/** A low marble screen before the sanctuary, hung with icons. */
function Templon() {
  const z = BAY.z1 + 4;
  return (
    <group position={[0, 0, z]}>
      {both((s) => (
        <group>
          <mesh position={[s * 4.5, 0.6, 0]} material={marble}>
            <boxGeometry args={[6, 1.2, 0.2]} />
          </mesh>
          {[2, 4.5, 7].map((x) => (
            <mesh key={x} position={[s * x, 1.9, 0]} material={marble}>
              <cylinderGeometry args={[0.1, 0.1, 2.6, 10]} />
            </mesh>
          ))}
          {[3.25, 5.75].map((x) => (
            <group key={x} position={[s * x, 2.2, -0.12]}>
              <mesh material={gold}>
                <boxGeometry args={[1.1, 1.5, 0.05]} />
              </mesh>
              <mesh position-z={-0.03} rotation-y={Math.PI} material={iconPaint}>
                <planeGeometry args={[0.9, 1.3]} />
              </mesh>
            </group>
          ))}
        </group>
      ))}
      <mesh position={[0, 3.25, 0]} material={marble}>
        <boxGeometry args={[14.4, 0.25, 0.3]} />
      </mesh>
    </group>
  );
}

/** Polykandela: iron rings of glass oil lamps hung low on long chains. */
function Lamps() {
  const rings = useMemo(
    () => [
      { x: 0, z: DOME_Z, r: 4, n: 28, y: 4.6 },
      ...[...Array(8)].map((_, i) => {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
        return { x: Math.sin(a) * 8.2, z: DOME_Z + Math.cos(a) * 8.2, r: 1.1, n: 10, y: 3.8 };
      }),
    ],
    [],
  );
  return (
    <group>
      {rings.map((ring, i) => (
        <group key={i} position={[ring.x, ring.y, ring.z]}>
          <mesh rotation-x={Math.PI / 2} material={iron}>
            <torusGeometry args={[ring.r, 0.035, 6, 40]} />
          </mesh>
          <mesh position={[0, (DOME_BASE - ring.y) / 2, 0]} material={iron}>
            <cylinderGeometry args={[0.015, 0.015, DOME_BASE - ring.y, 4]} />
          </mesh>
          {[...Array(ring.n)].map((_, k) => {
            const a = (k / ring.n) * Math.PI * 2;
            return (
              <group key={k} position={[Math.cos(a) * ring.r, 0.06, Math.sin(a) * ring.r]}>
                <mesh material={bulb}>
                  <sphereGeometry args={[0.045, 6, 6]} />
                </mesh>
                <sprite scale={0.32} material={flameGlow} />
              </group>
            );
          })}
          {(i === 0 || i % 2 === 1) && (
            <pointLight color="#ffc070" intensity={i === 0 ? 90 : 22} distance={i === 0 ? 26 : 12} decay={1.8} position-y={-0.3} />
          )}
        </group>
      ))}
    </group>
  );
}

/** A marble fountain (phiale) in the forecourt, for washing before entering. */
function Fountain() {
  const m = mats();
  return (
    <group position={[0, 0, -20]}>
      <mesh position={[0, 0.35, 0]} material={marble}>
        <cylinderGeometry args={[2.3, 2.4, 0.7, 8]} />
      </mesh>
      <mesh position={[0, 0.66, 0]} material={m.water}>
        <cylinderGeometry args={[2.05, 2.05, 0.04, 8]} />
      </mesh>
      <mesh position={[0, 1.2, 0]} material={marble}>
        <cylinderGeometry args={[0.18, 0.25, 1.4, 10]} />
      </mesh>
      <mesh position={[0, 1.95, 0]} material={marble}>
        <cylinderGeometry args={[0.6, 0.3, 0.2, 10]} />
      </mesh>
    </group>
  );
}

// Sun from the south-west catches the dome windows on that side.
const SHAFTS: Shaft[] = [
  ...[110, 140, 170, 200, 230, 260].map((deg): Shaft => {
    const a = (deg * Math.PI) / 180;
    const x = Math.sin(a) * DOME_R;
    const z = DOME_Z + Math.cos(a) * DOME_R;
    return { from: [x, DOME_BASE + 0.7, z], to: [x * 0.25 + 4, 0, DOME_Z + (z - DOME_Z) * 0.25 + 3], width: 1.1, color: '#fff0c8', strength: 0.9 };
  }),
  ...[16, 20, 24].map((z): Shaft => ({ from: [-BAY.x, LOW + 3.8, z], to: [-BAY.x + 9, 0, z + 4.5], width: 1, color: '#ffe8bc', strength: 0.7 })),
];

export const byzantine: ChurchWorld = {
  info: churchById('byzantine')!,
  Building: Basilica,
  spawn: { x: 0, z: -40 },
  grounds: {
    minX: -50,
    maxX: 50,
    minZ: -70,
    surface: 'paving',
    surround: '#a39a83',
    trees: [-30, 30].flatMap((x) => [-10, -24, -38, -52].map((z) => ({ kind: 'cypress' as const, x, z }))),
    obstacles: [
      { x: 0, z: -20, r: 2.5 },
      ...[-30, 30].flatMap((x) => [-10, -24, -38, -52].map((z) => ({ x, z, r: 0.6 }))),
    ],
  },
  interior: {
    contains: (x, z) => (z < L ? Math.abs(x) < HW - 0.5 : Math.abs(x) < APSE_R - 0.5 && Math.hypot(x, z - L - T) < APSE_R - 0.5),
    obstacles: [
      ...PIERS.map(([x, z]) => ({ x, z, hw: 1.5, hd: 1.5 })),
      { x: 0, z: L + 2.2, hw: 1.6, hd: 1.3 },
      // The templon screen, with a gap in the middle
      { x: -4.5, z: BAY.z1 + 4, hw: 3, hd: 0.1 },
      { x: 4.5, z: BAY.z1 + 4, hw: 3, hd: 0.1 },
    ],
  },
  pews: [],
  standing: range(-9, 9, 1.6).flatMap((x) => range(10, 30, 1.6).map((z) => ({ x, z }))).filter((p) => Math.hypot(p.x, p.z - DOME_Z) > 3),
  light: { sky: '#c9d6e0', air: '#1d160d', insideSun: 0.15, insideHemi: 0.4, fogInside: 120 },
  shafts: SHAFTS,
  sound: { reverbSeconds: 9, music: 'chant' },
};
