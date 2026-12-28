import { describe, expect, it } from "vitest";
import {
  BOUQUET_XP_PER_STEM,
  FREE_SEEDS_A_DAY,
  LEVEL_XP,
  MAX_BLOOMS,
  MAX_GREENERY,
  MAX_LEVEL,
  MIN_BLOOMS,
  NPC_BOUQUET_MULTIPLIER,
  PLANTS,
  PLOT_PRICES,
  STARTING_COINS,
  STARTING_PLOTS,
  WATERING_CUT,
  levelForXp,
  type PlantId,
} from "./catalog";

const ids = Object.keys(PLANTS) as PlantId[];
const profit = (id: PlantId) => PLANTS[id].sellPrice - PLANTS[id].seedPrice;
const isGreenery = (id: PlantId) => PLANTS[id].type === "greenery";
const wateredSeconds = (id: PlantId) => PLANTS[id].growMinutes * 60 * (1 - WATERING_CUT);

// All simulated times are in seconds.
const DAY = 24 * 3600;
const ACTION = 2;
// Arranging, wrapping and selling one bouquet takes half a minute.
const BOUQUET = 30;
// Each visit loses its first minute to loading the game and walking to the shop.
const ARRIVAL = 60;
// One plot takes about 8 seconds a round: harvest, plant, water, and its share of a bouquet.
const PLOT_ROUND = 8;

type Visit = { hour: number; minutes: number };
const CASUAL: Visit[] = [8, 13, 20].map((hour) => ({ hour, minutes: 10 }));
// The two hours are split into a lunch hour and an evening hour.
const ACTIVE: Visit[] = [12, 20].map((hour) => ({ hour, minutes: 60 }));

/**
 * Plays until 2 days after the maximum level, so that peonies are grown too. The player sows the best earner that fits
 * the time left, keeps about 4 greenery for every 10 blooms, turns all stems into bouquets for the flower buyer, and
 * buys a plot when savings are twice its price. Stall sales are left out, because they depend on other players.
 */
function simulate(visits: Visit[], coins = STARTING_COINS) {
  const schedule = (n: number) =>
    Math.floor(n / visits.length) * DAY + visits[n % visits.length].hour * 3600;
  const start = schedule(0);
  const plots: ({ id: PlantId; ripeAt: number } | null)[] = Array(STARTING_PLOTS).fill(null);
  const harvests: { id: PlantId; level: number }[] = [];
  const levelAt = [0];
  const freeTaken: Record<number, number> = {}; // By day.
  let stems: PlantId[] = [];
  let xp = 0;
  let firstBouquetAt = Infinity;
  let plotsFullAt = Infinity;

  function chooseSeed(now: number, end: number, nextVisit: number): PlantId | null {
    const held = [...stems, ...plots.flatMap((plot) => (plot ? [plot.id] : []))];
    const greenery = held.filter(isGreenery).length;
    const wantGreenery = greenery / MAX_GREENERY < (held.length - greenery) / MAX_BLOOMS;
    const options = ids.filter(
      (id) =>
        PLANTS[id].level <= levelForXp(xp) &&
        PLANTS[id].seedPrice <= coins &&
        (PLANTS[id].seedPrice > 0 || (freeTaken[Math.floor(now / DAY)] ?? 0) < FREE_SEEDS_A_DAY) &&
        now + wateredSeconds(id) <= nextVisit,
    );
    if (!options.length) return null;
    const matching = options.filter((id) => isGreenery(id) === wantGreenery);
    const usable = matching.length ? matching : options;
    const round = plots.length * PLOT_ROUND;
    const quick = usable.filter((id) => now + wateredSeconds(id) <= end - round);
    const score = (id: PlantId) =>
      quick.length ? profit(id) / Math.max(wateredSeconds(id), round) : profit(id);
    return (quick.length ? quick : usable).reduce((best, id) => (score(id) > score(best) ? id : best));
  }

  function sellBouquet() {
    // The most valuable stems go first.
    const sorted = stems.toSorted((a, b) => PLANTS[b].sellPrice - PLANTS[a].sellPrice);
    const blooms = sorted.filter((id) => !isGreenery(id));
    const greenery = sorted.filter(isGreenery);
    const used = [...blooms.splice(0, MAX_BLOOMS), ...greenery.splice(0, MAX_GREENERY)];
    stems = [...blooms, ...greenery];
    const value = used.reduce((sum, id) => sum + PLANTS[id].sellPrice, 0);
    coins += Math.floor(value * NPC_BOUQUET_MULTIPLIER);
    xp += used.length * BOUQUET_XP_PER_STEM;
  }

  // The limit of 100 days stops a broken economy from looping forever.
  const done = (n: number) =>
    levelAt.length === MAX_LEVEL && schedule(n) - start > levelAt[MAX_LEVEL - 1] + 2 * DAY;
  for (let n = 0; !done(n) && n < 100 * visits.length; n++) {
    const end = schedule(n) + visits[n % visits.length].minutes * 60;
    let now = schedule(n) + ARRIVAL;
    while (now < end) {
      const blooms = stems.filter((id) => !isGreenery(id)).length;
      const ripe = plots.findIndex((plot) => plot && plot.ripeAt <= now);
      const empty = plots.indexOf(null);
      const plotPrice = PLOT_PRICES[plots.length - STARTING_PLOTS];
      if (blooms >= MAX_BLOOMS || (blooms >= MIN_BLOOMS && ripe < 0 && empty < 0)) {
        now += BOUQUET;
        sellBouquet();
        firstBouquetAt = Math.min(firstBouquetAt, now - start);
      } else if (ripe >= 0) {
        now += ACTION;
        const { id } = plots[ripe]!;
        harvests.push({ id, level: levelForXp(xp) });
        stems.push(id);
        xp += PLANTS[id].harvestXp;
        plots[ripe] = null;
      } else if (empty >= 0) {
        const id = chooseSeed(now, end, schedule(n + 1));
        if (!id) {
          // Nothing to plant until something ripens or the next visit.
          now = Math.min(end, ...plots.flatMap((plot) => (plot ? [plot.ripeAt] : [])));
          continue;
        }
        if (PLANTS[id].seedPrice === 0) {
          const day = Math.floor(now / DAY);
          freeTaken[day] = (freeTaken[day] ?? 0) + 1;
        }
        // Planting and watering are two actions.
        now += 2 * ACTION;
        coins -= PLANTS[id].seedPrice;
        plots[empty] = { id, ripeAt: now + wateredSeconds(id) };
      } else if (plotPrice && coins >= 2 * plotPrice) {
        now += ACTION;
        coins -= plotPrice;
        plots.push(null);
        if (plots.length === STARTING_PLOTS + PLOT_PRICES.length) plotsFullAt = now - start;
      } else {
        now = Math.min(end, ...plots.map((plot) => plot!.ripeAt));
      }
      while (levelAt.length < levelForXp(xp)) levelAt.push(now - start);
    }
  }
  return { firstBouquetAt, levelAt, plotsFullAt, harvests };
}

