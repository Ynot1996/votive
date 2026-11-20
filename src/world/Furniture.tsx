import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { AdditiveBlending, Color, DoubleSide, Group, InstancedMesh, MeshBasicMaterial, Object3D, Quaternion, Vector3 } from 'three';
import { pewSeats, type Pew } from '../../shared/layout.ts';
import type { Shaft } from '../churches/types.ts';
import { player } from '../player.ts';
import { oak, pewWood } from './materials.ts';
import { poolTexture, rng, shaftTexture } from './textures.ts';

/** A pair of oak doors in the front wall (z in [-1, 0]) that swing open when you're let in. */
export function Doors({ open, halfWidth, height }: { open: boolean; halfWidth: number; height: number }) {
  const left = useRef<Group>(null);
  const right = useRef<Group>(null);
  useFrame((_, dt) => {
    const target = open ? Math.PI / 2 - 0.25 : 0;
    const k = Math.min(1, dt * 2.5);
    if (left.current) left.current.rotation.y += (-target - left.current.rotation.y) * k;
    if (right.current) right.current.rotation.y += (target - right.current.rotation.y) * k;
  });
  const w = halfWidth;
  return (
    <>
      <group ref={left} position={[-w, 0, -0.5]}>
        <mesh position={[w / 2, height / 2, 0]} material={oak}>
          <boxGeometry args={[w, height, 0.15]} />
        </mesh>
      </group>
      <group ref={right} position={[w, 0, -0.5]}>
        <mesh position={[-w / 2, height / 2, 0]} material={oak}>
          <boxGeometry args={[w, height, 0.15]} />
        </mesh>
      </group>
    </>
  );
}

const dummy = new Object3D();

