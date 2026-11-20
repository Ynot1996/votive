import { useMemo } from 'react';
import {
  CatmullRomCurve3,
  DoubleSide,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { churchById } from '../../shared/churches.ts';
import { range, type Pew } from '../../shared/layout.ts';
import { Doors, Pews } from '../world/Furniture.tsx';
import { both, metreUV, mirror, roundArch, Slab, sweep, wall, type Opening } from '../world/geometry.tsx';
import { daylight, flameGlow, gold, iron, bulb, marble, once, shadowRecess } from '../world/materials.ts';
import { checkerMarbleTexture, plasterTexture, skyFrescoTexture, tile } from '../world/textures.ts';
import type { ChurchWorld, Shaft } from './types.ts';

// A Roman Baroque church: a single wide nave under a barrel vault painted as
// an open sky, side chapels behind round arches, white stucco picked out in
// gold, and a high altar framed by twisted columns under a burst of glory.

const HW = 9;
const T = 1;
const L = 44;
const SPRING = 15; // where the vault begins
const CHAPEL_Z = [12, 28];
const CHAPEL = { depth: 4, halfWidth: 3.4, height: 11 };
const WINDOW_Z = [4, 20, 36];
const SANCTUARY = { halfWidth: 6, z0: L + 1, z1: L + 9, spring: 14 };

const OPENINGS: Opening[] = [
  ...CHAPEL_Z.map((at): Opening => ({ at, halfWidth: CHAPEL.halfWidth, spring: 7, kind: 'round' })),
  ...WINDOW_Z.map((at): Opening => ({ at, halfWidth: 1, spring: 12.5, sill: 9.5, kind: 'round' })),
];
const PEWS: Pew[] = range(5, 37, 1.15).flatMap((z) => [-4, 4].map((x) => ({ x, z, length: 4.6 })));

const mats = once(() => ({
  stucco: new MeshStandardMaterial({ map: tile(plasterTexture('#f2ece0', 41), 4), roughness: 0.8, side: DoubleSide }),
  sky: new MeshStandardMaterial({ map: skyFrescoTexture(42), roughness: 0.9, side: DoubleSide, emissive: '#2a2a30', emissiveIntensity: 0.4 }),
  floor: new MeshStandardMaterial({ map: tile(checkerMarbleTexture('#ece6da', '#2b2725', 43), 1.6), roughness: 0.2 }),
  roof: new MeshStandardMaterial({ color: '#7d858c', roughness: 0.6, metalness: 0.3, side: DoubleSide }),
  painting: new MeshStandardMaterial({ color: '#6b3a2a', roughness: 0.6, emissive: '#2a1008', emissiveIntensity: 0.6 }),
  glory: new MeshBasicMaterial({ color: '#ffd27a', toneMapped: false }),
}));

/** The facade's top edge, right to left: volutes rising to an upper storey with a triangular pediment. */
function facadeTop(): Vector2[] {
  const volute = Array.from({ length: 13 }, (_, i) => {
    const t = (i / 12) * (Math.PI / 2);
    return new Vector2(6.5 + 3.5 * Math.cos(t), SPRING + 7 * Math.sin(t));
  });
  const right = [new Vector2(HW + T, SPRING), ...volute, new Vector2(6.5, 24.5)];
  return [...right, new Vector2(0, 28), ...right.reverse().map((p) => new Vector2(-p.x, p.y))];
}

function Church({ doorsOpen }: { doorsOpen: boolean }) {
  const m = mats();
  const front = useMemo(() => wall(-HW - T, HW + T, 0, 1, [{ at: 0, halfWidth: 2, spring: 4, kind: 'round' }], facadeTop()), []);
  const side = useMemo(() => wall(0, L, SPRING, T, OPENINGS), []);
  const triumph = useMemo(() => wall(-HW - T, HW + T, 25, 1, [{ at: 0, halfWidth: SANCTUARY.halfWidth, spring: SANCTUARY.spring, kind: 'round' }]), []);
  const vault = useMemo(() => sweep(roundArch(HW, 40), 0, L, true), []);
  const roof = useMemo(() => sweep(roundArch(HW + T + 0.2, 40), -0.5, L + 1), []);
  const sanctuaryVault = useMemo(() => sweep(roundArch(SANCTUARY.halfWidth, 32), SANCTUARY.z0, SANCTUARY.z1), []);
  const floor = useMemo(() => metreUV(new PlaneGeometry(HW * 2, SANCTUARY.z1), HW * 2, SANCTUARY.z1), []);

  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.01, SANCTUARY.z1 / 2]} geometry={floor} material={m.floor} />
      <mesh geometry={front} position-z={-1} material={m.stucco} />
      <Facade />
      <Doors open={doorsOpen} halfWidth={2} height={6} />

      {both((s) => (
        <>
          <mesh geometry={side} position-x={s === 1 ? HW + T : -HW} rotation-y={-Math.PI / 2} material={m.stucco} />
          {WINDOW_Z.map((z) => (
            <mesh key={z} position={[s * (HW + T - 0.05), 11.5, z]} rotation-y={Math.PI / 2} material={daylight}>
              <planeGeometry args={[2, 4.2]} />
            </mesh>
          ))}
          {/* Cornice where the walls meet the vault, with a gilt moulding */}
          <Slab x={mirror([HW - 0.6, HW], s)} y={[SPRING - 0.8, SPRING]} z={[0, L]} m={m.stucco} />
          <Slab x={mirror([HW - 0.7, HW - 0.6], s)} y={[SPRING - 1, SPRING - 0.85]} z={[0, L]} m={gold} />
          {/* Paired pilasters with gilded capitals */}
          {[2, 7.6, 16.4, 23.6, 32.4, 40].map((z) => (
            <group key={z}>
              <Slab x={mirror([HW - 0.3, HW], s)} y={[0, SPRING - 1]} z={[z - 0.4, z + 0.4]} m={marble} />
              <Slab x={mirror([HW - 0.42, HW], s)} y={[SPRING - 1.7, SPRING - 1]} z={[z - 0.5, z + 0.5]} m={gold} />
            </group>
          ))}
          {CHAPEL_Z.map((z) => (
            <Chapel key={z} side={s} z={z} />
          ))}
        </>
      ))}

      <mesh geometry={vault} position-y={SPRING} material={m.sky} />
      {/* Transverse gilt bands across the vault */}
      {range(0, L, 11).map((z) => (
        <mesh key={z} position={[0, SPRING, z]} material={gold}>
          <torusGeometry args={[HW - 0.05, 0.12, 6, 48, Math.PI]} />
        </mesh>
      ))}
      {/* The vault's outer skin, seen from the piazza */}
      <mesh geometry={roof} position-y={SPRING} material={m.roof} />

      {/* Sanctuary: arch, narrower vault in gold, and the altarpiece */}
      <mesh geometry={triumph} position-z={L} material={m.stucco} />
      {both((s) => (
        <Slab x={mirror([SANCTUARY.halfWidth, SANCTUARY.halfWidth + 1], s)} y={[0, SANCTUARY.spring]} z={[SANCTUARY.z0, SANCTUARY.z1]} m={m.stucco} />
      ))}
      <mesh geometry={sanctuaryVault} position-y={SANCTUARY.spring} material={gold} />
      <Slab x={[-SANCTUARY.halfWidth - 1, SANCTUARY.halfWidth + 1]} y={[0, SANCTUARY.spring + SANCTUARY.halfWidth + 1]} z={[SANCTUARY.z1, SANCTUARY.z1 + 1]} m={m.stucco} />
      <Pews pews={PEWS} />
      <Altarpiece />
      <Chandeliers />
      <Obelisk />
    </group>
  );
}

