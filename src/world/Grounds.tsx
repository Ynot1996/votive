import { useMemo } from 'react';
import { PlaneGeometry } from 'three';
import { QUEUE_SPOTS } from '../../shared/layout.ts';
import type { ChurchWorld } from '../churches/types.ts';
import { metreUV } from './geometry.tsx';
import { iron } from './materials.ts';
import { groundTexture, pavingTexture, tile } from './textures.ts';

const QUEUE_ROWS = 6;

const SURFACES = {
  paving: () => tile(pavingTexture('#c4b8a2', 7), 2.4),
  travertine: () => tile(pavingTexture('#d9cdb3', 9), 3.2),
  grass: () => tile(groundTexture('#5e7440', 3, 'rgba(110,130,60,0.35)'), 3),
  gravel: () => tile(groundTexture('#a89c86', 4, 'rgba(80,70,60,0.25)'), 1.5),
};

/** The ground in front of the church: its surface, trees, and the queue barriers. */
export function Grounds({ world }: { world: ChurchWorld }) {
  const g = world.grounds;
  const w = g.maxX - g.minX;
  const d = -g.minZ;
  const map = useMemo(() => SURFACES[g.surface](), [g.surface]);
  const plane = useMemo(() => metreUV(new PlaneGeometry(w, d), w, d), [w, d]);
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[(g.minX + g.maxX) / 2, 0.005, g.minZ / 2]} geometry={plane}>
        <meshStandardMaterial map={map} roughness={0.95} />
      </mesh>
      {/* Land beyond the walkable area */}
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.02, 0]}>
        <planeGeometry args={[2000, 2000]} />
        <meshStandardMaterial color={g.surround} roughness={1} />
      </mesh>
      {g.trees.map((t, i) => (
        <Tree key={i} {...t} />
      ))}
      {g.queue !== false && <QueueBarriers />}
    </group>
  );
}

function Tree({ kind, x, z }: { kind: 'plane' | 'cypress' | 'oak'; x: number; z: number }) {
  if (kind === 'cypress') {
    return (
      <group position={[x, 0, z]}>
        <mesh position={[0, 0.8, 0]}>
          <cylinderGeometry args={[0.15, 0.2, 1.6, 6]} />
          <meshStandardMaterial color="#4a3b2c" />
        </mesh>
        <mesh position={[0, 5.5, 0]}>
          <coneGeometry args={[1.1, 9, 10]} />
          <meshStandardMaterial color="#2f4a2a" roughness={1} />
        </mesh>
      </group>
    );
  }
  const big = kind === 'plane';
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, big ? 2.5 : 1.8, 0]}>
        <cylinderGeometry args={[0.25, 0.35, big ? 5 : 3.6, 8]} />
        <meshStandardMaterial color="#5a4a3a" />
      </mesh>
      <mesh position={[0, big ? 7 : 5, 0]}>
        <sphereGeometry args={[big ? 3.6 : 3, 12, 10]} />
        <meshStandardMaterial color={big ? '#5f7a45' : '#4f6b38'} roughness={1} />
      </mesh>
    </group>
  );
}

function QueueBarriers() {
  const first = QUEUE_SPOTS[0];
  const last = QUEUE_SPOTS[9];
  const x0 = first.x - 0.6;
  const x1 = last.x + 0.6;
  const rows = [...Array(QUEUE_ROWS + 1)].map((_, r) => first.z + 0.65 - r * 1.3);
  return (
    <group>
      {rows.map((z, r) => {
        // Alternate the open end so the line snakes back and forth.
        const openLeft = r % 2 === 1;
        const a = openLeft ? x0 + 1.2 : x0;
        const b = openLeft ? x1 : x1 - 1.2;
        if (r === 0) return null;
        return (
          <group key={z}>
            {[a, b].map((x) => (
              <mesh key={x} position={[x, 0.5, z]} material={iron}>
                <cylinderGeometry args={[0.04, 0.06, 1, 8]} />
              </mesh>
            ))}
            <mesh position={[(a + b) / 2, 0.9, z]} rotation-z={Math.PI / 2}>
              <cylinderGeometry args={[0.02, 0.02, b - a, 6]} />
              <meshStandardMaterial color="#7a1420" roughness={0.6} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}
