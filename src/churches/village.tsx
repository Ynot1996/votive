import { useMemo } from 'react';
import { CylinderGeometry, DoubleSide, MeshStandardMaterial, PlaneGeometry, SphereGeometry, Vector2 } from 'three';
import { churchById } from '../../shared/churches.ts';
import { range, type Pew } from '../../shared/layout.ts';
import { Doors, Pews } from '../world/Furniture.tsx';
import { both, metreUV, mirror, Slab, wall, type Opening } from '../world/geometry.tsx';
import { bulb, daylight, flameGlow, gold, oak, once } from '../world/materials.ts';
import { ashlarTexture, flagstoneTexture, groundTexture, planksTexture, starryTexture, tile } from '../world/textures.ts';
import type { ChurchWorld } from './types.ts';

// A small Romanesque chapel: a single nave with thick walls, three deep
// round-arched windows each side, an open timber roof and a painted apse.

const HW = 4; // inner half width
const T = 0.9; // wall thickness
const L = 18; // nave length, to the chancel arch
const H = 6; // eaves
const RIDGE = 10;
const ARCH_Z = L;
const APSE_Z = L + 0.6;
const APSE_R = 3;
const APSE_H = 5;
const WINDOW_Z = [4.5, 9, 13.5];
const WINDOW: Omit<Opening, 'at'> = { halfWidth: 0.32, spring: 4.2, sill: 2.9, kind: 'round' };

const PEWS: Pew[] = range(3, 11.4, 1.2).flatMap((z) => [-1.9, 1.9].map((x) => ({ x, z, length: 2.6 })));

const gable = (hw: number): Vector2[] => [new Vector2(hw, H), new Vector2(0, RIDGE), new Vector2(-hw, H)];

const mats = once(() => {
  const { map, bump } = ashlarTexture('#bba98c', 21, 5, 9);
  return {
    stone: new MeshStandardMaterial({ map: tile(map, 3), bumpMap: tile(bump, 3), bumpScale: 2, roughness: 0.95 }),
    tiles: new MeshStandardMaterial({ color: '#9a5a3c', roughness: 0.9 }),
    ceiling: new MeshStandardMaterial({ map: tile(planksTexture('#6a4a30', 22), 2), roughness: 0.85, side: DoubleSide }),
    floor: new MeshStandardMaterial({ map: tile(flagstoneTexture(), 1.8), roughness: 0.7 }),
    apse: new MeshStandardMaterial({ map: tile(starryTexture(23), 3), roughness: 0.9, side: DoubleSide }),
    gravel: new MeshStandardMaterial({ map: tile(groundTexture('#b2a58c', 24, 'rgba(80,70,60,0.25)'), 1.2), roughness: 1 }),
  };
});

