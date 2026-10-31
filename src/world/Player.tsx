import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { EYE_HEIGHT, SPAWN, STANDS } from '../../shared/layout.ts';
import { leaveCathedral, net } from '../net.ts';
import { player, playerPos, teleport, type Zone } from '../player.ts';
import { PORTAL_OUTER_Z, walkable } from './collision.ts';

const WALK = 3;
const RUN = 6.5;
const TURN = 1.8;
const SEATED_EYE = 1.2;
const STAND_REACH = 3.5;

function isTyping() {
  const el = document.activeElement;
  return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement;
}

function zoneAt(x: number, z: number): Zone {
  if (z >= PORTAL_OUTER_Z) return 'inside';
  return z > -14 && Math.abs(x) < 10 ? 'portal' : 'square';
}

/** First-person walker: WASD to move, arrows to turn, drag to look. */
export function Player() {
  const { camera, gl } = useThree();
  const keys = useRef(new Set<string>());
  const look = useRef({ yaw: Math.PI, pitch: 0.08 });

  useEffect(() => {
    camera.position.set(SPAWN.x, EYE_HEIGHT, SPAWN.z);
  }, [camera]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (isTyping()) return;
      keys.current.add(e.code);
      if (e.code.startsWith('Arrow')) e.preventDefault();
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.code);
    const clear = () => keys.current.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', clear);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', clear);
    };
  }, []);

  useEffect(() => {
    const el = gl.domElement;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    const down = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const move = (e: PointerEvent) => {
      if (!dragging) return;
      look.current.yaw -= (e.clientX - lastX) * 0.0045;
      look.current.pitch = Math.max(-1.2, Math.min(1.3, look.current.pitch - (e.clientY - lastY) * 0.0045));
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const up = () => (dragging = false);
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => {
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
  }, [gl]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const k = keys.current;
    const l = look.current;
    const p = player.get();
    const n = net.get();

    if (teleport.to) {
      playerPos.x = teleport.to.x;
      playerPos.z = teleport.to.z;
      teleport.to = null;
      player.set({ seat: null });
    }

    if (k.has('ArrowLeft')) l.yaw += TURN * dt;
    if (k.has('ArrowRight')) l.yaw -= TURN * dt;
    const forward = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
    const strafe = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0);

    let eye = EYE_HEIGHT;
    if (p.seat) {
      if (forward || strafe) {
        // Stand up into the centre aisle.
        playerPos.x = 0;
        playerPos.z = p.seat.z;
        player.set({ seat: null });
      } else {
        playerPos.x = p.seat.x;
        playerPos.z = p.seat.z + 0.05;
        eye = SEATED_EYE;
      }
    } else if (forward || strafe) {
      const speed = (k.has('ShiftLeft') || k.has('ShiftRight') ? RUN : WALK) * dt;
      const sin = Math.sin(l.yaw);
      const cos = Math.cos(l.yaw);
      const dx = (-sin * forward + cos * strafe) * speed;
      const dz = (-cos * forward - sin * strafe) * speed;
      const canEnter = n.state === 'inside';
      // Slide along walls by trying each axis on its own.
      if (walkable(playerPos.x + dx, playerPos.z + dz, canEnter)) {
        playerPos.x += dx;
        playerPos.z += dz;
      } else if (walkable(playerPos.x + dx, playerPos.z, canEnter)) {
        playerPos.x += dx;
      } else if (walkable(playerPos.x, playerPos.z + dz, canEnter)) {
        playerPos.z += dz;
      }
    }

    camera.position.x = playerPos.x;
    camera.position.z = playerPos.z;
    camera.position.y += (eye - camera.position.y) * Math.min(1, dt * 8);
    camera.rotation.set(l.pitch, l.yaw, 0, 'YXZ');

    const zone = zoneAt(playerPos.x, playerPos.z);
    if (zone !== p.zone) {
      // Walking back out through the portal gives up your place inside.
      if (p.zone === 'inside' && n.state === 'inside') leaveCathedral();
      player.set({ zone });
    }
    // Lost the connection while inside: the server no longer counts us, so step outside.
    if (zone === 'inside' && n.connected && n.state === 'outside') {
      teleport.to = { x: 0, z: -6 };
    }

    let near: string | null = null;
    if (zone === 'inside') {
      for (const s of STANDS) {
        if (Math.hypot(s.x - playerPos.x, s.z - playerPos.z) < STAND_REACH) near = s.id;
      }
    }
    if (near !== p.nearStandId) player.set({ nearStandId: near });
  });

  return null;
}
