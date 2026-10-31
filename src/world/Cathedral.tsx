import { useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { CircleGeometry, Group, InstancedMesh, Object3D, type Material } from 'three';
import {
  ALTAR,
  CATHEDRAL as C,
  CROSSING_PIERS,
  CROSSING_PIER_RADIUS,
  PEWS,
  PEW_LENGTH,
  PEW_SEAT_OFFSETS,
  PIERS,
  PIER_RADIUS,
} from '../../shared/layout.ts';
import { player } from '../player.ts';
import {
  bulb,
  gold,
  iron,
  lancetMaterials,
  marble,
  oak,
  pewWood,
  roofLead,
  roseMaterials,
  shadowRecess,
  stoneDark,
  stoneInner,
  stoneOuter,
} from './materials.ts';
import { flagstoneTexture } from './textures.ts';

type Range = [number, number];

/** An axis-aligned box given by its extents on each axis. */
function Slab({ x, y, z, m }: { x: Range; y: Range; z: Range; m: Material }) {
  return (
    <mesh position={[(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2]} material={m}>
      <boxGeometry args={[x[1] - x[0], y[1] - y[0], z[1] - z[0]]} />
    </mesh>
  );
}

const both = (fn: (s: 1 | -1) => ReactNode) => (
  <>
    {fn(-1)}
    {fn(1)}
  </>
);
const mirror = ([a, b]: Range, s: 1 | -1): Range => (s === 1 ? [a, b] : [-b, -a]);
const NAVE_RUNS: Range[] = [
  [0, C.transeptStart],
  [C.transeptEnd, C.apseCenterZ],
];

export function Cathedral({ doorsOpen }: { doorsOpen: boolean }) {
  return (
    <group>
      <Floor />
      <WestFront doorsOpen={doorsOpen} />
      <Walls />
      <Piers />
      <Vaults />
      <Roof />
      <Windows />
      <Pews />
      <Altar />
      <Chandeliers />
    </group>
  );
}

function Floor() {
  const map = useMemo(() => flagstoneTexture(24, 64), []);
  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, 0.01, C.length / 2]}>
      <planeGeometry args={[C.halfWidth * 2, C.length]} />
      <meshStandardMaterial map={map} roughness={0.85} />
    </mesh>
  );
}

function WestFront({ doorsOpen }: { doorsOpen: boolean }) {
  const fz: Range = [-1, 0];
  const H = C.facadeHeight;
  const d = C.doorHalfWidth;
  return (
    <group>
      <Slab x={[-C.halfWidth - 1, -d]} y={[0, H]} z={fz} m={stoneOuter} />
      <Slab x={[d, C.halfWidth + 1]} y={[0, H]} z={fz} m={stoneOuter} />
      <Slab x={[-d, d]} y={[C.doorHeight, H]} z={fz} m={stoneOuter} />
      {/* Twin towers, 69 m */}
      {both((s) => (
        <Slab x={mirror([10, C.halfWidth + 1], s)} y={[H, C.towerHeight]} z={[-1, 13]} m={stoneOuter} />
      ))}
      {/* Gallery of Kings and the gallery beneath the towers */}
      <Slab x={[-C.halfWidth - 1, C.halfWidth + 1]} y={[16, 18.5]} z={[-1.6, -1]} m={stoneDark} />
      <Slab x={[-C.halfWidth - 1, C.halfWidth + 1]} y={[H - 1.2, H]} z={[-1.5, -1]} m={stoneDark} />
      {/* Portal surround */}
      <Slab x={[-d - 1.2, -d]} y={[0, C.doorHeight + 1.5]} z={[-1.8, -1]} m={stoneDark} />
      <Slab x={[d, d + 1.2]} y={[0, C.doorHeight + 1.5]} z={[-1.8, -1]} m={stoneDark} />
      <Slab x={[-d - 1.2, d + 1.2]} y={[C.doorHeight, C.doorHeight + 1.5]} z={[-1.8, -1]} m={stoneDark} />
      {/* Side portals and belfry openings, as dark recesses */}
      {both((s) => (
        <group>
          <mesh position={[s * 14, 4.5, -1.02]} rotation-y={Math.PI} material={shadowRecess}>
            <planeGeometry args={[5, 9]} />
          </mesh>
          {[14.5, 19.5].map((x) => (
            <mesh key={x} position={[s * x, 58, -1.02]} rotation-y={Math.PI} material={shadowRecess}>
              <planeGeometry args={[2.2, 14]} />
            </mesh>
          ))}
        </group>
      ))}
      {/* West rose, about 10 m across, seen from both sides */}
      <mesh position={[0, 24, -1.03]} rotation-y={Math.PI} material={roseMaterials[0]}>
        <circleGeometry args={[4.8, 48]} />
      </mesh>
      <mesh position={[0, 24, 0.03]} material={roseMaterials[0]}>
        <circleGeometry args={[4.8, 48]} />
      </mesh>
      <Doors open={doorsOpen} />
    </group>
  );
}

