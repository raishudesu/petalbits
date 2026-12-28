import { expect, test } from "vitest";
import { LEVEL_XP } from "@/shared/game/catalog";
import type { Farm } from "@/shared/game/farm-store";
import { nextTip } from "./next-tip";

const empty = (number: number): Farm["plots"][number] => ({ number, watered: false, plant: null, plantedAt: null, readyAt: null });
const daisy = (number: number, watered: boolean): Farm["plots"][number] => ({ number, watered, plant: "daisy", plantedAt: 0, readyAt: 120_000 });
const farm = (change: Partial<Farm>): Farm => ({
  now: 0, coins: 20, xp: 0, plots: [empty(1), empty(2)], inventory: {}, avatar: null, name: null, stallCoins: 0, freeSeedsLeft: 10,
  bouquets: [], mail: [], links: [], wardrobe: [], ...change,
});
const bouquet = { id: "a", wrap: "kraft", slots: [], mine: true, price: null };

test("tips lead a new player from seeds to the first sale", () => {
  const seeds = { daisy: { seeds: 4, stems: 0 } };
  const tip = (change: Partial<Farm>, now = 0) => nextTip(farm(change), now);
  expect(tip({})).toMatch(/Daisies are free/);
  expect(tip({ freeSeedsLeft: 0 })).toMatch(/come back tomorrow/);
  expect(tip({ inventory: seeds })).toMatch(/^Walk to the brown field/);
  expect(tip({ inventory: seeds, plots: [daisy(1, false), empty(2)] })).toMatch(/water it/);
  expect(tip({ inventory: seeds, plots: [daisy(1, true), empty(2)] })).toMatch(/another seed/);
  expect(tip({ plots: [daisy(1, true)] }, 60_000)).toMatch(/ready in 1 min/);
  expect(tip({ inventory: seeds, plots: [daisy(1, true)] }, 120_000)).toMatch(/harvest/);
  expect(tip({ inventory: { fern: { seeds: 0, stems: 9 } } })).toMatch(/Get seeds/); // Greenery is not a bloom.
  expect(tip({ inventory: { daisy: { seeds: 0, stems: 3 } } })).toMatch(/Open Bouquet/);
  expect(tip({ bouquets: [bouquet] })).toMatch(/Sell your bouquet/);
  expect(tip({ bouquets: [{ ...bouquet, mine: false }] })).toMatch(/Get seeds/); // A gift cannot be sold.
  expect(tip({ xp: LEVEL_XP[1] })).toBeNull();
});
