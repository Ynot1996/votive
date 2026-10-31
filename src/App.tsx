import { Canvas } from '@react-three/fiber';
import { EYE_HEIGHT, SPAWN } from '../shared/layout.ts';
import { Hud } from './ui/Hud.tsx';
import { Scene } from './world/Scene.tsx';

export function App() {
  return (
    <>
      <Canvas
        className="scene"
        dpr={[1, 2]}
        camera={{ fov: 70, near: 0.03, far: 1500, position: [SPAWN.x, EYE_HEIGHT, SPAWN.z] }}
      >
        <Scene />
      </Canvas>
      <Hud />
    </>
  );
}