/** A shallow chapel behind a round arch, with its own vaulted ceiling and gilt frame. */
function Chapel({ side, z }: { side: 1 | -1; z: number }) {
  const m = mats();
  const x0 = HW + T;
  const x1 = HW + T + CHAPEL.depth - 1;
  const hw = CHAPEL.halfWidth;
  return (
    <group>
      <Slab x={mirror([x1, x1 + 1], side)} y={[0, CHAPEL.height]} z={[z - hw - 0.6, z + hw + 0.6]} m={m.stucco} />
      {[-1, 1].map((k) => (
        <Slab key={k} x={mirror([x0, x1], side)} y={[0, CHAPEL.height]} z={k < 0 ? [z - hw - 0.6, z - hw] : [z + hw, z + hw + 0.6]} m={m.stucco} />
      ))}
      <Slab x={mirror([x0 - T, x1 + 1], side)} y={[CHAPEL.height - 0.6, CHAPEL.height]} z={[z - hw - 0.6, z + hw + 0.6]} m={m.stucco} />
      <Slab x={mirror([x1 - 0.06, x1], side)} y={[1.2, 4.6]} z={[z - 1.1, z + 1.1]} m={gold} />
      <pointLight position={[side * (x0 + 1), 6, z]} color="#ffd9a0" intensity={8} distance={10} decay={2} />
    </group>
  );
}

