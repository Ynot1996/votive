import { useLayoutEffect, useMemo, useRef, type RefObject } from 'react';
import {
  AdditiveBlending,
  CatmullRomCurve3,
  DoubleSide,
  InstancedMesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  ShapeGeometry,
  Shape,
  SphereGeometry,
  SpriteMaterial,
  TubeGeometry,
  Vector3,
  type Material,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { churchById } from '../../shared/churches.ts';
import { range, type Pew } from '../../shared/layout.ts';
import { band, both, metreUV, mirror, pointedArch, Slab, sweep, wall, type Range } from '../world/geometry.tsx';
import { Doors, Pews } from '../world/Furniture.tsx';
import { bulb, flameGlow, gold, iconPaint, iron, marble, once, shadowRecess } from '../world/materials.ts';
import {
  ashlarTexture,
  checkerMarbleTexture,
  flagstoneTexture,
  glowTexture,
  lancetTexture,
  roseTexture,
  tile,
} from '../world/textures.ts';
import type { ChurchWorld, Shaft } from './types.ts';

// Notre-Dame de Paris at real scale: 128 m long, 48 m wide, 33 m vault,
// 69 m towers, 96 m spire. +z runs from the west front toward the apse.

const C = {
  length: 128,
  halfWidth: 24,
  naveHalfWidth: 6,
  naveHeight: 33,
  /** Where the nave vault starts to curve inward. */
  vaultSpring: 24,
  aisleHeight: 10,
  /** Where the arcade arches spring from the piers. */
  arcadeSpring: 7,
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
const VAULT_RISE = C.naveHeight - C.vaultSpring;

const PIERS: [number, number][] = [
  ...[...range(6, 60, 6), ...range(78, 102, 6)].flatMap((z) =>
    [-18, -12, -6, 6, 12, 18].map((x): [number, number] => [x, z]),
  ),
  ...[-60, -30, 0, 30, 60].map((deg): [number, number] => {
    const a = (deg * Math.PI) / 180;
    return [6 * Math.sin(a), C.apseCenterZ + 6 * Math.cos(a)];
  }),
];
const PIER_RADIUS = 0.7;
const CROSSING_PIERS: [number, number][] = [
  [-6, 62],
  [6, 62],
  [-6, 74],
  [6, 74],
];
const CROSSING_PIER_RADIUS = 1.2;
const PEWS: Pew[] = range(9, 57, 1.1).flatMap((z) => [-3.2, 3.2].map((x) => ({ x, z, length: 3.6 })));
const ALTAR = { x: 0, z: 96, halfWidth: 2, halfDepth: 0.8 } as const;

const NAVE_RUNS: Range[] = [
  [0, C.transeptStart],
  [C.transeptEnd, C.apseCenterZ],
];
/** Bays of the vault, each bounded by transverse ribs. */
const BAYS: Range[] = [
  ...range(0, 54, 6).map((z): Range => [z, z + 6]),
  [C.transeptStart, C.transeptEnd],
  ...range(74, 98, 6).map((z): Range => [z, z + 6]),
];

const mats = once(() => {
  const stone = (base: string, seed: number, cols: number, rows: number, metres: number, side?: typeof DoubleSide) => {
    const { map, bump } = ashlarTexture(base, seed, cols, rows);
    return new MeshStandardMaterial({
      map: tile(map, metres),
      bumpMap: tile(bump, metres),
      bumpScale: 1.5,
      roughness: 0.92,
      side,
    });
  };
  return {
    outer: stone('#d2c4aa', 1, 4, 6, 3.6),
    inner: stone('#ada08b', 2, 4, 6, 3.6, DoubleSide),
    vault: stone('#bcb09b', 3, 6, 8, 3, DoubleSide),
    dark: stone('#857a6b', 4, 4, 6, 3.6),
    rib: new MeshStandardMaterial({ color: '#8e8373', roughness: 0.85 }),
    roofLead: new MeshStandardMaterial({ color: '#5d6670', roughness: 0.6, metalness: 0.4 }),
    floor: new MeshStandardMaterial({ map: tile(flagstoneTexture(), 2.4), roughness: 0.55 }),
    choir: new MeshStandardMaterial({ map: tile(checkerMarbleTexture('#e8e2d6', '#3a3330', 5), 1.6), roughness: 0.25 }),
    tympanum: new MeshStandardMaterial({ color: '#9b8f7c', roughness: 1 }),
    roses: [1, 2, 3].map((s) => new MeshBasicMaterial({ map: roseTexture(s), side: DoubleSide, toneMapped: false })),
    lancets: [11, 12, 13, 14].map(
      (s) => new MeshBasicMaterial({ map: lancetTexture(s), alphaTest: 0.5, side: DoubleSide, toneMapped: false }),
    ),
    windowGlow: new SpriteMaterial({
      map: glowTexture(),
      color: '#6a7cff',
      opacity: 0.3,
      blending: AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  };
});

function NotreDame({ doorsOpen }: { doorsOpen: boolean }) {
  const m = mats();
  return (
    <group>
      <Floor />
      <WestFront doorsOpen={doorsOpen} />
      <Walls m={m.inner} />
      <Piers />
      <Arcades />
      <Vaults />
      <Roof />
      <Windows />
      <Pews pews={PEWS} />
      <Altar />
      <Chandeliers />
    </group>
  );
}

function Floor() {
  const m = mats();
  const nave = useMemo(() => metreUV(new PlaneGeometry(C.halfWidth * 2, C.length), C.halfWidth * 2, C.length), []);
  const choir = useMemo(() => metreUV(new PlaneGeometry(12, 30), 12, 30), []);
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.01, C.length / 2]} geometry={nave} material={m.floor} />
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.015, 89]} geometry={choir} material={m.choir} />
    </>
  );
}

