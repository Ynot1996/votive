import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import type { Mesh, Object3D, Sprite } from 'three';
import { CANDLE_SIZES, STAND_ROWS, slotPosition, type Stand } from '../../shared/layout.ts';
import type { Candle } from '../../shared/protocol.ts';
import { net, serverNow } from '../net.ts';
import { ui } from '../player.ts';
import { useStore } from '../store.ts';
import { flame, flameGlow, gold, iconMaterial, iron, redGlass, tinCup, wax } from './materials.ts';

/** Re-render on an interval so candles visibly burn down. */
function useServerNow(intervalMs: number) {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    const id = setInterval(() => setNow(serverNow()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

/** Fraction of the candle left, 1 when freshly lit and 0 when burned out. */
export function remaining(c: Candle, now: number) {
  return Math.min(1, Math.max(0, (c.expiresAt - now) / (c.expiresAt - c.litAt)));
}

export function Stands({ stands }: { stands: Stand[] }) {
  const candles = useStore(net, (s) => s.candles);
  const now = useServerNow(5000);
  const byStand = useMemo(() => {
    const map = new Map<string, Candle[]>();
    for (const c of Object.values(candles)) {
      if (c.expiresAt <= now) continue;
      map.set(c.standId, [...(map.get(c.standId) ?? []), c]);
    }
    return map;
  }, [candles, now]);

  return (
    <>
      {stands.map((s) => (
        <CandleStand key={s.id} stand={s} candles={byStand.get(s.id) ?? []} now={now} />
      ))}
    </>
  );
}

function CandleStand({ stand, candles, now }: { stand: Stand; candles: Candle[]; now: number }) {
  const open = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 5) return;
    e.stopPropagation();
    // The stand's hit area sits in front of its candles, so look for a candle further along the ray.
    for (const hit of e.intersections) {
      for (let o: Object3D | null = hit.object; o; o = o.parent) {
        if (typeof o.userData.candleId === 'string') {
          ui.set({ candleId: o.userData.candleId, standId: null });
          return;
        }
      }
    }
    ui.set({ standId: stand.id, candleId: null });
  };
  // Even one tealight should visibly warm the stand; a full one glows like a hearth.
  const glow = Math.min(18, 4 + candles.length * 0.8);

  return (
    <group position={[stand.x, 0, stand.z]} rotation-y={stand.rotY}>
      <group onClick={open}>
        {[...Array(STAND_ROWS)].map((_, row) => {
          const [, y, z] = slotPosition(row * 16);
          return (
            <mesh key={row} position={[0, y - 0.015, z]} material={iron}>
              <boxGeometry args={[1.7, 0.03, 0.14]} />
            </mesh>
          );
        })}
        {[-0.84, 0.84].flatMap((x) =>
          [0.16, -0.16].map((z) => {
            const h = z > 0 ? 0.8 : 1.06;
            return (
              <mesh key={`${x},${z}`} position={[x, h / 2, z]} material={iron}>
                <boxGeometry args={[0.03, h, 0.03]} />
              </mesh>
            );
          }),
        )}
        {/* Offering box */}
        <mesh position={[0.98, 0.55, 0.1]} material={iron}>
          <boxGeometry args={[0.2, 1.1, 0.2]} />
        </mesh>
        {/* Generous invisible hit area so the stand is easy to click */}
        <mesh position={[0, 0.9, 0]}>
          <boxGeometry args={[1.9, 0.6, 0.5]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
        {candles.map((c) => (
          <CandleMesh key={c.id} candle={c} now={now} />
        ))}
      </group>
      {/* Icon on the chapel wall behind the stand */}
      <group position={[0, 2.5, -1.62]}>
        <mesh material={gold}>
          <boxGeometry args={[1.35, 1.95, 0.06]} />
        </mesh>
        <mesh position={[0, 0, 0.035]} material={iconMaterial(stand.id)}>
          <planeGeometry args={[1.15, 1.75]} />
        </mesh>
      </group>
      {/* A dim chapel lamp so an empty stand is still findable, plus the warmth of lit candles */}
      <pointLight position={[0, 2.6, 0.8]} color="#ffbf7a" intensity={6} distance={9} decay={2} />
      {candles.length > 0 && <pointLight position={[0, 1.4, 0.5]} color="#ffad55" intensity={glow} distance={7} decay={2} />}
    </group>
  );
}

/** Width of the glow around each flame, in metres; wide enough to spot a single tealight from the aisle. */
const HALO = 0.2;

function CandleMesh({ candle, now }: { candle: Candle; now: number }) {
  const flameRef = useRef<Mesh>(null);
  const haloRef = useRef<Sprite>(null);
  const phase = useMemo(() => Math.random() * 100, []);
  const spec = CANDLE_SIZES[candle.size];
  const f = remaining(candle, now);
  const h = spec.height * (0.08 + 0.92 * f);
  const r = spec.radius;
  const [x, y, z] = slotPosition(candle.slot);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime * 9 + phase;
    const flicker = 1 + Math.sin(t) * 0.08 + Math.sin(t * 2.3) * 0.05;
    flameRef.current?.scale.set(1, 2.4 * flicker, 1);
    haloRef.current?.scale.setScalar(HALO * flicker);
  });

  return (
    <group position={[x, y, z]} userData={{ candleId: candle.id }}>
      <mesh position={[0, h / 2, 0]} material={wax}>
        <cylinderGeometry args={[r, r, h, 14]} />
      </mesh>
      {candle.size === 'small' && (
        <mesh position={[0, 0.009, 0]} material={tinCup}>
          <cylinderGeometry args={[r + 0.002, r + 0.002, 0.018, 16, 1, true]} />
        </mesh>
      )}
      {candle.size === 'medium' && (
        <mesh position={[0, 0.04, 0]} material={redGlass}>
          <cylinderGeometry args={[r + 0.007, r + 0.004, 0.08, 16, 1, true]} />
        </mesh>
      )}
      <mesh ref={flameRef} position={[0, h + 0.016, 0]} scale={[1, 2.4, 1]} material={flame}>
        <sphereGeometry args={[0.008, 8, 8]} />
      </mesh>
      <sprite ref={haloRef} position={[0, h + 0.02, 0]} material={flameGlow} scale={HALO} />
    </group>
  );
}