/** The chapel itself. `path` lays the gravel walk up to its door, for when it stands alone in a field. */
export function Chapel({ doorsOpen, path: withPath = true }: { doorsOpen: boolean; path?: boolean }) {
  const m = mats();
  const front = useMemo(() => wall(-HW - T, HW + T, H, 1, [{ at: 0, halfWidth: 1, spring: 1.8, kind: 'round' }], gable(HW + T)), []);
  const side = useMemo(() => wall(0, L + 0.6, H, T, WINDOW_Z.map((at) => ({ at, ...WINDOW }))), []);
  const chancel = useMemo(() => wall(-HW, HW, H, 0.6, [{ at: 0, halfWidth: 2.2, spring: 3.2, kind: 'round' }], gable(HW)), []);
  const bellcote = useMemo(() => wall(-1, 1, 2.6, 1, [{ at: 0, halfWidth: 0.45, spring: 1.1, sill: 0.4, kind: 'round' }]), []);
  const apseWall = useMemo(() => new CylinderGeometry(APSE_R + 0.6, APSE_R + 0.6, APSE_H, 24, 1, true, -Math.PI / 2, Math.PI), []);
  const apseInner = useMemo(() => metreUV(new CylinderGeometry(APSE_R, APSE_R, APSE_H, 24, 1, true, -Math.PI / 2, Math.PI), Math.PI * APSE_R, APSE_H), []);
  const semidome = useMemo(() => new SphereGeometry(APSE_R, 24, 10, 0, Math.PI, 0, Math.PI / 2), []);
  const floor = useMemo(() => metreUV(new PlaneGeometry(HW * 2, APSE_Z + APSE_R), HW * 2, APSE_Z + APSE_R), []);
  const path = useMemo(() => metreUV(new PlaneGeometry(3, 40), 3, 40), []);

  const run = HW + T + 0.5;
  const rise = RIDGE - H + 0.4;
  const slope = Math.atan2(rise, run);
  const innerRun = HW;
  const innerRise = RIDGE - 0.4 - H;
  const innerSlope = Math.atan2(innerRise, innerRun);

  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.01, (APSE_Z + APSE_R) / 2]} geometry={floor} material={m.floor} />
      {withPath && <mesh rotation-x={-Math.PI / 2} position={[0, 0.012, -21]} geometry={path} material={m.gravel} />}

      {/* West wall with its round-arched door, and a bellcote on the gable */}
      <mesh geometry={front} position-z={-1} material={m.stone} />
      <mesh geometry={bellcote} position={[0, RIDGE - 0.4, -1]} material={m.stone} />
      <mesh position={[0, RIDGE + 1, -0.5]} material={gold}>
        <coneGeometry args={[0.28, 0.5, 12, 1, true]} />
      </mesh>
      <Doors open={doorsOpen} halfWidth={1} height={2.8} />

      {/* Side walls, rotated so the wall's length runs along z */}
      {both((s) => (
        <mesh geometry={side} position-x={s === 1 ? HW + T : -HW} rotation-y={-Math.PI / 2} material={m.stone} />
      ))}
      {/* Daylight in each window, set back at the outer face of the wall */}
      {both((s) =>
        WINDOW_Z.map((z) => (
          <mesh key={z} position={[s * (HW + T - 0.05), 3.75, z]} rotation-y={Math.PI / 2} material={daylight}>
            <planeGeometry args={[0.7, 1.7]} />
          </mesh>
        )),
      )}

      {/* Chancel arch and the apse beyond, painted with a starry sky */}
      <mesh geometry={chancel} position-z={ARCH_Z} material={m.stone} />
      <mesh geometry={apseWall} position={[0, APSE_H / 2, APSE_Z]} material={m.stone} />
      <mesh geometry={apseInner} position={[0, APSE_H / 2, APSE_Z]} material={m.apse} />
      <mesh geometry={semidome} position={[0, APSE_H, APSE_Z]} material={m.apse} />
      <mesh position={[0, 3.3, APSE_Z + APSE_R - 0.02]} rotation-y={Math.PI} material={daylight}>
        <planeGeometry args={[0.35, 1.1]} />
      </mesh>

      {/* Roof: clay tiles outside, boarded and open-trussed inside */}
      {both((s) => (
        <>
          <mesh position={[(s * run) / 2, H + rise / 2, (L + 0.6) / 2 - 0.3]} rotation-z={-s * slope} material={m.tiles}>
            <boxGeometry args={[Math.hypot(run, rise), 0.25, L + 2]} />
          </mesh>
          <mesh position={[(s * innerRun) / 2, H + innerRise / 2, L / 2]} rotation-z={-s * innerSlope} material={m.ceiling}>
            <boxGeometry args={[Math.hypot(innerRun, innerRise), 0.08, L]} />
          </mesh>
        </>
      ))}
      <mesh position={[0, APSE_H + 0.3, APSE_Z]} material={m.tiles}>
        <coneGeometry args={[APSE_R + 0.9, 1.8, 24, 1, false, -Math.PI / 2, Math.PI]} />
      </mesh>
      {range(1.5, 16.5, 3).map((z) => (
        <group key={z}>
          <Slab x={[-HW, HW]} y={[H - 0.15, H + 0.15]} z={[z - 0.15, z + 0.15]} m={oak} />
          <Slab x={[-0.1, 0.1]} y={[H + 0.15, RIDGE - 0.5]} z={[z - 0.1, z + 0.1]} m={oak} />
          {both((s) => (
            <mesh position={[s * 1.1, H + 1.2, z]} rotation-z={s * 0.9} material={oak}>
              <boxGeometry args={[0.14, 2.6, 0.14]} />
            </mesh>
          ))}
        </group>
      ))}
      <Slab x={[-0.12, 0.12]} y={[RIDGE - 0.6, RIDGE - 0.4]} z={[0, L]} m={oak} />
      {both((s) => (
        <Slab x={mirror([HW - 0.3, HW], s)} y={[H - 0.3, H]} z={[0, L]} m={oak} />
      ))}

      <Pews pews={PEWS} />
      <Altar />
      {/* A single iron lantern hung mid-nave */}
      <group position={[0, 4.2, 8]}>
        <mesh material={bulb}>
          <sphereGeometry args={[0.08, 8, 8]} />
        </mesh>
        <sprite scale={0.6} material={flameGlow} />
        <mesh position={[0, 1, 0]}>
          <cylinderGeometry args={[0.01, 0.01, 2, 4]} />
          <meshStandardMaterial color="#222" />
        </mesh>
        <pointLight color="#ffc887" intensity={10} distance={14} decay={2} />
      </group>
    </group>
  );
}