function Facade() {
  const front = -1;
  return (
    <group>
      {/* Lower order: six columns and a full entablature */}
      {[-8.6, -5.2, -3, 3, 5.2, 8.6].map((x) => (
        <group key={x}>
          <mesh position={[x, 6.3, front - 0.35]} material={marble}>
            <cylinderGeometry args={[0.42, 0.46, 12.6, 16]} />
          </mesh>
          <Slab x={[x - 0.6, x + 0.6]} y={[12, 12.6]} z={[front - 0.9, front]} m={gold} />
        </group>
      ))}
      <Slab x={[-HW - 1.5, HW + 1.5]} y={[12.6, 14.2]} z={[front - 0.9, front]} m={marble} />
      {/* Upper order: four columns, niches with statues, and the pediment */}
      {[-5.6, -3, 3, 5.6].map((x) => (
        <mesh key={x} position={[x, 19.3, front - 0.3]} material={marble}>
          <cylinderGeometry args={[0.32, 0.36, 10, 16]} />
        </mesh>
      ))}
      {both((s) => (
        <group position={[s * 4.3, 17, front - 0.02]}>
          <mesh rotation-y={Math.PI} material={shadowRecess}>
            <planeGeometry args={[1.5, 3.6]} />
          </mesh>
          <mesh position={[0, -0.2, -0.3]} material={marble}>
            <capsuleGeometry args={[0.35, 1.8, 4, 10]} />
          </mesh>
        </group>
      ))}
      <Slab x={[-7, 7]} y={[24.2, 24.8]} z={[front - 0.7, front]} m={marble} />
      {both((s) => (
        <mesh position={[s * 3.25, 26.3, front - 0.35]} rotation-z={-s * Math.atan2(3.5, 6.5)} material={marble}>
          <boxGeometry args={[7.6, 0.5, 0.7]} />
        </mesh>
      ))}
      {/* Window over the door, and the door surround */}
      <mesh position={[0, 9.4, front - 0.02]} rotation-y={Math.PI} material={shadowRecess}>
        <circleGeometry args={[1.3, 32]} />
      </mesh>
      <Slab x={[-2.6, -2]} y={[0, 6.6]} z={[front - 0.3, front]} m={marble} />
      <Slab x={[2, 2.6]} y={[0, 6.6]} z={[front - 0.3, front]} m={marble} />
      <Slab x={[-2.9, 2.9]} y={[6.6, 7.3]} z={[front - 0.4, front]} m={marble} />
    </group>
  );
}

