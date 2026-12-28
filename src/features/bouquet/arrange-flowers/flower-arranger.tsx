"use client";

import { useState } from "react";
import { SLOTS, slotSprite, spriteUrl } from "@/shared/scene/manifest";
import { isGreenerySlot, type Bouquet } from "@/shared/scene/scene";
import { shuffleBlooms, swapSlots } from "./arrange-flowers";

// The part of the scene that holds flowers, in scene pixels.
const AREA = { left: 38, top: 84, width: 84, height: 52 };
const SPOT = 17;
const percent = (value: number, total: number) => `${(value / total) * 100}%`;

export function FlowerArranger({ slots, onChange }: { slots: Bouquet["slots"]; onChange: (slots: Bouquet["slots"]) => void }) {
  const [selected, setSelected] = useState<number | null>(null);
  const spots = SLOTS.map((slot, index) => ({ slot, index })).filter(({ index }) => !isGreenerySlot(index));

  function choose(index: number) {
    if (selected === null) return setSelected(index);
    if (selected !== index) onChange(swapSlots(slots, selected, index));
    setSelected(null);
  }

  return (
    <div className="grid gap-4">
      <p className="text-muted">Pick a flower, then pick the place it should go. Flowers lower down sit in front.</p>
      <div className="card relative w-full" style={{ aspectRatio: `${AREA.width} / ${AREA.height}` }}>
        {spots.map(({ slot, index }, i) => {
          const id = slots[index];
          const sprite = id ? slotSprite(slot, id) : undefined;
          return (
            <button
              key={index}
              type="button"
              className="spot"
              aria-pressed={selected === index}
              aria-label={`Place ${i + 1}: ${sprite?.name ?? "empty"}`}
              onClick={() => choose(index)}
              style={{
                left: percent(slot.x - SPOT / 2 - AREA.left, AREA.width),
                top: percent(slot.y - SPOT / 2 - AREA.top, AREA.height),
                width: percent(SPOT, AREA.width),
                height: percent(SPOT, AREA.height),
                backgroundImage: sprite && `url("${spriteUrl(sprite.files.main)}")`,
              }}
            />
          );
        })}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-quiet" onClick={() => { setSelected(null); onChange(shuffleBlooms(slots)); }}>Shuffle</button>
        <button type="button" className="btn btn-quiet" disabled={selected === null || slots[selected] === null}
          onClick={() => { onChange(slots.with(selected!, null)); setSelected(null); }}>Remove flower</button>
      </div>
    </div>
  );
}