function Altar() {
  const m = mats();
  return (
    <group position={[0, 0, APSE_Z + 1.2]}>
      <mesh position={[0, 0.5, 0]} material={m.stone}>
        <boxGeometry args={[1.6, 1, 0.8]} />
      </mesh>
      <mesh position={[0, 1.02, 0]}>
        <boxGeometry args={[1.5, 0.03, 0.7]} />
        <meshStandardMaterial color="#efe9dc" roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.55, 0.2]} material={oak}>
        <boxGeometry args={[0.07, 1, 0.07]} />
      </mesh>
      <mesh position={[0, 1.75, 0.2]} material={oak}>
        <boxGeometry args={[0.5, 0.07, 0.07]} />
      </mesh>
      {[-0.55, 0.55].map((x) => (
        <group key={x} position={[x, 1.03, 0]}>
          <mesh position={[0, 0.16, 0]}>
            <cylinderGeometry args={[0.025, 0.025, 0.32, 8]} />
            <meshStandardMaterial color="#f3ead8" />
          </mesh>
          <mesh position={[0, 0.35, 0]} material={bulb}>
            <sphereGeometry args={[0.018, 6, 6]} />
          </mesh>
          <sprite position={[0, 0.36, 0]} scale={0.14} material={flameGlow} />
        </group>
      ))}
      <pointLight position={[0, 2, -0.6]} color="#ffc887" intensity={8} distance={8} decay={2} />
    </group>
  );
}

export const village: ChurchWorld = {
  info: churchById('village')!,
  Building: Chapel,
  spawn: { x: 0, z: -24 },
  grounds: {
    minX: -35,
    maxX: 35,
    minZ: -45,
    surface: 'grass',
    surround: '#6f7d52',
    trees: [
      { kind: 'oak', x: -14, z: -9 },
      { kind: 'oak', x: 17, z: -15 },
      { kind: 'oak', x: -22, z: -30 },
      { kind: 'oak', x: 14, z: -34 },
      { kind: 'oak', x: 26, z: -4 },
      { kind: 'oak', x: -28, z: -14 },
    ],
    obstacles: [
      { x: -14, z: -9, r: 0.5 },
      { x: 17, z: -15, r: 0.5 },
      { x: -22, z: -30, r: 0.5 },
      { x: 14, z: -34, r: 0.5 },
      { x: 26, z: -4, r: 0.5 },
      { x: -28, z: -14, r: 0.5 },
    ],
  },
  interior: {
    contains: (x, z) => {
      if (z < ARCH_Z - 0.3) return Math.abs(x) < HW - 0.4;
      if (z < APSE_Z) return Math.abs(x) < 1.9;
      return Math.hypot(x, z - APSE_Z) < APSE_R - 0.4;
    },
    obstacles: [{ x: 0, z: APSE_Z + 1.2, hw: 0.8, hd: 0.4 }],
  },
  pews: PEWS,
  standing: [-3, 3].flatMap((x) => range(3, 15, 1.5).map((z) => ({ x, z }))),
  light: { sky: '#b8c8d6', air: '#1f1912', insideSun: 0.1, insideHemi: 0.3, fogInside: 60 },
  shafts: [
    ...WINDOW_Z.map((z) => ({ from: [-HW, 3.8, z] as [number, number, number], to: [-HW + 1.9, 0, z + 0.95] as [number, number, number], width: 0.65, color: '#ffe2b0', strength: 1.4 })),
    { from: [0, 3.3, APSE_Z + APSE_R - 0.1], to: [0, 0, APSE_Z + 1], width: 0.4, color: '#ffe8c0', strength: 1 },
  ],
  sound: { reverbSeconds: 2.2, music: 'chant' },
};
