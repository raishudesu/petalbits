import type { Bouquet } from "../scene/scene";
import { type PlantId, PLANTS } from "./catalog";

export const STALL_SLOTS = 4;

export const stemValue = (slots: Bouquet["slots"]): number =>
  slots.reduce((sum, id) => sum + (id ? PLANTS[id as PlantId].sellPrice : 0), 0);

/** A stall price is 1 to 3 times the stem value. */
export function priceRange(slots: Bouquet["slots"]) {
  const worth = stemValue(slots);
  return { min: worth, max: worth * 3 };
}

/** What the seller gets after the 5% fee. */
export const afterFee = (price: number) => Math.floor((price * 95) / 100);

/** How long a customer takes to buy a bouquet: 5 minutes at the lowest price, 45 minutes at the highest. In milliseconds. */
export const customerWait = (slots: Bouquet["slots"], price: number) => Math.round(5 * 60_000 * (price / stemValue(slots)) ** 2);
