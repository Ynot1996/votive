import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, Fog, type DirectionalLight, type HemisphereLight } from 'three';
import { net } from '../net.ts';
import { player } from '../player.ts';
import { useStore } from '../store.ts';
import { Cathedral } from './Cathedral.tsx';
import { Parvis } from './Parvis.tsx';
import { People } from './People.tsx';
import { Player } from './Player.tsx';
import { Stands } from './Stands.tsx';

const SKY = new Color('#a9bccd');
const NAVE_AIR = new Color('#1c1712');

/** Daylight on the square; dim, warm candlelit air once you step inside. */
function Lights() {
  const sun = useRef<DirectionalLight>(null);
  const hemi = useRef<HemisphereLight>(null);
  useFrame(({ scene }, dt) => {
    const inside = player.get().zone === 'inside';
    const k = Math.min(1, dt * 2);
    if (sun.current) sun.current.intensity += ((inside ? 0.12 : 2.4) - sun.current.intensity) * k;
    if (hemi.current) hemi.current.intensity += ((inside ? 0.35 : 1.1) - hemi.current.intensity) * k;
    const fog = scene.fog as Fog;
    fog.color.lerp(inside ? NAVE_AIR : SKY, k);
    fog.far += ((inside ? 140 : 450) - fog.far) * k;
    (scene.background as Color).lerp(inside ? NAVE_AIR : SKY, k);
  });
  return (
    <>
      <hemisphereLight ref={hemi} args={['#dfe8f2', '#6b5f50', 1.1]} />
      <directionalLight ref={sun} position={[-60, 90, -80]} intensity={2.4} color="#fff3e0" />
    </>
  );
}

export function Scene() {
  const doorsOpen = useStore(net, (s) => s.state === 'inside');
  return (
    <>
      <color attach="background" args={[SKY.getHex()]} />
      <fog attach="fog" args={[SKY.getHex(), 40, 450]} />
      <Lights />
      <Parvis />
      <Cathedral doorsOpen={doorsOpen} />
      <Stands />
      <People />
      <Player />
    </>
  );
}