const casual = simulate(CASUAL);
const active = simulate(ACTIVE);
const days = (run: typeof casual) => run.levelAt[MAX_LEVEL - 1] / DAY;

describe("pace", () => {
  it("gives a new player a bouquet and level 2 within 10 minutes", () => {
    expect(casual.firstBouquetAt).toBeLessThanOrEqual(600);
    expect(casual.levelAt[1]).toBeLessThanOrEqual(600);
  });

  it("takes a casual player 2 to 3 weeks and an active player about 1 week", () => {
    expect(days(casual)).toBeGreaterThanOrEqual(14);
    expect(days(casual)).toBeLessThanOrEqual(21);
    expect(days(active)).toBeGreaterThanOrEqual(5);
    expect(days(active)).toBeLessThanOrEqual(9);
  });
});

describe("plants", () => {
  const harvests = [...casual.harvests, ...active.harvests];

  it.each(ids)("%s is worth planting at the level that unlocks it", (id) => {
    expect(harvests.some((h) => h.id === id && h.level === PLANTS[id].level)).toBe(true);
  });

  it("keeps early plants in use after level 7", () => {
    for (const run of [casual, active]) {
      const late = run.harvests.filter((h) => h.level >= 7);
      const early = late.filter((h) => PLANTS[h.id].level <= 3);
      expect(early.length / late.length).toBeGreaterThan(0.2);
    }
  });

  it("grow for 2 minutes to 8 hours, rising with level, and always earn coins", () => {
    const minutes = ids.map((id) => PLANTS[id].growMinutes);
    expect(minutes).toEqual(minutes.toSorted((a, b) => a - b));
    expect([minutes[0], minutes.at(-1)]).toEqual([2, 480]);
    for (const id of ids) expect(profit(id)).toBeGreaterThan(0);
  });
});

describe("coins", () => {
  it("lets a player with nothing recover, because a level 1 seed is free", () => {
    expect(ids.some((id) => PLANTS[id].level === 1 && PLANTS[id].seedPrice === 0)).toBe(true);
    expect(simulate(CASUAL, 0).levelAt[1]).toBeLessThanOrEqual(600);
  });

  // Seeds cannot be sold and bouquets cannot be resold, so new accounts are the only source of coins without plants.
  it("makes one round of free daisies earn more than the starting coins of a new account", () => {
    const round = STARTING_PLOTS * PLANTS.daisy.sellPrice * NPC_BOUQUET_MULTIPLIER;
    expect(STARTING_COINS).toBeLessThan(round);
  });

  it("sells 18 extra plots at rising prices, all affordable before the maximum level", () => {
    expect(STARTING_PLOTS + PLOT_PRICES.length).toBe(24);
    expect(PLOT_PRICES).toEqual(PLOT_PRICES.toSorted((a, b) => a - b));
    expect(casual.plotsFullAt / DAY).toBeLessThan(days(casual));
  });
});

it("finds the level for an XP total", () => {
  expect(LEVEL_XP.map(levelForXp)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  expect(levelForXp(LEVEL_XP[1] - 1)).toBe(1);
});
