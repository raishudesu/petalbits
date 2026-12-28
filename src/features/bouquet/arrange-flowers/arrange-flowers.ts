import { isGreenerySlot, type Bouquet } from "@/shared/scene/scene";

type Slots = Bouquet["slots"];

export function swapSlots(slots: Slots, a: number, b: number): Slots {
  return slots.with(a, slots[b]).with(b, slots[a]);
}

/** Moves the flowers around the places already in use. Greenery stays put. */
export function shuffleBlooms(slots: Slots, random = Math.random): Slots {
  const used = slots.flatMap((id, i) => (id !== null && !isGreenerySlot(i) ? [i] : []));
  let result = slots;
  for (let i = used.length - 1; i > 0; i--) {
    result = swapSlots(result, used[i], used[Math.floor(random() * (i + 1))]);
  }
  return result;
}
