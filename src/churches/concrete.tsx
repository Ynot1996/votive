import { useMemo } from 'react';
import { MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry } from 'three';
import { churchById } from '../../shared/churches.ts';
import { range, type Pew } from '../../shared/layout.ts';
import { Doors, Pews } from '../world/Furniture.tsx';
import { both, metreUV, mirror, Slab } from '../world/geometry.tsx';
import { once } from '../world/materials.ts';
import { concreteTexture, planksTexture, tile } from '../world/textures.ts';
import type { ChurchWorld, Shaft } from './types.ts';

// A modern chapel in board-formed concrete, after Tadao Ando's Church of the
// Light: a plain box, dark wooden benches, a slit of sky along one wall, and
// a cross of daylight cut clean through the end wall.

const HW = 4.5;
const T = 0.45;
const L = 22;
const H = 7.5;
const CROSS = { half: 0.12, y0: 4.3, y1: 4.55 };
const SKYLIGHT = { x0: -HW, x1: -HW + 0.3 };
const FREE_WALL = { x: -8, z0: -14, z1: -1.5 };

const PEWS: Pew[] = range(4, 15, 1.3).flatMap((z) => [-1.9, 1.9].map((x) => ({ x, z, length: 2.6 })));

const mats = once(() => {
  const { map, bump } = concreteTexture(51);
  return {
    concrete: new MeshStandardMaterial({ map: tile(map, 3.6), bumpMap: tile(bump, 3.6), bumpScale: 1, roughness: 0.75 }),
    floor: new MeshStandardMaterial({ map: tile(planksTexture('#3c2a1f', 52), 2), roughness: 0.55 }),
    sky: new MeshBasicMaterial({ color: '#fffaf0', toneMapped: false }),
  };
});

function Chapel({ doorsOpen }: { doorsOpen: boolean }) {
  const m = mats();
  const c = m.concrete;
  const floor = useMemo(() => metreUV(new PlaneGeometry(HW * 2, L), HW * 2, L), []);
  const d = churchById('concrete')!.door;
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.01, L / 2]} geometry={floor} material={m.floor} />

      {/* Front wall with a plain opening */}
      <Slab x={[-HW - T, -d.halfWidth]} y={[0, H + T]} z={[-1, 0]} m={c} />
      <Slab x={[d.halfWidth, HW + T]} y={[0, H + T]} z={[-1, 0]} m={c} />
      <Slab x={[-d.halfWidth, d.halfWidth]} y={[d.height, H + T]} z={[-1, 0]} m={c} />
      <Doors open={doorsOpen} halfWidth={d.halfWidth} height={d.height} />

      {both((s) => (
        <Slab x={mirror([HW, HW + T], s)} y={[0, H + T]} z={[-1, L + T]} m={c} />
      ))}
      {/* Roof, open in a thin slit along the left wall */}
      <Slab x={[SKYLIGHT.x1, HW + T]} y={[H, H + T]} z={[0, L]} m={c} />
      <mesh position={[(SKYLIGHT.x0 + SKYLIGHT.x1) / 2, H + T + 0.02, L / 2]} rotation-x={Math.PI / 2} material={m.sky}>
        <planeGeometry args={[SKYLIGHT.x1 - SKYLIGHT.x0, L]} />
      </mesh>

      {/* End wall in four pieces, leaving a cross of light between them */}
      {[
        [[-HW - T, -CROSS.half], [0, CROSS.y0]],
        [[CROSS.half, HW + T], [0, CROSS.y0]],
        [[-HW - T, -CROSS.half], [CROSS.y1, H + T]],
        [[CROSS.half, HW + T], [CROSS.y1, H + T]],
      ].map(([x, y], i) => (
        <Slab key={i} x={x as [number, number]} y={y as [number, number]} z={[L, L + T]} m={c} />
      ))}
      {/* Bright sky right behind the wall, close enough that no ground shows through the slot */}
      <mesh position={[0, H / 2, L + T + 0.02]} rotation-y={Math.PI} material={m.sky}>
        <planeGeometry args={[HW * 2 + 2, H + 2]} />
      </mesh>
      <pointLight position={[0, CROSS.y0, L - 0.6]} color="#fff4e2" intensity={22} distance={20} decay={1.8} />
      <pointLight position={[SKYLIGHT.x1 + 0.3, H - 0.5, L / 2]} color="#e8eeff" intensity={6} distance={10} decay={2} />

      <Pews pews={PEWS} />
      {/* A freestanding wall on the approach, cutting across the hillside */}
      <Slab x={[FREE_WALL.x - 0.2, FREE_WALL.x + 0.2]} y={[0, 4]} z={[FREE_WALL.z0, FREE_WALL.z1]} m={c} />
    </group>
  );
}

const SHAFTS: Shaft[] = [
  { from: [0, CROSS.y0 + 0.1, L], to: [0, 0, L - 9], width: 0.35, color: '#fff6e8', strength: 1.6 },
  { from: [0, 6.5, L], to: [0, 0, L - 5], width: 0.3, color: '#fff6e8', strength: 1.3 },
  ...[3, 8, 13, 18].map((z): Shaft => ({ from: [-HW + 0.15, H, z], to: [-HW + 0.4, 0, z + 0.6], width: 0.45, color: '#eef2ff', strength: 0.8 })),
];

export const concrete: ChurchWorld = {
  info: churchById('concrete')!,
  Building: Chapel,
  spawn: { x: 0, z: -26 },
  grounds: {
    minX: -40,
    maxX: 40,
    minZ: -50,
    surface: 'grass',
    surround: '#71805a',
    trees: [
      { kind: 'oak', x: 16, z: -12 },
      { kind: 'oak', x: 24, z: -30 },
      { kind: 'oak', x: -24, z: -36 },
    ],
    obstacles: [
      { x: FREE_WALL.x, z: (FREE_WALL.z0 + FREE_WALL.z1) / 2, hw: 0.2, hd: (FREE_WALL.z1 - FREE_WALL.z0) / 2 },
      { x: 16, z: -12, r: 0.5 },
      { x: 24, z: -30, r: 0.5 },
      { x: -24, z: -36, r: 0.5 },
    ],
  },
  interior: {
    contains: (x, z) => Math.abs(x) < HW - 0.4 && z < L - 0.4,
    obstacles: [],
  },
  pews: PEWS,
  standing: [-3.6, 3.6].flatMap((x) => range(3, 16, 1.4).map((z) => ({ x, z }))),
  light: { sky: '#c4d2dc', air: '#121212', insideSun: 0.05, insideHemi: 0.14, fogInside: 50 },
  shafts: SHAFTS,
  sound: { reverbSeconds: 3.2, music: 'none' },
};