/** Twisted (Solomonic) columns, a painted altarpiece, broken pediment, and a golden glory above. */
function Altarpiece() {
  const m = mats();
  const z = SANCTUARY.z1 - 0.8;
  const spirals = useMemo(() => {
    const parts = [-3.2, -2.2, 2.2, 3.2].map((x) => {
      const pts = Array.from({ length: 81 }, (_, i) => {
        const t = i / 80;
        const a = t * Math.PI * 2 * 5;
        return new Vector3(x + Math.cos(a) * 0.32, 1.2 + t * 7, z + Math.sin(a) * 0.32);
      });
      return new TubeGeometry(new CatmullRomCurve3(pts), 200, 0.1, 6);
    });
    return mergeGeometries(parts);
  }, [z]);
  return (
    <group>
      <Slab x={[-4, 4]} y={[0, 1.2]} z={[z - 0.6, z + 0.6]} m={marble} />
      <mesh position={[0, 0.55, z - 2]} material={marble}>
        <boxGeometry args={[3, 1.1, 1]} />
      </mesh>
      <mesh position={[0, 1.12, z - 2.01]} material={gold}>
        <boxGeometry args={[2.6, 0.05, 1.02]} />
      </mesh>
      {[-3.2, -2.2, 2.2, 3.2].map((x) => (
        <mesh key={x} position={[x, 4.7, z]} material={gold}>
          <cylinderGeometry args={[0.24, 0.26, 7, 12]} />
        </mesh>
      ))}
      <mesh geometry={spirals} material={gold} />
      <mesh position={[0, 4.8, z + 0.55]} rotation-y={Math.PI} material={m.painting}>
        <planeGeometry args={[3.2, 5.4]} />
      </mesh>
      <Slab x={[-1.8, 1.8]} y={[1.9, 2.1]} z={[z + 0.4, z + 0.6]} m={gold} />
      <Slab x={[-1.8, 1.8]} y={[7.5, 7.7]} z={[z + 0.4, z + 0.6]} m={gold} />
      <Slab x={[-4, 4]} y={[8.2, 8.9]} z={[z - 0.5, z + 0.5]} m={gold} />
      {both((s) => (
        <mesh position={[s * 2.6, 9.6, z]} rotation-z={-s * 0.4} material={gold}>
          <boxGeometry args={[2.6, 0.4, 0.8]} />
        </mesh>
      ))}
      {/* The glory: a window of golden glass with rays of gilt bronze */}
      <group position={[0, 12.5, SANCTUARY.z1 - 0.02]}>
        <mesh rotation-y={Math.PI} material={m.glory}>
          <circleGeometry args={[1.3, 40]} />
        </mesh>
        {[...Array(28)].map((_, i) => {
          const a = (i / 28) * Math.PI * 2;
          const len = i % 2 ? 2.4 : 3.6;
          return (
            <mesh key={i} position={[Math.cos(a) * (1.4 + len / 2), Math.sin(a) * (1.4 + len / 2), -0.05]} rotation-z={a} material={gold}>
              <boxGeometry args={[len, 0.08, 0.04]} />
            </mesh>
          );
        })}
        <sprite position-z={-0.3} scale={6} material={flameGlow} />
        <pointLight position-z={-2} color="#ffcf7a" intensity={45} distance={22} decay={1.8} />
      </group>
      {[-1.1, -0.4, 0.4, 1.1].map((x) => (
        <group key={x} position={[x, 1.15, z - 2.2]}>
          <mesh position={[0, 0.25, 0]} material={gold}>
            <cylinderGeometry args={[0.02, 0.06, 0.5, 8]} />
          </mesh>
          <mesh position={[0, 0.55, 0]} material={bulb}>
            <sphereGeometry args={[0.022, 6, 6]} />
          </mesh>
          <sprite position={[0, 0.56, 0]} scale={0.15} material={flameGlow} />
        </group>
      ))}
    </group>
  );
}

