import { SLOTS, slotSprite, type Sprite } from "@/shared/scene/manifest";
import type { Bouquet } from "@/shared/scene/scene";

type Slots = Bouquet["slots"];

// Slot indexes in the order they fill. Big flowers start front and center, so small bouquets look full.
// Fillers start at the edges.
const FILL_ORDER: Record<string, number[]> = {
  flower: [13, 9, 10, 4, 11, 12, 5, 6, 7, 8],
  filler: [7, 8, 5, 6, 4, 11, 12, 9, 10, 13],
  greenery: [2, 3, 0, 1],
};

export function freeSlot(slots: Slots, sprite: Sprite): number {
  return FILL_ORDER[sprite.type].find((i) => slots[i] === null) ?? -1;
}

export function addSprite(slots: Slots, sprite: Sprite): Slots {
  const index = freeSlot(slots, sprite);
  return index < 0 ? slots : slots.with(index, sprite.id);
}

export function countSprite(slots: Slots, sprite: Sprite): number {
  return slots.filter((id, i) => id !== null && slotSprite(SLOTS[i], id) === sprite).length;
}

/** Stems the player still has outside this bouquet. */
export function stemsLeft(stock: Record<string, number>, slots: Slots, sprite: Sprite): number {
  return Math.max(0, (stock[sprite.id] ?? 0) - countSprite(slots, sprite));
}

export function removeSprite(slots: Slots, sprite: Sprite): Slots {
  const index = FILL_ORDER[sprite.type].findLast((i) => slots[i] === sprite.id);
  return index === undefined ? slots : slots.with(index, null);
}
