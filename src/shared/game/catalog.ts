type Plant = {
  name: string;
  type: "flower" | "filler" | "greenery";
  level: number;
  seedPrice: number;
  sellPrice: number;
  growMinutes: number;
  harvestXp: number;
};

/** Plants in unlock order. Some daisy seeds are free every day, so a player with no coins can always start again. */
export const PLANTS = {
  daisy: { name: "Daisy", type: "flower", level: 1, seedPrice: 0, sellPrice: 5, growMinutes: 2, harvestXp: 2 },
  "babys-breath": { name: "Baby's breath", type: "filler", level: 1, seedPrice: 3, sellPrice: 10, growMinutes: 2.5, harvestXp: 2 },
  fern: { name: "Fern", type: "greenery", level: 1, seedPrice: 4, sellPrice: 11, growMinutes: 3, harvestXp: 2 },
  tulip: { name: "Tulip", type: "flower", level: 2, seedPrice: 10, sellPrice: 21, growMinutes: 5, harvestXp: 3 },
  waxflower: { name: "Waxflower", type: "filler", level: 3, seedPrice: 15, sellPrice: 31, growMinutes: 8, harvestXp: 4 },
  sunflower: { name: "Sunflower", type: "flower", level: 4, seedPrice: 25, sellPrice: 50, growMinutes: 15, harvestXp: 5 },
  carnation: { name: "Carnation", type: "flower", level: 5, seedPrice: 35, sellPrice: 70, growMinutes: 25, harvestXp: 6 },
  lavender: { name: "Lavender", type: "filler", level: 6, seedPrice: 45, sellPrice: 90, growMinutes: 40, harvestXp: 9 },
  rose: { name: "Rose", type: "flower", level: 7, seedPrice: 70, sellPrice: 130, growMinutes: 60, harvestXp: 12 },
  eucalyptus: { name: "Eucalyptus", type: "greenery", level: 7, seedPrice: 60, sellPrice: 110, growMinutes: 60, harvestXp: 12 },
  lily: { name: "Lily", type: "flower", level: 8, seedPrice: 110, sellPrice: 200, growMinutes: 120, harvestXp: 16 },
  hydrangea: { name: "Hydrangea", type: "flower", level: 9, seedPrice: 170, sellPrice: 300, growMinutes: 240, harvestXp: 20 },
  peony: { name: "Peony", type: "flower", level: 10, seedPrice: 250, sellPrice: 440, growMinutes: 480, harvestXp: 25 },
} as const satisfies Record<string, Plant>;

export type PlantId = keyof typeof PLANTS;

/** Total XP needed to reach each level. The first entry is level 1. */
export const LEVEL_XP = [0, 30, 300, 900, 2000, 3600, 5900, 9000, 13000, 18000] as const;
export const MAX_LEVEL = LEVEL_XP.length;

export function levelForXp(xp: number): number {
  return LEVEL_XP.filter((needed) => xp >= needed).length;
}

/** XP is paid per stem, so many tiny bouquets earn no more than a few full ones. */
export const BOUQUET_XP_PER_STEM = 1;
export const FIRST_DAILY_STALL_SALE_XP = 50;

export const STARTING_COINS = 20;
export const FREE_SEEDS_A_DAY = 10;
export const STARTING_PLOTS = 6;
/** Price of each extra plot in buying order, from the 7th plot to the 24th. */
export const PLOT_PRICES = [
  50, 75, 100, 150, 200, 300, 400, 550, 750, 1000, 1400, 1900, 2600, 3500, 4700, 6300, 8500, 11500,
] as const;

/** Watering works once per planting and removes this share of the remaining time. */
export const WATERING_CUT = 0.25;

export const MIN_BLOOMS = 3;
export const MAX_BLOOMS = 10;
export const MAX_GREENERY = 4;
/** The flower buyer pays list price for stems, and this many times the stem value for a bouquet. */
export const NPC_BOUQUET_MULTIPLIER = 1.5;
