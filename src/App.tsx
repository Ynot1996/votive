import { useEffect } from 'react';
import { Canvas } from '@react-three/fiber';
import { EYE_HEIGHT } from '../shared/layout.ts';
import { WORLDS } from './churches/index.ts';
import { nav } from './nav.ts';
import { connect } from './net.ts';
import { isTouch } from './player.ts';
import { useStore } from './store.ts';
import { ChurchPicker } from './ui/ChurchPicker.tsx';
import { Hud } from './ui/Hud.tsx';
import { Scene } from './world/Scene.tsx';

export function App() {
  const church = useStore(nav, (s) => s.church);
  useEffect(() => connect(church), [church]);

  if (!church) return <ChurchPicker />;
  const world = WORLDS[church];
  return (
    <>
      {/* Keyed by church so each one gets a fresh scene and camera. */}
      <Canvas
        key={church}
        className="scene"
        // Phones have high-density screens but small GPUs; full resolution would halve the frame rate.
        dpr={isTouch ? [1, 1.5] : [1, 2]}
        camera={{ fov: 70, near: 0.03, far: 1500, position: [world.spawn.x, EYE_HEIGHT, world.spawn.z] }}
      >
        <Scene world={world} />
      </Canvas>
      <Hud world={world} />
    </>
  );
}