/** A pointed arch filled in, for tympana over doors. */
function archFill(a: number, rise: number) {
  return new ShapeGeometry(new Shape(pointedArch(a, rise)));
}

function WestFront({ doorsOpen }: { doorsOpen: boolean }) {
  const m = mats();
  const fz: Range = [-1, 0];
  const H = C.facadeHeight;
  const d = C.doorHalfWidth;
  const archivolt = useMemo(() => band(pointedArch(d + 0.4, 5.5), 1.2, 0.8), [d]);
  const tympanum = useMemo(() => archFill(d, 5), [d]);
  const sideTympanum = useMemo(() => archFill(2.5, 3.5), []);
  const belfryArch = useMemo(() => archFill(1.1, 1.8), []);
  return (
    <group>
      <Slab x={[-C.halfWidth - 1, -d]} y={[0, H]} z={fz} m={m.outer} />
      <Slab x={[d, C.halfWidth + 1]} y={[0, H]} z={fz} m={m.outer} />
      <Slab x={[-d, d]} y={[C.doorHeight, H]} z={fz} m={m.outer} />
      {/* Twin towers, 69 m, with buttresses at the corners */}
      {both((s) => (
        <>
          <Slab x={mirror([10, C.halfWidth + 1], s)} y={[H, C.towerHeight]} z={[-1, 13]} m={m.outer} />
          <Slab x={mirror([C.halfWidth - 1, C.halfWidth + 1.6], s)} y={[0, C.towerHeight - 2]} z={[-2.4, -1]} m={m.dark} />
          <Slab x={mirror([9.2, 11], s)} y={[0, C.towerHeight - 2]} z={[-2.4, -1]} m={m.dark} />
          <Slab x={mirror([10, C.halfWidth + 1], s)} y={[C.towerHeight, C.towerHeight + 0.8]} z={[-1.4, 13.4]} m={m.dark} />
        </>
      ))}
      {/* Gallery of Kings: a row of 28 niches; the gallery of arches under the towers */}
      <Slab x={[-C.halfWidth - 1, C.halfWidth + 1]} y={[15.5, 16]} z={[-1.8, -1]} m={m.dark} />
      <Slab x={[-C.halfWidth - 1, C.halfWidth + 1]} y={[19, 19.5]} z={[-1.8, -1]} m={m.dark} />
      {range(-23, 23, 1.7).map((x) => (
        <mesh key={x} position={[x, 17.5, -1.02]} rotation-y={Math.PI} material={shadowRecess}>
          <planeGeometry args={[1.1, 2.6]} />
        </mesh>
      ))}
      <Slab x={[-C.halfWidth - 1, C.halfWidth + 1]} y={[H - 1.2, H]} z={[-1.5, -1]} m={m.dark} />
      {range(-22, 22, 2).map((x) => (
        <mesh key={x} position={[x, H - 4, -1.02]} rotation-y={Math.PI} material={shadowRecess}>
          <planeGeometry args={[0.9, 4.5]} />
        </mesh>
      ))}
      {/* Central portal: jambs, layered archivolts and a carved tympanum */}
      <Slab x={[-d - 1.2, -d]} y={[0, C.doorHeight]} z={[-1.8, -1]} m={m.dark} />
      <Slab x={[d, d + 1.2]} y={[0, C.doorHeight]} z={[-1.8, -1]} m={m.dark} />
      <mesh geometry={archivolt} position={[0, C.doorHeight, -1.8]} material={m.dark} />
      <mesh geometry={tympanum} position={[0, C.doorHeight, -1.03]} rotation-y={Math.PI} material={m.tympanum} />
      {/* Side portals and belfry openings */}
      {both((s) => (
        <group>
          <mesh position={[s * 14, 3.5, -1.02]} rotation-y={Math.PI} material={shadowRecess}>
            <planeGeometry args={[5, 7]} />
          </mesh>
          <mesh geometry={sideTympanum} position={[s * 14, 7, -1.02]} rotation-y={Math.PI} material={m.tympanum} />
          {[14.5, 19.5].map((x) => (
            <group key={x}>
              <mesh position={[s * x, 56, -1.02]} rotation-y={Math.PI} material={shadowRecess}>
                <planeGeometry args={[2.2, 12]} />
              </mesh>
              <mesh geometry={belfryArch} position={[s * x, 62, -1.02]} rotation-y={Math.PI} material={shadowRecess} />
            </group>
          ))}
        </group>
      ))}
      {/* West rose, about 10 m across, seen from both sides */}
      <mesh position={[0, 24, -1.03]} rotation-y={Math.PI} material={m.roses[0]}>
        <circleGeometry args={[4.8, 48]} />
      </mesh>
      <mesh position={[0, 24, 0.03]} material={m.roses[0]}>
        <circleGeometry args={[4.8, 48]} />
      </mesh>
      <mesh position={[0, 24, -1.6]} rotation-x={Math.PI / 2} material={m.dark}>
        <torusGeometry args={[5.1, 0.35, 8, 48]} />
      </mesh>
      <Doors open={doorsOpen} halfWidth={d} height={C.doorHeight} />
    </group>
  );
}

