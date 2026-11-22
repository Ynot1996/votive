import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { EYE_HEIGHT } from '../../shared/layout.ts';
import { footstep, setInside } from '../audio.ts';
import type { ChurchWorld } from '../churches/types.ts';
import { leaveCathedral, net, sendMove } from '../net.ts';
import { isTouch, player, playerPos, stick, teleport, type Zone } from '../player.ts';
import { PORTAL_OUTER_Z, walkable } from './collision.ts';

const WALK = 3;
const RUN = 6.5;
const TURN = 1.8;
const SEATED_EYE = 1.2;
const STAND_REACH = 3.5;
const SPOT_REACH = 3;
/** How often to tell the server where we are while moving, and at most how long to stay quiet when still. */
const SEND_EVERY = 0.15;
const HEARTBEAT = 2;
const STRIDE = 0.75;
/** Radians per pixel dragged; fingers cover less ground than a mouse. */
const LOOK_SPEED = isTouch ? 0.006 : 0.0045;

function isTyping() {
  const el = document.activeElement;
  return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement;
}

function zoneAt(w: ChurchWorld, x: number, z: number): Zone {
  if (z >= PORTAL_OUTER_Z) return 'inside';
  return z > -14 && Math.abs(x) < w.info.door.halfWidth + 7 ? 'portal' : 'square';
}

/** First-person walker: WASD or the on-screen joystick to move, arrows to turn, drag to look. */
export function Player({ world }: { world: ChurchWorld }) {
  const { camera, gl } = useThree();
  const keys = useRef(new Set<string>());
  const look = useRef({ yaw: Math.PI, pitch: 0.08 });
  const walked = useRef(0);
  const sent = useRef({ x: NaN, z: NaN, yaw: NaN, seated: false, wait: 0, since: 0 });

  useEffect(() => {
    playerPos.x = world.spawn.x;
    playerPos.z = world.spawn.z;
    camera.position.set(world.spawn.x, EYE_HEIGHT, world.spawn.z);
    look.current = { yaw: Math.PI, pitch: 0.08 };
    player.set({ zone: 'square', seat: null, nearStandId: null, nearSpotId: null });
  }, [camera, world]);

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
    // Follow one pointer only, so a second finger on the joystick doesn't also turn the view.
    let dragging: number | null = null;
    let lastX = 0;
    let lastY = 0;
    const down = (e: PointerEvent) => {
      if (dragging !== null) return;
      dragging = e.pointerId;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== dragging) return;
      look.current.yaw -= (e.clientX - lastX) * LOOK_SPEED;
      look.current.pitch = Math.max(-1.2, Math.min(1.3, look.current.pitch - (e.clientY - lastY) * LOOK_SPEED));
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId === dragging) dragging = null;
    };
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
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
    const forward = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) + stick.forward;
    const strafe = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0) + stick.strafe;

    let eye = EYE_HEIGHT;
    if (p.seat) {
      if (forward || strafe) {
        // Stand up into the aisle in front of the pew.
        playerPos.z = p.seat.z + 0.55;
        player.set({ seat: null });
      } else {
        playerPos.x = p.seat.x;
        playerPos.z = p.seat.z + 0.05;
        eye = SEATED_EYE;
      }
    } else if (forward || strafe) {
      const speed = (k.has('ShiftLeft') || k.has('ShiftRight') || stick.run ? RUN : WALK) * dt;
      const sin = Math.sin(l.yaw);
      const cos = Math.cos(l.yaw);
      const dx = (-sin * forward + cos * strafe) * speed;
      const dz = (-cos * forward - sin * strafe) * speed;
      const canEnter = n.state === 'inside';
      const x0 = playerPos.x;
      const z0 = playerPos.z;
      // Slide along walls by trying each axis on its own.
      if (walkable(world, x0 + dx, z0 + dz, canEnter)) {
        playerPos.x += dx;
        playerPos.z += dz;
      } else if (walkable(world, x0 + dx, z0, canEnter)) {
        playerPos.x += dx;
      } else if (walkable(world, x0, z0 + dz, canEnter)) {
        playerPos.z += dz;
      }
      walked.current += Math.hypot(playerPos.x - x0, playerPos.z - z0);
      if (walked.current > STRIDE) {
        walked.current = 0;
        footstep();
      }
    }

    camera.position.x = playerPos.x;
    camera.position.z = playerPos.z;
    camera.position.y += (eye - camera.position.y) * Math.min(1, dt * 8);
    camera.rotation.set(l.pitch, l.yaw, 0, 'YXZ');

    const zone = zoneAt(world, playerPos.x, playerPos.z);
    if (zone !== p.zone) {
      // Walking back out through the door gives up your place inside.
      if (p.zone === 'inside' && n.state === 'inside') leaveCathedral();
      player.set({ zone });
      setInside(zone === 'inside');
    }
    // Lost the connection while inside: the server no longer counts us, so step outside.
    if (zone === 'inside' && n.connected && n.state === 'outside') {
      teleport.to = { x: 0, z: -6 };
    }

    let near: string | null = null;
    if (zone === 'inside') {
      for (const s of world.info.stands) {
        if (Math.hypot(s.x - playerPos.x, s.z - playerPos.z) < STAND_REACH) near = s.id;
      }
    }
    if (near !== p.nearStandId) player.set({ nearStandId: near });

    let spot: string | null = null;
    if (zone !== 'inside') {
      for (const s of world.spots ?? []) {
        if (Math.hypot(s.x - playerPos.x, s.z - playerPos.z) < SPOT_REACH) spot = s.id;
      }
    }
    if (spot !== p.nearSpotId) player.set({ nearSpotId: spot });

    // Share our position: a few times a second while moving, and now and then when still.
    const sv = sent.current;
    const seated = player.get().seat !== null;
    sv.wait -= dt;
    sv.since += dt;
    const moved = playerPos.x !== sv.x || playerPos.z !== sv.z || Math.abs(l.yaw - sv.yaw) > 0.02 || seated !== sv.seated;
    if (n.connected && sv.wait <= 0 && (moved || sv.since > HEARTBEAT)) {
      sendMove(playerPos.x, playerPos.z, l.yaw, seated);
      Object.assign(sv, { x: playerPos.x, z: playerPos.z, yaw: l.yaw, seated, wait: SEND_EVERY, since: 0 });
    }
  });

  return null;
}