function Doors({ open }: { open: boolean }) {
  const left = useRef<Group>(null);
  const right = useRef<Group>(null);
  useFrame((_, dt) => {
    const target = open ? Math.PI / 2 - 0.25 : 0;
    const k = Math.min(1, dt * 2.5);
    if (left.current) left.current.rotation.y += (-target - left.current.rotation.y) * k;
    if (right.current) right.current.rotation.y += (target - right.current.rotation.y) * k;
  });
  const w = C.doorHalfWidth;
  return (
    <>
      <group ref={left} position={[-w, 0, -0.5]}>
        <mesh position={[w / 2, C.doorHeight / 2, 0]} material={oak}>
          <boxGeometry args={[w, C.doorHeight, 0.15]} />
        </mesh>
      </group>
      <group ref={right} position={[w, 0, -0.5]}>
        <mesh position={[-w / 2, C.doorHeight / 2, 0]} material={oak}>
          <boxGeometry args={[w, C.doorHeight, 0.15]} />
        </mesh>
      </group>
    </>
  );
}

function Walls() {
  const W = C.halfWidth;
  return (
    <group>
      {both((s) => (
        <>
          {/* Outer chapel walls */}
          {NAVE_RUNS.map((z, i) => (
            <Slab key={i} x={mirror([W, W + 1], s)} y={[0, C.aisleHeight]} z={z} m={stoneInner} />
          ))}
          {/* Transept ends rise to the full vault */}
          <Slab x={mirror([W, W + 1], s)} y={[0, C.naveHeight]} z={[C.transeptStart, C.transeptEnd]} m={stoneInner} />
          {/* Upper walls closing the transept above the aisle roofs */}
          <Slab x={mirror([C.naveHalfWidth, W + 1], s)} y={[C.aisleHeight, C.naveHeight]} z={[C.transeptStart - 0.6, C.transeptStart]} m={stoneInner} />
          <Slab x={mirror([C.naveHalfWidth, W + 1], s)} y={[C.aisleHeight, C.naveHeight]} z={[C.transeptEnd, C.transeptEnd + 0.6]} m={stoneInner} />
          {/* Clerestory walls above the nave arcade */}
          {NAVE_RUNS.map((z, i) => (
            <Slab key={`c${i}`} x={mirror([C.naveHalfWidth, C.naveHalfWidth + 0.6], s)} y={[C.aisleHeight, C.naveHeight]} z={z} m={stoneInner} />
          ))}
        </>
      ))}
      {/* Apse: low ambulatory wall and the high choir apse */}
      <mesh position={[0, C.aisleHeight / 2, C.apseCenterZ]} material={stoneInner}>
        <cylinderGeometry args={[W + 0.5, W + 0.5, C.aisleHeight, 32, 1, true, -Math.PI / 2, Math.PI]} />
      </mesh>
      <mesh position={[0, (C.aisleHeight + C.naveHeight) / 2, C.apseCenterZ]} material={stoneInner}>
        <cylinderGeometry args={[6.3, 6.3, C.naveHeight - C.aisleHeight, 24, 1, true, -Math.PI / 2, Math.PI]} />
      </mesh>
    </group>
  );
}