function Walls({ m }: { m: Material }) {
  const W = C.halfWidth;
  return (
    <group>
      {both((s) => (
        <>
          {NAVE_RUNS.map((z, i) => (
            <Slab key={i} x={mirror([W, W + 1], s)} y={[0, C.aisleHeight]} z={z} m={m} />
          ))}
          <Slab x={mirror([W, W + 1], s)} y={[0, C.naveHeight]} z={[C.transeptStart, C.transeptEnd]} m={m} />
          <Slab x={mirror([C.naveHalfWidth, W + 1], s)} y={[C.aisleHeight, C.naveHeight]} z={[C.transeptStart - 0.6, C.transeptStart]} m={m} />
          <Slab x={mirror([C.naveHalfWidth, W + 1], s)} y={[C.aisleHeight, C.naveHeight]} z={[C.transeptEnd, C.transeptEnd + 0.6]} m={m} />
          {NAVE_RUNS.map((z, i) => (
            <Slab key={`c${i}`} x={mirror([C.naveHalfWidth, C.naveHalfWidth + 0.6], s)} y={[C.aisleHeight, C.naveHeight]} z={z} m={m} />
          ))}
        </>
      ))}
      <mesh position={[0, C.aisleHeight / 2, C.apseCenterZ]} material={m}>
        <cylinderGeometry args={[W + 0.5, W + 0.5, C.aisleHeight, 32, 1, true, -Math.PI / 2, Math.PI]} />
      </mesh>
      <mesh position={[0, (C.aisleHeight + C.vaultSpring) / 2, C.apseCenterZ]} material={m}>
        <cylinderGeometry args={[6.3, 6.3, C.vaultSpring - C.aisleHeight, 24, 1, true, -Math.PI / 2, Math.PI]} />
      </mesh>
    </group>
  );
}

const dummy = new Object3D();

