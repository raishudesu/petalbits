import type { Bouquet } from "../scene/scene";
import { NPC_BOUQUET_MULTIPLIER } from "./catalog";
import { stemValue } from "./stall";

/** What the flower buyer pays for a bouquet. */
export const buyerPrice = (slots: Bouquet["slots"]) => Math.floor(stemValue(slots) * NPC_BOUQUET_MULTIPLIER);
