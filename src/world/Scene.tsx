import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, Fog, type DirectionalLight, type HemisphereLight } from 'three';
import { setChurchSound } from '../audio.ts';
import type { ChurchWorld } from '../churches/types.ts';
import { net } from '../net.ts';
import { player } from '../player.ts';
import { useStore } from '../store.ts';
import { LightShafts } from './Furniture.tsx';
import { Grounds } from './Grounds.tsx';
import { People } from './People.tsx';
import { Player } from './Player.tsx';
import { Stands } from './Stands.tsx';

/** Daylight outside; each church's own dim interior air once you step in. */
function Lights({ world }: { world: ChurchWorld }) {
  const sun = useRef<DirectionalLight>(null);
  const hemi = useRef<HemisphereLight>(null);
  const sky = useMemo(() => new Color(world.light.sky), [world]);
  const air = useMemo(() => new Color(world.light.air), [world]);
  useFrame(({ scene }, dt) => {
    const inside = player.get().zone === 'inside';
    const k = Math.min(1, dt * 2);
    const L = world.light;
    if (sun.current) sun.current.intensity += ((inside ? L.insideSun : 2.4) - sun.current.intensity) * k;
    if (hemi.current) hemi.current.intensity += ((inside ? L.insideHemi : 1.1) - hemi.current.intensity) * k;
    const fog = scene.fog as Fog;
    fog.color.lerp(inside ? air : sky, k);
    fog.far += ((inside ? L.fogInside : 450) - fog.far) * k;
    (scene.background as Color).lerp(inside ? air : sky, k);
  });
  return (
    <>
      <hemisphereLight ref={hemi} args={['#dfe8f2', '#6b5f50', 1.1]} />
      <directionalLight ref={sun} position={[-60, 90, -80]} intensity={2.4} color="#fff3e0" />
    </>
  );
}

export function Scene({ world }: { world: ChurchWorld }) {
  const doorsOpen = useStore(net, (s) => s.state === 'inside');
  const inside = useStore(player, (s) => s.zone !== 'square');
  const { Building } = world;
  useEffect(() => setChurchSound(world.sound), [world]);
  return (
    <>
      <color attach="background" args={[world.light.sky]} />
      <fog attach="fog" args={[world.light.sky, 40, 450]} />
      <Lights world={world} />
      <Grounds world={world} />
      <Building doorsOpen={doorsOpen} />
      <LightShafts shafts={world.shafts} visible={inside} />
      <Stands stands={world.info.stands} />
      <People world={world} />
      <Player world={world} />
    </>
  );
}