function useInstances(ref: RefObject<InstancedMesh | null>, items: { p: [number, number, number]; ry?: number; s?: [number, number, number] }[]) {
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    items.forEach((it, i) => {
      dummy.position.set(...it.p);
      dummy.rotation.set(0, it.ry ?? 0, 0);
      dummy.scale.set(...(it.s ?? [1, 1, 1]));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [ref, items]);
}

/** Round piers with moulded bases and carved capitals; on the nave side a slender shaft runs up to the vault. */
function Piers() {
  const m = mats();
  const caps = useRef<InstancedMesh>(null);
  const bases = useRef<InstancedMesh>(null);
  const shafts = useRef<InstancedMesh>(null);
  const arcade = PIERS.slice(0, -5);
  const capItems = useMemo(() => arcade.map(([x, z]) => ({ p: [x, C.arcadeSpring - 0.2, z] as [number, number, number] })), [arcade]);
  const baseItems = useMemo(() => arcade.map(([x, z]) => ({ p: [x, 0.25, z] as [number, number, number] })), [arcade]);
  const shaftItems = useMemo(
    () =>
      arcade
        .filter(([x]) => Math.abs(x) === 6)
        .map(([x, z]) => ({ p: [x - Math.sign(x) * 0.78, C.vaultSpring / 2, z] as [number, number, number] })),
    [arcade],
  );
  useInstances(caps, capItems);
  useInstances(bases, baseItems);
  useInstances(shafts, shaftItems);
  return (
    <group>
      {PIERS.map(([x, z], i) => (
        <mesh key={i} position={[x, C.aisleHeight / 2, z]} material={m.inner}>
          <cylinderGeometry args={[PIER_RADIUS, PIER_RADIUS, C.aisleHeight, 16]} />
        </mesh>
      ))}
      <instancedMesh ref={caps} args={[undefined, m.dark, capItems.length]}>
        <cylinderGeometry args={[1.05, PIER_RADIUS, 0.6, 16]} />
      </instancedMesh>
      <instancedMesh ref={bases} args={[undefined, m.dark, baseItems.length]}>
        <cylinderGeometry args={[PIER_RADIUS + 0.12, PIER_RADIUS + 0.22, 0.5, 16]} />
      </instancedMesh>
      <instancedMesh ref={shafts} args={[undefined, m.rib, shaftItems.length]}>
        <cylinderGeometry args={[0.14, 0.14, C.vaultSpring, 8]} />
      </instancedMesh>
      {CROSSING_PIERS.map(([x, z], i) => (
        <mesh key={`x${i}`} position={[x, C.naveHeight / 2, z]} material={m.inner}>
          <cylinderGeometry args={[CROSSING_PIER_RADIUS, CROSSING_PIER_RADIUS, C.naveHeight, 16]} />
        </mesh>
      ))}
    </group>
  );
}

/** The pointed arches between piers: wall panels with an arch cut out, instanced along every row of piers. */
function Arcades() {
  const m = mats();
  const ref = useRef<InstancedMesh>(null);
  const top = C.aisleHeight - C.arcadeSpring;
  const geometry = useMemo(() => {
    const g = wall(-3, 3, top, 0.6, [{ at: 0, halfWidth: 3 - PIER_RADIUS - 0.05, spring: 0, kind: 'pointed', rise: top - 0.35 }]);
    g.translate(0, 0, -0.3);
    return g;
  }, [top]);
  const items = useMemo(() => {
    const zs = [3, ...range(9, 57, 6), ...range(81, 99, 6)];
    return [-18, -12, -6, 6, 12, 18].flatMap((x) =>
      zs.map((z) => ({ p: [x, C.arcadeSpring, z] as [number, number, number], ry: Math.PI / 2 })),
    );
  }, []);
  useInstances(ref, items);
  return <instancedMesh ref={ref} args={[geometry, m.inner, items.length]} />;
}

/** Height of the nave vault's underside at a distance x from the centre line. */
function vaultY(x: number) {
  const a = C.naveHalfWidth;
  const cx = (VAULT_RISE ** 2 - a * a) / (2 * a);
  const r = a + cx;
  return C.vaultSpring + Math.sqrt(Math.max(0, r * r - (Math.abs(x) + cx) ** 2));
}

/** Pointed barrel vaults over the nave and transept, with transverse and diagonal ribs. */
function Vaults() {
  const m = mats();
  const profile = useMemo(() => pointedArch(C.naveHalfWidth, VAULT_RISE, 16), []);
  const naveVaults = useMemo(() => NAVE_RUNS.map(([z0, z1]) => sweep(profile, z0, z1)), [profile]);
  const transept = useMemo(() => sweep(profile, -C.halfWidth - 1, C.halfWidth + 1), [profile]);
  const apse = useMemo(() => {
    const g = new SphereGeometry(6.3, 24, 12, 0, Math.PI, 0, Math.PI / 2);
    g.scale(1, VAULT_RISE / 6.3, 1);
    return g;
  }, []);
  const ribs = useMemo(() => {
    const parts = [];
    // Transverse ribs across the nave at each bay, and across the transept arms.
    const arch = band(pointedArch(C.naveHalfWidth - 0.05, VAULT_RISE - 0.35), 0.4, 0.4);
    for (const z of [...range(6, 60, 6), C.transeptStart, C.transeptEnd, ...range(80, 98, 6)]) {
      parts.push(arch.clone().translate(0, C.vaultSpring, z - 0.2));
    }
    for (const x of [-18, -12, 12, 18]) {
      parts.push(arch.clone().translate(0, C.vaultSpring, -0.2).rotateY(Math.PI / 2).translate(x, 0, (C.transeptStart + C.transeptEnd) / 2));
    }
    // Two diagonal ribs per bay, following the curve of the vault.
    for (const [z0, z1] of BAYS) {
      for (const flip of [1, -1]) {
        const pts = Array.from({ length: 13 }, (_, i) => {
          const t = i / 12;
          const x = flip * (-C.naveHalfWidth + 2 * C.naveHalfWidth * t);
          return new Vector3(x, vaultY(x) - 0.12, z0 + (z1 - z0) * t);
        });
        parts.push(new TubeGeometry(new CatmullRomCurve3(pts), 24, 0.16, 6));
      }
    }
    // A ridge rib along the crown.
    for (const [z0, z1] of NAVE_RUNS) {
      parts.push(new TubeGeometry(new CatmullRomCurve3([new Vector3(0, C.naveHeight - 0.1, z0), new Vector3(0, C.naveHeight - 0.1, z1)]), 8, 0.14, 6));
    }
    return mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)));
  }, []);
  const T = 0.5;
  return (
    <group>
      {naveVaults.map((g, i) => (
        <mesh key={i} geometry={g} position-y={C.vaultSpring} material={m.vault} />
      ))}
      <mesh geometry={transept} position={[0, C.vaultSpring, (C.transeptStart + C.transeptEnd) / 2]} rotation-y={Math.PI / 2} material={m.vault} />
      <mesh geometry={apse} position={[0, C.vaultSpring, C.apseCenterZ]} material={m.vault} />
      <mesh geometry={ribs} material={m.rib} />
      {/* Aisle ceilings */}
      {both((s) =>
        NAVE_RUNS.map((z, i) => (
          <Slab key={i} x={mirror([C.naveHalfWidth + 0.3, C.halfWidth + 1], s)} y={[C.aisleHeight, C.aisleHeight + T]} z={z} m={m.vault} />
        )),
      )}
      <mesh position={[0, C.aisleHeight, C.apseCenterZ]} rotation-x={-Math.PI / 2} material={m.vault}>
        <ringGeometry args={[6.3, C.halfWidth + 0.5, 32, 1, Math.PI, Math.PI]} />
      </mesh>
    </group>
  );
}