/** Benches facing the altar, drawn as instances. Click one to sit down. */
export function Pews({ pews }: { pews: Pew[] }) {
  const seat = useRef<InstancedMesh>(null);
  const back = useRef<InstancedMesh>(null);
  const kneeler = useRef<InstancedMesh>(null);
  const ends = useRef<InstancedMesh>(null);

  useLayoutEffect(() => {
    const place = (mesh: InstancedMesh | null, dy: number, dz: number) => {
      if (!mesh) return;
      pews.forEach((p, i) => {
        dummy.position.set(p.x, dy, p.z + dz);
        dummy.scale.set(p.length, 1, 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    };
    place(seat.current, 0.45, 0);
    place(back.current, 0.68, -0.24);
    place(kneeler.current, 0.12, 0.36);
    if (ends.current) {
      pews.forEach((p, i) => {
        for (const s of [0, 1]) {
          dummy.position.set(p.x + (s ? 1 : -1) * (p.length / 2 + 0.03), 0.47, p.z - 0.05);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          ends.current!.setMatrixAt(i * 2 + s, dummy.matrix);
        }
      });
      ends.current.instanceMatrix.needsUpdate = true;
      ends.current.computeBoundingSphere();
    }
  }, [pews]);

  const sit = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 5 || e.instanceId === undefined) return;
    e.stopPropagation();
    if (player.get().zone !== 'inside') return;
    const seats = pewSeats(pews[e.instanceId]);
    const best = seats.reduce((a, b) => (Math.abs(b.x - e.point.x) < Math.abs(a.x - e.point.x) ? b : a));
    player.set({ seat: best });
  };

  const wood = pewWood();
  return (
    <group>
      <instancedMesh ref={seat} args={[undefined, wood, pews.length]} onClick={sit}>
        <boxGeometry args={[1, 0.07, 0.42]} />
      </instancedMesh>
      <instancedMesh ref={back} args={[undefined, wood, pews.length]} onClick={sit}>
        <boxGeometry args={[1, 0.5, 0.06]} />
      </instancedMesh>
      <instancedMesh ref={kneeler} args={[undefined, wood, pews.length]}>
        <boxGeometry args={[1, 0.1, 0.16]} />
      </instancedMesh>
      <instancedMesh ref={ends} args={[undefined, wood, pews.length * 2]}>
        <boxGeometry args={[0.06, 0.94, 0.62]} />
      </instancedMesh>
    </group>
  );
}

const beamTex = shaftTexture();
const poolTex = poolTexture();
const up = new Vector3(0, 1, 0);

/**
 * Beams of daylight from the windows, with motes of dust drifting through them
 * and a soft coloured pool where each lands. Drawn additively, so they only
 * ever brighten what's behind them.
 */
export function LightShafts({ shafts, visible }: { shafts: Shaft[]; visible: boolean }) {
  const group = useRef<Group>(null);
  const fade = useRef(0);
  const beams = useMemo(
    () =>
      shafts.map((s) => {
        const from = new Vector3(...s.from);
        const to = new Vector3(...s.to);
        const dir = new Vector3().subVectors(to, from);
        const length = dir.length();
        const mid = new Vector3().addVectors(from, to).multiplyScalar(0.5);
        const q = new Quaternion().setFromUnitVectors(up, dir.clone().normalize().negate());
        const color = new Color(s.color);
        const strength = s.strength ?? 1;
        return {
          mid,
          q,
          length,
          to,
          width: s.width,
          beam: new MeshBasicMaterial({
            map: beamTex,
            color: color.clone().multiplyScalar(0.22 * strength),
            transparent: true,
            blending: AdditiveBlending,
            depthWrite: false,
            side: DoubleSide,
            toneMapped: false,
          }),
          pool: new MeshBasicMaterial({
            map: poolTex,
            color: color.clone().multiplyScalar(0.5 * strength),
            transparent: true,
            blending: AdditiveBlending,
            depthWrite: false,
            toneMapped: false,
          }),
        };
      }),
    [shafts],
  );

  useFrame((_, dt) => {
    fade.current += ((visible ? 1 : 0) - fade.current) * Math.min(1, dt * 1.5);
    if (group.current) group.current.visible = fade.current > 0.01;
    for (const b of beams) {
      b.beam.opacity = fade.current;
      b.pool.opacity = fade.current;
    }
  });

  return (
    <group ref={group}>
      {beams.map((b, i) => (
        <group key={i}>
          {/* Two crossed planes read as a volume from most angles. */}
          {[0, Math.PI / 2].map((rot) => (
            <group key={rot} position={b.mid} quaternion={b.q}>
              <mesh rotation-y={rot} material={b.beam}>
                <planeGeometry args={[b.width, b.length]} />
              </mesh>
            </group>
          ))}
          <mesh position={[b.to.x, 0.03, b.to.z]} rotation-x={-Math.PI / 2} material={b.pool}>
            <planeGeometry args={[b.width * 2.2, b.width * 3]} />
          </mesh>
        </group>
      ))}
      <Dust shafts={shafts} />
    </group>
  );
}

function Dust({ shafts }: { shafts: Shaft[] }) {
  const ref = useRef<InstancedMesh>(null);
  const motes = useMemo(() => {
    const rand = rng(99);
    return shafts.flatMap((s) =>
      Array.from({ length: 40 }, () => ({
        s,
        t: rand(),
        off: [(rand() - 0.5) * s.width * 0.7, (rand() - 0.5) * s.width * 0.7] as const,
        speed: 0.004 + rand() * 0.01,
        phase: rand() * 10,
      })),
    );
  }, [shafts]);

  useFrame(({ clock }) => {
    const mesh = ref.current;
    if (!mesh) return;
    const time = clock.elapsedTime;
    motes.forEach((m, i) => {
      // Drift slowly down each beam and sway a little, wrapping back to the top.
      const t = (m.t + time * m.speed) % 1;
      const [fx, fy, fz] = m.s.from;
      const [tx, ty, tz] = m.s.to;
      dummy.position.set(
        fx + (tx - fx) * t + m.off[0] + Math.sin(time * 0.3 + m.phase) * 0.15,
        fy + (ty - fy) * t,
        fz + (tz - fz) * t + m.off[1],
      );
      dummy.scale.setScalar(0.6 + Math.sin(time + m.phase) * 0.4);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, motes.length]} frustumCulled={false}>
      <sphereGeometry args={[0.012, 4, 3]} />
      <meshBasicMaterial color="#fff2d0" transparent opacity={0.6} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
    </instancedMesh>
  );
}
