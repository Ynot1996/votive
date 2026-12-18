import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import type { PlayerPos } from '../../shared/protocol.ts';
import { net } from '../net.ts';
import { useStore } from '../store.ts';

// Everyone else who is here, as small rounded figures. Positions arrive a few
// times a second, so each figure glides toward its latest one.

const OUTFITS = ['#e8789a', '#7fa8d8', '#f2b65a', '#8cc59a', '#b39ddb', '#f28b6b', '#6fc2c0', '#d9a6c8'];
const HAIR = ['#3a2a20', '#6b4a2a', '#c99a5a', '#1f1a18', '#8a4030'];
const SKIN = ['#f3d2b8', '#e2b48a', '#c08a60', '#8d5a3a'];
/** How quickly a figure catches up with its reported position, per second. */
const FOLLOW = 10;

function pick<T>(list: T[], id: string, salt: number) {
  let h = salt;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return list[Math.abs(h) % list.length];
}

export function Avatars() {
  const players = useStore(net, (s) => s.players);
  return (
    <>
      {players.map((p) => (
        <Avatar key={p.id} target={p} />
      ))}
    </>
  );
}

function Avatar({ target }: { target: PlayerPos }) {
  const ref = useRef<Group>(null);
  const look = useMemo(
    () => ({ outfit: pick(OUTFITS, target.id, 1), hair: pick(HAIR, target.id, 2), skin: pick(SKIN, target.id, 3) }),
    [target.id],
  );
  const placed = useRef(false);

  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    const y = target.seated ? -0.4 : 0;
    if (!placed.current) {
      g.position.set(target.x, y, target.z);
      g.rotation.y = target.yaw;
      placed.current = true;
      return;
    }
    const k = Math.min(1, dt * FOLLOW);
    g.position.x += (target.x - g.position.x) * k;
    g.position.z += (target.z - g.position.z) * k;
    g.position.y += (y - g.position.y) * k;
    // Turn the short way round.
    let d = target.yaw - g.rotation.y;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    g.rotation.y += d * k;
  });

  // The player's camera looks down -z at yaw 0, so the face points that way too.
  return (
    <group ref={ref}>
      <mesh position={[0, 0.62, 0]}>
        <capsuleGeometry args={[0.26, 0.55, 6, 14]} />
        <meshStandardMaterial color={look.outfit} roughness={0.8} />
      </mesh>
      <mesh position={[0, 1.32, 0]}>
        <sphereGeometry args={[0.27, 20, 16]} />
        <meshStandardMaterial color={look.skin} roughness={0.7} />
      </mesh>
      {/* Hair: a cap over the back and top of the head */}
      <mesh position={[0, 1.36, 0.03]} rotation-x={-0.35}>
        <sphereGeometry args={[0.29, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
        <meshStandardMaterial color={look.hair} roughness={0.9} />
      </mesh>
      {[-0.09, 0.09].map((x) => (
        <mesh key={x} position={[x, 1.33, -0.25]}>
          <sphereGeometry args={[0.035, 8, 8]} />
          <meshBasicMaterial color="#2a1e1a" />
        </mesh>
      ))}
      {/* Rosy cheeks */}
      {[-0.15, 0.15].map((x) => (
        <mesh key={x} position={[x, 1.26, -0.22]}>
          <sphereGeometry args={[0.04, 8, 8]} />
          <meshBasicMaterial color="#f0a0a0" transparent opacity={0.6} />
        </mesh>
      ))}
    </group>
  );
}