function Piers() {
  return (
    <group>
      {PIERS.map(([x, z], i) => (
        <mesh key={i} position={[x, C.aisleHeight / 2, z]} material={stoneInner}>
          <cylinderGeometry args={[PIER_RADIUS, PIER_RADIUS * 1.1, C.aisleHeight, 12]} />
        </mesh>
      ))}
      {CROSSING_PIERS.map(([x, z], i) => (
        <mesh key={`x${i}`} position={[x, C.naveHeight / 2, z]} material={stoneInner}>
          <cylinderGeometry args={[CROSSING_PIER_RADIUS, CROSSING_PIER_RADIUS, C.naveHeight, 16]} />
        </mesh>
      ))}
    </group>
  );
}

function Vaults() {
  // Half-disc reaching toward +z once laid flat, capping the high apse.
  const apseCap = useMemo(() => new CircleGeometry(6.3, 24, Math.PI, Math.PI), []);
  const T = 0.5;
  return (
    <group>
      {NAVE_RUNS.map((z, i) => (
        <Slab key={i} x={[-C.naveHalfWidth - 0.3, C.naveHalfWidth + 0.3]} y={[C.naveHeight, C.naveHeight + T]} z={z} m={stoneInner} />
      ))}
      <Slab x={[-C.halfWidth - 1, C.halfWidth + 1]} y={[C.naveHeight, C.naveHeight + T]} z={[C.transeptStart, C.transeptEnd]} m={stoneInner} />
      {both((s) =>
        NAVE_RUNS.map((z, i) => (
          <Slab key={i} x={mirror([C.naveHalfWidth + 0.3, C.halfWidth + 1], s)} y={[C.aisleHeight, C.aisleHeight + T]} z={z} m={stoneInner} />
        )),
      )}
      <mesh geometry={apseCap} position={[0, C.naveHeight, C.apseCenterZ]} rotation-x={-Math.PI / 2} material={stoneInner} />
      <mesh position={[0, C.aisleHeight, C.apseCenterZ]} rotation-x={-Math.PI / 2} material={stoneInner}>
        <ringGeometry args={[6.3, C.halfWidth + 0.5, 32, 1, Math.PI, Math.PI]} />
      </mesh>
    </group>
  );
}

function Roof() {
  const rise = 10;
  const run = C.naveHalfWidth + 0.5;
  const slope = Math.atan2(rise, run);
  const span = Math.hypot(rise, run);
  const len = C.apseCenterZ;
  return (
    <group>
      {both((s) => (
        <mesh
          position={[(s * run) / 2, C.naveHeight + rise / 2, len / 2]}
          rotation-z={-s * slope}
          material={roofLead}
        >
          <boxGeometry args={[span, 0.4, len]} />
        </mesh>
      ))}
      {/* The spire over the crossing, 96 m */}
      <mesh position={[0, (C.naveHeight + rise + C.spireHeight) / 2, (C.transeptStart + C.transeptEnd) / 2]} material={roofLead}>
        <coneGeometry args={[3, C.spireHeight - C.naveHeight - rise, 8]} />
      </mesh>
    </group>
  );
}

function Window({ position, rotationY, w, h, m }: { position: [number, number, number]; rotationY: number; w: number; h: number; m: Material }) {
  return (
    <mesh position={position} rotation-y={rotationY} material={m}>
      <planeGeometry args={[w, h]} />
    </mesh>
  );
}

function Windows() {
  const bays = [...Array(10)].map((_, i) => 3 + i * 6).concat([81, 87, 93, 99]);
  return (
    <group>
      {both((s) => (
        <>
          {bays.map((z, i) => (
            <Window
              key={`hi${z}`}
              position={[s * (C.naveHalfWidth - 0.02), 22, z]}
              rotationY={-s * (Math.PI / 2)}
              w={3}
              h={10}
              m={lancetMaterials[i % lancetMaterials.length]}
            />
          ))}
          {bays.map((z, i) => (
            <Window
              key={`lo${z}`}
              position={[s * (C.halfWidth - 0.02), 6.6, z]}
              rotationY={-s * (Math.PI / 2)}
              w={2.6}
              h={5.4}
              m={lancetMaterials[(i + 2) % lancetMaterials.length]}
            />
          ))}
          {/* Transept roses, about 13 m across */}
          <mesh
            position={[s * (C.halfWidth - 0.02), 21, (C.transeptStart + C.transeptEnd) / 2]}
            rotation-y={-s * (Math.PI / 2)}
            material={roseMaterials[s === 1 ? 1 : 2]}
          >
            <circleGeometry args={[5.6, 48]} />
          </mesh>
        </>
      ))}
    </group>
  );
}

