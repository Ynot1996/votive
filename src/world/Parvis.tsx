import { useMemo } from 'react';
import { PARVIS, QUEUE_SPOTS } from '../../shared/layout.ts';
import { iron } from './materials.ts';
import { pavingTexture } from './textures.ts';

const TREE_Z = [...Array(9)].map((_, i) => -12 - i * 11);
const QUEUE_ROWS = 6;

/** The square in front of the west front, with plane trees and the queue barriers. */
export function Parvis() {
  const paving = useMemo(() => pavingTexture(30, 28), []);
  const w = PARVIS.maxX - PARVIS.minX;
  const d = -PARVIS.minZ;
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.005, PARVIS.minZ / 2]}>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial map={paving} roughness={0.95} />
      </mesh>
      {/* City ground beyond the square */}
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.02, 0]}>
        <planeGeometry args={[2000, 2000]} />
        <meshStandardMaterial color="#8c8a7c" roughness={1} />
      </mesh>
      {[-50, 50].flatMap((x) =>
        TREE_Z.map((z) => (
          <group key={`${x},${z}`} position={[x, 0, z]}>
            <mesh position={[0, 2.5, 0]}>
              <cylinderGeometry args={[0.25, 0.35, 5, 8]} />
              <meshStandardMaterial color="#5a4a3a" />
            </mesh>
            <mesh position={[0, 7, 0]}>
              <sphereGeometry args={[3.6, 12, 10]} />
              <meshStandardMaterial color="#5f7a45" roughness={1} />
            </mesh>
          </group>
        )),
      )}
      <QueueBarriers />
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
