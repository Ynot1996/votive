import { useRef, useState, type PointerEvent } from 'react';
import { stick } from '../player.ts';

const RADIUS = 48;
/** Pushing the knob past this fraction of the radius breaks into a run. */
const RUN_AT = 0.9;

/** A thumb joystick for walking; looking around is a drag anywhere else on the screen. */
export function TouchControls() {
  const pointer = useRef<number | null>(null);
  const origin = useRef({ x: 0, y: 0 });
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  const move = (e: PointerEvent) => {
    if (e.pointerId !== pointer.current) return;
    let dx = e.clientX - origin.current.x;
    let dy = e.clientY - origin.current.y;
    const len = Math.hypot(dx, dy);
    if (len > RADIUS) {
      dx *= RADIUS / len;
      dy *= RADIUS / len;
    }
    stick.strafe = dx / RADIUS;
    stick.forward = -dy / RADIUS;
    stick.run = len / RADIUS > RUN_AT;
    setKnob({ x: dx, y: dy });
  };

  const end = (e: PointerEvent) => {
    if (e.pointerId !== pointer.current) return;
    pointer.current = null;
    stick.forward = 0;
    stick.strafe = 0;
    stick.run = false;
    setKnob({ x: 0, y: 0 });
  };

  return (
    <div
      className="joystick"
      onPointerDown={(e) => {
        if (pointer.current !== null) return;
        pointer.current = e.pointerId;
        const r = e.currentTarget.getBoundingClientRect();
        origin.current = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
        // Keep receiving this finger's moves after it slides off the joystick.
        if (e.currentTarget.hasPointerCapture?.(e.pointerId) === false) {
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // The pointer may already be gone.
          }
        }
        move(e);
      }}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <div className="joystick-knob" style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} />
    </div>
  );
}
