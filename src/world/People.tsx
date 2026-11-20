import { useLayoutEffect, useMemo, useRef } from 'react';
import { Color, InstancedMesh, Object3D } from 'three';
import { QUEUE_SPOTS, pewSeats } from '../../shared/layout.ts';
import type { ChurchWorld } from '../churches/types.ts';
import { net } from '../net.ts';
import { useStore } from '../store.ts';

const COATS = ['#2f3a4a', '#5a3b32', '#3d4a3a', '#6b5b4a', '#262626', '#4a4a5e', '#7a6a55', '#523040'];
const dummy = new Object3D();
const color = new Color();

/** Shuffled order, fixed so the same seats fill up as more people come in. */
function shuffled<T>(items: T[]) {
  const seats = [...items];
  let seed = 42;
  for (let i = seats.length - 1; i > 0; i--) {
    seed = (seed * 16807) % 2147483647;
    const j = seed % (i + 1);
    [seats[i], seats[j]] = [seats[j], seats[i]];
  }
  return seats;
}

/**
 * Stand-ins for the other visitors: those inside sit in the pews (or stand,
 * once the pews are full or where there are none), those waiting stand in
 * the queue outside.
 */
export function People({ world }: { world: ChurchWorld }) {
  const { state, position, inside, queued } = useStore(net, (s) => s);
  const seats = useMemo(() => shuffled(world.pews.flatMap(pewSeats)), [world]);
  const standing = useMemo(() => shuffled(world.standing), [world]);

  const others = Math.max(0, inside - (state === 'inside' ? 1 : 0));
  const seatedCount = Math.min(seats.length, others);
  const standingCount = Math.min(standing.length, others - seatedCount);
  const queueSpots = useMemo(() => {
    const mine = state === 'queued' ? position - 1 : -1;
    return QUEUE_SPOTS.slice(0, queued).filter((_, i) => i !== mine);
  }, [state, position, queued]);

  return (
    <>
      <Figures spots={seats.slice(0, seatedCount)} max={seats.length} seated />
      <Figures spots={standing.slice(0, standingCount)} max={standing.length} seated={false} />
      <Figures spots={queueSpots} max={QUEUE_SPOTS.length} seated={false} />
    </>
  );
}

function Figures({ spots, max, seated }: { spots: { x: number; z: number }[]; max: number; seated: boolean }) {
  const body = useRef<InstancedMesh>(null);
  const head = useRef<InstancedMesh>(null);

  useLayoutEffect(() => {
    if (!body.current || !head.current) return;
    spots.forEach((p, i) => {
      dummy.position.set(p.x, seated ? 0.78 : 0.9, p.z);
      dummy.scale.set(1, seated ? 0.72 : 1, 1);
      dummy.updateMatrix();
      body.current!.setMatrixAt(i, dummy.matrix);
      body.current!.setColorAt(i, color.set(COATS[(i * 7) % COATS.length]));
      dummy.position.set(p.x, seated ? 1.32 : 1.62, p.z);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      head.current!.setMatrixAt(i, dummy.matrix);
    });
    body.current.count = spots.length;
    head.current.count = spots.length;
    body.current.instanceMatrix.needsUpdate = true;
    head.current.instanceMatrix.needsUpdate = true;
    if (body.current.instanceColor) body.current.instanceColor.needsUpdate = true;
    body.current.computeBoundingSphere();
    head.current.computeBoundingSphere();
  }, [spots, seated]);

  return (
    <>
      <instancedMesh ref={body} args={[undefined, undefined, Math.max(1, max)]} frustumCulled={false}>
        <capsuleGeometry args={[0.2, 0.9, 4, 10]} />
        <meshStandardMaterial roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={head} args={[undefined, undefined, Math.max(1, max)]} frustumCulled={false}>
        <sphereGeometry args={[0.12, 12, 10]} />
        <meshStandardMaterial color="#d8b89a" roughness={0.8} />
      </instancedMesh>
    </>
  );
}
