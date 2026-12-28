import { type PointerEvent, useRef } from "react";
import { controls } from "@/shared/game/farm-store";

const RANGE = 28; // How far the knob moves, in pixels.

/** A stick to walk and a button for what E does. Only on touch screens. */
export function TouchControls() {
  const knob = useRef<HTMLSpanElement>(null);

  function lean(x: number, y: number) {
    const length = Math.hypot(x, y);
    const part = Math.min(1, RANGE / (length || 1));
    // A thumb resting near the middle does not walk.
    [controls.x, controls.y] = length < 8 ? [0, 0] : [x / length, y / length];
    knob.current!.style.transform = `translate(${x * part}px, ${y * part}px)`;
  }
  const follow = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
    lean(event.clientX - left - width / 2, event.clientY - top - height / 2);
  };

  return (
    <div className="hidden w-full items-end justify-between pointer-coarse:flex">
      <div data-testid="stick" aria-hidden="true"
        className="pointer-events-auto grid size-[96px] touch-none place-items-center rounded-full border-2 border-ink bg-cream/70 select-none"
        onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); follow(event); }}
        onPointerMove={follow}
        onLostPointerCapture={() => lean(0, 0)}>
        <span ref={knob} className="size-[44px] rounded-full border-2 border-ink bg-sun" />
      </div>
      <button type="button" className="btn size-[64px] rounded-full" onClick={() => controls.use()}>Use</button>
    </div>
  );
}