const dummy = new Object3D();

function Pews() {
  const seat = useRef<InstancedMesh>(null);
  const back = useRef<InstancedMesh>(null);
  const kneeler = useRef<InstancedMesh>(null);

  useLayoutEffect(() => {
    const place = (mesh: InstancedMesh | null, dy: number, dz: number) => {
      if (!mesh) return;
      PEWS.forEach((p, i) => {
        dummy.position.set(p.x, dy, p.z + dz);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    };
    place(seat.current, 0.45, 0);
    place(back.current, 0.65, -0.24);
    place(kneeler.current, 0.12, 0.36);
  }, []);

  const sit = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 5 || e.instanceId === undefined) return;
    e.stopPropagation();
    if (player.get().zone !== 'inside') return;
    const pew = PEWS[e.instanceId];
    const offset = PEW_SEAT_OFFSETS.reduce((best, o) =>
      Math.abs(pew.x + o - e.point.x) < Math.abs(pew.x + best - e.point.x) ? o : best,
    );
    player.set({ seat: { x: pew.x + offset, z: pew.z } });
  };

  return (
    <group>
      <instancedMesh ref={seat} args={[undefined, pewWood, PEWS.length]} onClick={sit}>
        <boxGeometry args={[PEW_LENGTH, 0.07, 0.42]} />
      </instancedMesh>
      <instancedMesh ref={back} args={[undefined, pewWood, PEWS.length]} onClick={sit}>
        <boxGeometry args={[PEW_LENGTH, 0.5, 0.06]} />
      </instancedMesh>
      <instancedMesh ref={kneeler} args={[undefined, pewWood, PEWS.length]}>
        <boxGeometry args={[PEW_LENGTH, 0.1, 0.16]} />
      </instancedMesh>
    </group>
  );
}

function Altar() {
  return (
    <group position={[ALTAR.x, 0, ALTAR.z]}>
      <mesh position={[0, 0.5, 0]} material={marble}>
        <boxGeometry args={[ALTAR.halfWidth * 2, 1, ALTAR.halfDepth * 2]} />
      </mesh>
      <mesh position={[0, 1.6, 0]} material={gold}>
        <boxGeometry args={[0.08, 1.2, 0.08]} />
      </mesh>
      <mesh position={[0, 1.85, 0]} material={gold}>
        <boxGeometry args={[0.6, 0.08, 0.08]} />
      </mesh>
      {[-1.4, 1.4].map((x) => (
        <group key={x} position={[x, 1, 0]}>
          <mesh position={[0, 0.25, 0]} material={gold}>
            <cylinderGeometry args={[0.03, 0.06, 0.5, 8]} />
          </mesh>
          <mesh position={[0, 0.56, 0]} material={bulb}>
            <sphereGeometry args={[0.03, 8, 8]} />
          </mesh>
        </group>
      ))}
      <pointLight position={[0, 3, -1.5]} color="#ffcf8a" intensity={60} distance={18} decay={2} />
    </group>
  );
}

const CHANDELIER_Z = [14, 30, 46, 86];

function Chandeliers() {
  return (
    <group>
      {CHANDELIER_Z.map((z) => (
        <group key={z} position={[0, 9, z]}>
          <mesh material={iron} rotation-x={Math.PI / 2}>
            <torusGeometry args={[1.4, 0.04, 6, 32]} />
          </mesh>
          <mesh position={[0, (C.naveHeight - 9) / 2, 0]} material={iron}>
            <cylinderGeometry args={[0.02, 0.02, C.naveHeight - 9, 4]} />
          </mesh>
          {[...Array(12)].map((_, i) => {
            const a = (i / 12) * Math.PI * 2;
            return (
              <mesh key={i} position={[Math.cos(a) * 1.4, 0.12, Math.sin(a) * 1.4]} material={bulb}>
                <sphereGeometry args={[0.05, 6, 6]} />
              </mesh>
            );
          })}
          <pointLight color="#ffd09a" intensity={120} distance={30} decay={1.6} position={[0, -0.5, 0]} />
        </group>
      ))}
    </group>
  );
}