function Roof() {
  const m = mats();
  const rise = 10;
  const run = C.naveHalfWidth + 0.5;
  const slope = Math.atan2(rise, run);
  const span = Math.hypot(rise, run);
  const len = C.apseCenterZ;
  return (
    <group>
      {both((s) => (
        <mesh position={[(s * run) / 2, C.naveHeight + rise / 2, len / 2]} rotation-z={-s * slope} material={m.roofLead}>
          <boxGeometry args={[span, 0.4, len]} />
        </mesh>
      ))}
      {/* Flying buttresses along the nave */}
      {both((s) =>
        range(9, 57, 12).map((z) => (
          <group key={z}>
            <Slab x={mirror([C.halfWidth + 1, C.halfWidth + 2.4], s)} y={[0, 20]} z={[z - 0.6, z + 0.6]} m={m.outer} />
            {/* Flyer: from the outer buttress up to the clerestory wall */}
            <mesh position={[s * 16, 23, z]} rotation-z={-s * 0.42} material={m.outer}>
              <boxGeometry args={[19.7, 0.7, 0.8]} />
            </mesh>
          </group>
        )),
      )}
      <mesh position={[0, (C.naveHeight + rise + C.spireHeight) / 2, (C.transeptStart + C.transeptEnd) / 2]} material={m.roofLead}>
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

const BAY_Z = [...Array(10)].map((_, i) => 3 + i * 6).concat([81, 87, 93, 99]);
const HIGH_WINDOW = { y: 19.5, h: 9 };

function Windows() {
  const m = mats();
  return (
    <group>
      {both((s) => (
        <>
          {BAY_Z.map((z, i) => (
            <Window
              key={`hi${z}`}
              position={[s * (C.naveHalfWidth - 0.02), HIGH_WINDOW.y, z]}
              rotationY={-s * (Math.PI / 2)}
              w={3.2}
              h={HIGH_WINDOW.h}
              m={m.lancets[i % m.lancets.length]}
            />
          ))}
          {BAY_Z.map((z, i) => (
            <Window
              key={`lo${z}`}
              position={[s * (C.halfWidth - 0.02), 6.6, z]}
              rotationY={-s * (Math.PI / 2)}
              w={2.6}
              h={5.4}
              m={m.lancets[(i + 2) % m.lancets.length]}
            />
          ))}
          {/* Transept roses, about 13 m across, with a soft coloured bloom */}
          <mesh position={[s * (C.halfWidth - 0.02), 21, (C.transeptStart + C.transeptEnd) / 2]} rotation-y={-s * (Math.PI / 2)} material={m.roses[s === 1 ? 1 : 2]}>
            <circleGeometry args={[5.6, 48]} />
          </mesh>
          <sprite position={[s * (C.halfWidth - 1), 21, (C.transeptStart + C.transeptEnd) / 2]} scale={16} material={m.windowGlow} />
        </>
      ))}
      <sprite position={[0, 24, 1]} scale={14} material={m.windowGlow} />
    </group>
  );
}

/** The high altar on marble steps, with a gilded altarpiece and six candlesticks. */
function Altar() {
  return (
    <group position={[ALTAR.x, 0, ALTAR.z]}>
      <mesh position={[0, 0.1, 0.4]} material={marble}>
        <boxGeometry args={[9, 0.2, 5]} />
      </mesh>
      <mesh position={[0, 0.3, 0.2]} material={marble}>
        <boxGeometry args={[6.5, 0.2, 3.4]} />
      </mesh>
      <mesh position={[0, 0.9, 0]} material={marble}>
        <boxGeometry args={[ALTAR.halfWidth * 2, 1, ALTAR.halfDepth * 2]} />
      </mesh>
      <mesh position={[0, 0.93, -ALTAR.halfDepth - 0.01]} material={gold}>
        <boxGeometry args={[ALTAR.halfWidth * 2 - 0.3, 0.7, 0.04]} />
      </mesh>
      {/* Altarpiece: a gilt frame with three painted panels and pinnacles */}
      <group position={[0, 1.4, 1.5]}>
        <mesh position={[0, 2, 0]} material={gold}>
          <boxGeometry args={[5, 4.2, 0.25]} />
        </mesh>
        {[-1.6, 0, 1.6].map((x) => (
          <mesh key={x} position={[x, x === 0 ? 2.1 : 1.9, -0.13]} rotation-y={Math.PI} material={iconPaint}>
            <planeGeometry args={[1.3, x === 0 ? 3.4 : 3]} />
          </mesh>
        ))}
        {[-2.4, -0.8, 0.8, 2.4].map((x) => (
          <mesh key={x} position={[x, 4.7, 0]} material={gold}>
            <coneGeometry args={[0.18, 1.4, 6]} />
          </mesh>
        ))}
        <mesh position={[0, 5.2, 0]} material={gold}>
          <coneGeometry args={[0.3, 2.2, 6]} />
        </mesh>
      </group>
      <mesh position={[0, 2.1, 0]} material={gold}>
        <boxGeometry args={[0.08, 1.4, 0.08]} />
      </mesh>
      <mesh position={[0, 2.4, 0]} material={gold}>
        <boxGeometry args={[0.7, 0.08, 0.08]} />
      </mesh>
      {[-1.6, -1.05, -0.5, 0.5, 1.05, 1.6].map((x) => (
        <group key={x} position={[x, 1.4, 0.2]}>
          <mesh position={[0, 0.3, 0]} material={gold}>
            <cylinderGeometry args={[0.025, 0.07, 0.6, 8]} />
          </mesh>
          <mesh position={[0, 0.66, 0]} material={bulb}>
            <sphereGeometry args={[0.025, 8, 8]} />
          </mesh>
          <sprite position={[0, 0.68, 0]} scale={0.18} material={flameGlow} />
        </group>
      ))}
      <pointLight position={[0, 3, -1.5]} color="#ffcf8a" intensity={70} distance={20} decay={2} />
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
          <mesh material={iron} rotation-x={Math.PI / 2} position-y={0.5}>
            <torusGeometry args={[0.8, 0.03, 6, 24]} />
          </mesh>
          <mesh position={[0, (C.naveHeight - 9) / 2, 0]} material={iron}>
            <cylinderGeometry args={[0.02, 0.02, C.naveHeight - 9, 4]} />
          </mesh>
          {[...Array(12)].map((_, i) => {
            const a = (i / 12) * Math.PI * 2;
            return (
              <group key={i} position={[Math.cos(a) * 1.4, 0.12, Math.sin(a) * 1.4]}>
                <mesh material={bulb}>
                  <sphereGeometry args={[0.05, 6, 6]} />
                </mesh>
                <sprite scale={0.35} material={flameGlow} />
              </group>
            );
          })}
          <pointLight color="#ffd09a" intensity={120} distance={30} decay={1.6} position={[0, -0.5, 0]} />
        </group>
      ))}
    </group>
  );
}