function Chandeliers() {
  return (
    <group>
      {[14, 30].map((z) => (
        <group key={z} position={[0, 9, z]}>
          <mesh position={[0, (SPRING + HW - 9) / 2, 0]} material={iron}>
            <cylinderGeometry args={[0.02, 0.02, SPRING + HW - 9, 4]} />
          </mesh>
          {[1.3, 0.8].map((r, k) => (
            <group key={r} position-y={k * 0.6}>
              <mesh rotation-x={Math.PI / 2} material={gold}>
                <torusGeometry args={[r, 0.05, 8, 32]} />
              </mesh>
              {[...Array(k ? 8 : 14)].map((_, i) => {
                const a = (i / (k ? 8 : 14)) * Math.PI * 2;
                return (
                  <group key={i} position={[Math.cos(a) * r, 0.14, Math.sin(a) * r]}>
                    <mesh material={bulb}>
                      <sphereGeometry args={[0.045, 6, 6]} />
                    </mesh>
                    <sprite scale={0.3} material={flameGlow} />
                  </group>
                );
              })}
            </group>
          ))}
          <pointLight color="#ffd9a0" intensity={70} distance={24} decay={1.7} position-y={-0.4} />
        </group>
      ))}
    </group>
  );
}

const SHAFTS: Shaft[] = [
  ...WINDOW_Z.map((z): Shaft => ({ from: [-HW, 11.5, z], to: [-HW + 5.75, 0, z + 2.9], width: 1.7, color: '#fff1d0', strength: 1 })),
  { from: [0, 12.5, SANCTUARY.z1 - 0.1], to: [0, 0, SANCTUARY.z1 - 6], width: 2.2, color: '#ffd27a', strength: 0.8 },
];

export const baroque: ChurchWorld = {
  info: churchById('baroque')!,
  Building: Church,
  spawn: { x: 0, z: -30 },
  grounds: {
    minX: -45,
    maxX: 45,
    minZ: -70,
    surface: 'travertine',
    surround: '#b9ad92',
    trees: [-38, 38].flatMap((x) => [-12, -28, -44, -60].map((z) => ({ kind: 'plane' as const, x, z }))),
    obstacles: [{ x: 0, z: -48, r: 1.8 }],
  },
  interior: {
    contains: (x, z) => {
      const inChapel = CHAPEL_Z.some((c) => Math.abs(z - c) < CHAPEL.halfWidth - 0.3) && Math.abs(x) < HW + T + CHAPEL.depth - 1.4;
      if (z < L - 0.3) return Math.abs(x) < HW - 0.4 || inChapel;
      return Math.abs(x) < SANCTUARY.halfWidth - 0.4 && z < SANCTUARY.z1 - 0.4;
    },
    obstacles: [
      { x: 0, z: SANCTUARY.z1 - 0.8, hw: 4, hd: 0.6 },
      { x: 0, z: SANCTUARY.z1 - 2.8, hw: 1.5, hd: 0.5 },
    ],
  },
  pews: PEWS,
  standing: [-7.6, 7.6].flatMap((x) => range(5, 40, 1.4).map((z) => ({ x, z }))),
  light: { sky: '#bcd0e0', air: '#2a2218', insideSun: 0.22, insideHemi: 0.6, fogInside: 120 },
  shafts: SHAFTS,
  sound: { reverbSeconds: 4, music: 'organ' },
};

/** An Egyptian obelisk in the middle of the piazza, as in so many Roman squares. */
function Obelisk() {
  return (
    <group position={[0, 0, -48]}>
      <mesh position={[0, 1, 0]} material={marble}>
        <boxGeometry args={[3, 2, 3]} />
      </mesh>
      <mesh position={[0, 10, 0]} material={marble}>
        <cylinderGeometry args={[0.7, 1.1, 16, 4]} />
      </mesh>
      <mesh position={[0, 18.6, 0]} material={gold}>
        <coneGeometry args={[0.7, 1.2, 4]} />
      </mesh>
    </group>
  );
}
