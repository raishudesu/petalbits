import type { Bouquet } from "../scene/scene";
import { NPC_BOUQUET_MULTIPLIER, type PlantId, PLANTS } from "./catalog";

/** What the flower buyer pays for a bouquet. The server uses the same rule. */
export function buyerPrice(slots: Bouquet["slots"]): number {
  const stems = slots.reduce((sum, id) => sum + (id ? PLANTS[id as PlantId].sellPrice : 0), 0);
  return Math.floor(stems * NPC_BOUQUET_MULTIPLIER);
}