// Daylight slants in from the south (the -x side), through blue and red glass.
const GLASS = ['#7f9cff', '#ff9c8c', '#ffd890', '#b09cff'];
const SHAFTS: Shaft[] = [
  ...[9, 21, 33, 45, 57].map((z, i): Shaft => ({
    from: [-C.naveHalfWidth + 0.1, HIGH_WINDOW.y + 1, z],
    to: [-C.naveHalfWidth + 0.5 * (HIGH_WINDOW.y + 1), 0, z + 0.25 * (HIGH_WINDOW.y + 1)],
    width: 2.4,
    color: GLASS[i % GLASS.length],
    strength: 0.9,
  })),
  ...[15, 33].map((z): Shaft => ({ from: [-C.halfWidth + 0.1, 7, z], to: [-C.halfWidth + 3.6, 0, z + 1.8], width: 1.8, color: '#ffd8a8', strength: 0.7 })),
  { from: [0, 24, 0.5], to: [0, 0, 20], width: 7, color: '#c4a8ff', strength: 0.55 },
  { from: [-C.halfWidth + 0.3, 21, 68], to: [-6, 0, 72], width: 8, color: '#ffbf8a', strength: 0.6 },
];

export const notreDame: ChurchWorld = {
  info: churchById('notre-dame')!,
  Building: NotreDame,
  spawn: { x: 0, z: -45 },
  grounds: {
    minX: -60,
    maxX: 60,
    minZ: -110,
    surface: 'paving',
    surround: '#8c8a7c',
    trees: [-50, 50].flatMap((x) => [...Array(9)].map((_, i) => ({ kind: 'plane' as const, x, z: -12 - i * 11 }))),
  },
  interior: {
    contains: (x, z) =>
      Math.abs(x) < C.halfWidth - 0.5 && !(z > C.apseCenterZ && Math.hypot(x, z - C.apseCenterZ) > C.apseRadius - 0.5),
    obstacles: [
      ...PIERS.map(([x, z]) => ({ x, z, r: PIER_RADIUS + 0.12 })),
      ...CROSSING_PIERS.map(([x, z]) => ({ x, z, r: CROSSING_PIER_RADIUS })),
      { x: ALTAR.x, z: ALTAR.z + 0.5, hw: ALTAR.halfWidth + 0.6, hd: ALTAR.halfDepth + 1.3 },
    ],
  },
  pews: PEWS,
  standing: [-15, -9, 9, 15].flatMap((x) => range(10, 58, 3).map((z) => ({ x, z }))),
  light: { sky: '#a9bccd', air: '#1c1712', insideSun: 0.12, insideHemi: 0.35, fogInside: 140 },
  shafts: SHAFTS,
  sound: { reverbSeconds: 6.5, music: 'organ' },
};
