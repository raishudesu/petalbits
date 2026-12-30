import { expect, test } from "vitest";
import { SLOTS, findSprite, type SpriteType, spritesOf } from "../scene/manifest";
import { type Bouquet, DEFAULT_AVATAR, DEFAULT_BOUQUET, isGreenerySlot } from "../scene/scene";
import { buyerPrice } from "./bouquet-value";
import {
  BOUQUET_XP_PER_STEM, FIRST_DAILY_STALL_SALE_XP, FREE_SEEDS_A_DAY, LEVEL_XP, type PlantId, PLANTS, PLOT_PRICES, STARTING_COINS,
  STARTING_PLOTS, WATERING_CUT,
} from "./catalog";
import * as rules from "./farm-rules";
import type { OwnedBouquet, Save } from "./farm-rules";
import { afterFee, customerWait, priceRange, STALL_SLOTS } from "./stall";
import { ITEM_PRICES } from "./wardrobe";

const NOW = Date.UTC(2027, 0, 15, 12);
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const none = null;
/** Stems worth 52 coins. */
const SMALL = ["fern", none, none, none, "daisy", "daisy", "waxflower", none, none, none, none, none, none, none];
const small: Bouquet = { version: 1, wrap: "kraft", slots: SMALL };
const owned = (id: string, change: Partial<OwnedBouquet> = {}): OwnedBouquet =>
  ({ id, wrap: "kraft", slots: SMALL, mine: true, price: null, soldAt: null, ...change });

/** Freezes the save, so a rule that changes its input throws. */
function freeze<T>(value: T): T {
  if (value && typeof value === "object") Object.values(Object.freeze(value)).forEach(freeze);
  return value;
}
const farm = (change: Partial<Save> = {}): Save => freeze({ ...rules.newSave(), ...change });
const florist = (stems = 20, change: Partial<Save> = {}) =>
  farm({ inventory: Object.fromEntries(Object.keys(PLANTS).map((id) => [id, { seeds: 0, stems }])), ...change });
const refused = (action: () => Save, message: string) => {
  expect(action).toThrow(rules.Refusal);
  expect(action).toThrow(new Error(message));
};

test("every plant, wrap and item has a sprite, and the start is free", () => {
  expect(SLOTS.map((_, i) => isGreenerySlot(i))).toEqual(SLOTS.map((_, i) => i < 4));
  for (const [id, plant] of Object.entries(PLANTS)) expect(spritesOf(plant.type).map((sprite) => sprite.id), id).toContain(id);
  for (const item of Object.keys(ITEM_PRICES)) {
    const [type, id] = item.split(":");
    expect(findSprite(type as SpriteType, id), item).toBeDefined();
  }
  for (const free of [`outfit:${DEFAULT_AVATAR.outfit}`, `wrap:${DEFAULT_BOUQUET.wrap}`]) expect(ITEM_PRICES).not.toHaveProperty(free);
  expect(rules.saveSchema.parse(rules.newSave())).toEqual(rules.newSave());
});

test("a new player can grow, sell and level up", () => {
  let save = farm();
  expect(save).toMatchObject({ coins: STARTING_COINS, xp: 0, inventory: {} });
  save = freeze(rules.buySeeds(save, "fern", 5, NOW));
  expect(save.coins).toBe(0);
  save = freeze(rules.plantSeed(save, 1, "fern", NOW));
  expect(save.inventory.fern).toEqual({ seeds: 4, stems: 0 });
  const growing = PLANTS.fern.growMinutes * MINUTE;
  expect(save.plots[0]).toEqual({ number: 1, plant: "fern", plantedAt: NOW, readyAt: NOW + growing, watered: false });
  refused(() => rules.plantSeed(save, 1, "fern", NOW), "This plot is not free");
  refused(() => rules.plantSeed(save, 7, "fern", NOW), "This plot is not free"); // Not bought yet.
  refused(() => rules.plantSeed(save, 2, "daisy", NOW), "You have no seeds of this plant");

  // Watering cuts the remaining time, once.
  const later = NOW + MINUTE;
  save = freeze(rules.waterPlot(save, 1, later));
  const ready = save.plots[0].readyAt!;
  expect(ready).toBe(later + (growing - MINUTE) * (1 - WATERING_CUT));
  refused(() => rules.waterPlot(save, 1, later), "This plot needs no water");
  refused(() => rules.waterPlot(save, 2, later), "This plot needs no water");

  refused(() => rules.harvestPlot(save, 1, ready - 1), "This plot is not ready");
  save = freeze(rules.harvestPlot(save, 1, ready));
  expect(save).toMatchObject({ xp: PLANTS.fern.harvestXp, inventory: { fern: { seeds: 4, stems: 1 } } });
  expect(save.plots[0]).toMatchObject({ plant: null, readyAt: null, watered: false });
  refused(() => rules.harvestPlot(save, 1, ready), "This plot is not ready");
  save = freeze(rules.sellStems(save, "fern", 1, NOW));
  expect(save.coins).toBe(PLANTS.fern.sellPrice);

  refused(() => rules.buySeeds(save, "tulip", 1, NOW), "This seed unlocks at level 2");
  expect(rules.buySeeds({ ...save, xp: LEVEL_XP[1] }, "tulip", 1, NOW).inventory.tulip?.seeds).toBe(1);
});

test("wrong amounts are refused", () => {
  for (const quantity of [0, -5, 1000, 1.5, NaN]) {
    refused(() => rules.buySeeds(farm(), "daisy", quantity, NOW), "Choose between 1 and 999");
    refused(() => rules.sellStems(farm(), "daisy", quantity, NOW), "Choose between 1 and 999");
  }
  refused(() => rules.buySeeds(farm(), "fern", 6, NOW), "You need more coins");
  refused(() => rules.sellStems(farm(), "daisy", 1, NOW), "You do not have that many stems");
});

test("free seeds have a daily limit", () => {
  const broke = farm({ coins: 0 });
  refused(() => rules.buySeeds(broke, "daisy", FREE_SEEDS_A_DAY + 1, NOW), `You have ${FREE_SEEDS_A_DAY} free seeds left today`);
  const some = freeze(rules.buySeeds(broke, "daisy", 4, NOW));
  const all = freeze(rules.buySeeds(some, "daisy", FREE_SEEDS_A_DAY - 4, NOW));
  expect(rules.farmOf(all, NOW).freeSeedsLeft).toBe(0);
  refused(() => rules.buySeeds(all, "daisy", 1, NOW), "You have 0 free seeds left today");
  rules.buySeeds({ ...all, coins: 20 }, "fern", 1, NOW); // Paid seeds have no limit.
  expect(rules.farmOf(all, NOW + DAY).freeSeedsLeft).toBe(FREE_SEEDS_A_DAY);
  expect(rules.farmOf(rules.buySeeds(all, "daisy", 3, NOW + DAY), NOW + DAY).freeSeedsLeft).toBe(FREE_SEEDS_A_DAY - 3);
});

test("plots are bought in order, up to 24", () => {
  refused(() => rules.buyPlot(farm(), NOW), "You need more coins");
  let save = farm({ coins: 50_000 });
  for (const price of PLOT_PRICES) {
    const { coins } = save;
    save = freeze(rules.buyPlot(save, NOW));
    expect(save.coins).toBe(coins - price);
  }
  expect(save.plots.map((plot) => plot.number)).toEqual(Array.from({ length: STARTING_PLOTS + PLOT_PRICES.length }, (_, i) => i + 1));
  expect(rules.saveSchema.safeParse(save).success).toBe(true);
  refused(() => rules.buyPlot(save, NOW), "You own every plot");
});

test("a growing plant can be removed, a ready one cannot", () => {
  const planted = freeze(rules.plantSeed(farm({ inventory: { daisy: { seeds: 1, stems: 0 } } }), 1, "daisy", NOW));
  const removed = rules.removePlant(planted, 1, NOW);
  expect(removed.plots).toEqual(rules.newSave().plots);
  expect(removed).toMatchObject({ xp: 0, inventory: { daisy: { seeds: 0, stems: 0 } } });
  refused(() => rules.removePlant(removed, 1, NOW), "Nothing grows here");
  refused(() => rules.removePlant(removed, 24, NOW), "Nothing grows here");
  refused(() => rules.removePlant(planted, 1, planted.plots[0].readyAt!), "This plant is ready. Harvest it instead");
});

test("a bouquet uses stems, gives XP and sells for the price shown", () => {
  const made = freeze(rules.makeBouquet(florist(20, { bouquets: [owned("old")] }), small, "a", NOW));
  expect(made.xp).toBe(4 * BOUQUET_XP_PER_STEM);
  expect(made.inventory).toMatchObject({ fern: { stems: 19 }, daisy: { stems: 18 }, waxflower: { stems: 19 }, rose: { stems: 20 } });
  expect(made.bouquets).toEqual([owned("a"), owned("old")]);
  const sold = rules.sellBouquet(made, "a", NOW);
  expect(sold.coins).toBe(STARTING_COINS + buyerPrice(SMALL));
  expect(sold.bouquets).toEqual([owned("old")]);
  refused(() => rules.sellBouquet(sold, "a", NOW), "You can only sell bouquets you made and still have");
});

test("wrong bouquets are refused", () => {
  const refuse = (slots: (string | null)[], message: string, wrap = "kraft") =>
    refused(() => rules.makeBouquet(florist(2), { version: 1, wrap, slots }, "a", NOW), message);
  const at = (changes: Record<number, string | null>) => SMALL.map((plant, i) => (i in changes ? changes[i] : plant));
  refuse(SMALL, "That wrapping does not exist", "gold");
  refuse(SMALL, "Buy this wrapping first", "pink-paper");
  for (const slots of [[], SMALL.slice(1), [...SMALL, "daisy"]]) refuse(slots, "This bouquet has the wrong size");
  for (const [place, plant] of [[0, "daisy"], [7, "fern"], [7, "orchid"]] as const) refuse(at({ [place]: plant }), "A flower is in the wrong place");
  refuse(at({ 1: "fern", 6: null }), "A bouquet needs at least 3 flowers or fillers");
  refuse(at({ 7: "daisy" }), "You do not have enough stems for this bouquet");
});

test("a player keeps at most 24 bouquets and can throw any away", () => {
  const full = florist(20, { coins: 1000, bouquets: Array.from({ length: 24 }, (_, i) => owned(`${i}`, { mine: i > 0 })) });
  const message = "You can keep 24 bouquets. Sell one or throw one away first";
  refused(() => rules.makeBouquet(full, small, "a", NOW), message);
  refused(() => rules.buyBouquet(full, { ...owned("a"), price: 52 }, 52, NOW), message);
  const freed = rules.discardBouquet(full, "0", NOW);
  expect(freed.bouquets).toHaveLength(23);
  refused(() => rules.discardBouquet(freed, "0", NOW), "You no longer have this bouquet");
});

test("bought bouquets are kept, never sold", () => {
  const offer = { ...owned("a"), price: 100 };
  const rich = farm({ coins: 100 });
  const bought = freeze(rules.buyBouquet(rich, offer, 100, NOW));
  expect(bought).toMatchObject({ coins: 0, bouquets: [owned("a", { mine: false })] });
  refused(() => rules.sellBouquet(bought, "a", NOW), "You can only sell bouquets you made and still have");
  refused(() => rules.listBouquet(bought, "a", 100, NOW), "You can only sell bouquets you made and still have");
  refused(() => rules.buyBouquet(rich, offer, 1, NOW), "This bouquet was sold or has a new price");
  refused(() => rules.buyBouquet(rich, undefined, 100, NOW), "This bouquet was sold or has a new price");
  refused(() => rules.buyBouquet(farm({ coins: 99 }), offer, 100, NOW), "You need more coins");
});

test("clothes and wraps work only after buying them", () => {
  const save = florist(20, { coins: 400 });
  const look = { ...DEFAULT_AVATAR, hat: "straw-hat" };
  refused(() => rules.saveAvatar(save, look, NOW), "Buy everything you want to wear first");
  refused(() => rules.saveAvatar(save, { ...look, hat: "halo" }, NOW), "This look cannot be saved");
  refused(() => rules.buyItems(save, ["hat:crown"], 5000, NOW), "You need more coins");
  refused(() => rules.buyItems(save, ["hat:cap"], 1, NOW), "The price has changed. Open the menu again");
  refused(() => rules.buyItems(save, ["hat:halo"], 0, NOW), "You already own this");

  const bought = freeze(rules.buyItems(save, ["hat:straw-hat", "wrap:pink-paper", "wrap:pink-paper"], 370, NOW));
  expect(bought).toMatchObject({ coins: 30, wardrobe: ["hat:straw-hat", "wrap:pink-paper"] });
  refused(() => rules.buyItems(bought, ["hat:straw-hat"], 250, NOW), "You already own this");
  expect(rules.saveAvatar(bought, look, NOW).avatar).toEqual(look);
  rules.makeBouquet(bought, { ...small, wrap: "pink-paper" }, "a", NOW);
  rules.saveAvatar(save, DEFAULT_AVATAR, NOW); // Free things need no purchase.
});

test("stall rules hold", () => {
  const { min, max } = priceRange(SMALL);
  const save = farm({ bouquets: ["a", "b", "c", "d", "e"].map((id) => owned(id)) });
  for (const price of [min - 1, max + 1, 0, -5, NaN, min + 0.5]) {
    refused(() => rules.listBouquet(save, "a", price, NOW), `The price must be between ${min} and ${max}`);
  }
  const wait = (price: number) => rules.listBouquet(save, "a", price, NOW).bouquets[0].soldAt! - NOW;
  expect([wait(min), wait(max)]).toEqual([5 * MINUTE, 45 * MINUTE]);

  let full = save;
  for (const id of ["a", "b", "c", "d"]) full = freeze(rules.listBouquet(full, id, min, NOW));
  refused(() => rules.listBouquet(full, "e", min, NOW), `Your stall holds ${STALL_SLOTS} bouquets`);
  refused(() => rules.sellBouquet(full, "a", NOW), "You can only sell bouquets you made and still have");
  refused(() => rules.listBouquet(full, "a", min, NOW), "You can only sell bouquets you made and still have");
  refused(() => rules.unlistBouquet(full, "e", NOW), "This bouquet is no longer on your stall");
  const down = rules.unlistBouquet(full, "a", NOW);
  expect(down.bouquets[0]).toEqual(owned("a"));
  // The customer was faster.
  refused(() => rules.unlistBouquet(full, "a", NOW + customerWait(SMALL, min)), "This bouquet is no longer on your stall");
});

test("customers buy when their time comes, and the first sale of each day gives XP", () => {
  const listed = (id: string, price: number, soldAt: number) => owned(id, { price, soldAt });
  const midnight = Date.UTC(2027, 0, 16);
  const save = farm({
    lastSaleOn: "2027-01-14",
    bouquets: [listed("tomorrow", 100, midnight), listed("later", 60, NOW + 2), listed("first", 52, NOW + 1), owned("kept")],
  });
  expect(rules.settle(save, NOW)).toBe(save);

  const one = rules.settle(save, NOW + 1);
  expect(one).toMatchObject({ coins: STARTING_COINS, stallCoins: afterFee(52), xp: FIRST_DAILY_STALL_SALE_XP, lastSaleOn: "2027-01-15" });
  expect(one.bouquets.map(({ id }) => id)).toEqual(["tomorrow", "later", "kept"]);
  // The second sale of the day gives none, and looking once or often makes no difference.
  const all = freeze(rules.settle(save, midnight + 5 * DAY));
  expect(all).toEqual(rules.settle(rules.settle(one, NOW + 2), midnight + 5 * DAY));
  expect(all).toMatchObject({
    stallCoins: afterFee(52) + afterFee(60) + afterFee(100), xp: 2 * FIRST_DAILY_STALL_SALE_XP, lastSaleOn: "2027-01-16", bouquets: [owned("kept")],
  });
  const collected = freeze(rules.collectStallCoins(all, midnight + 5 * DAY));
  expect(collected).toMatchObject({ coins: STARTING_COINS + all.stallCoins, stallCoins: 0 });
  expect(rules.collectStallCoins(collected, NOW)).toEqual(collected);
});

test("every action lets waiting customers buy first", () => {
  const save = florist(20, {
    coins: 1000, bouquets: [owned("sold", { price: 52, soldAt: NOW }), owned("mine")],
    plots: rules.newSave().plots.map((plot) => plot.number === 1 ? { ...plot, plant: "daisy", plantedAt: 0, readyAt: NOW + 9 }
      : plot.number === 2 ? { ...plot, plant: "daisy", plantedAt: 0, readyAt: 9 } : plot),
    inventory: Object.fromEntries((Object.keys(PLANTS) as PlantId[]).map((id) => [id, { seeds: 9, stems: 9 }])),
  });
  const actions: ((save: Save, now: number) => Save)[] = [
    (s, now) => rules.buySeeds(s, "daisy", 1, now), (s, now) => rules.sellStems(s, "daisy", 1, now), rules.buyPlot,
    (s, now) => rules.plantSeed(s, 3, "daisy", now), (s, now) => rules.waterPlot(s, 1, now), (s, now) => rules.harvestPlot(s, 2, now),
    (s, now) => rules.removePlant(s, 1, now), (s, now) => rules.buyItems(s, ["hat:cap"], 120, now),
    (s, now) => rules.saveAvatar(s, DEFAULT_AVATAR, now), (s, now) => rules.makeBouquet(s, small, "new", now),
    (s, now) => rules.sellBouquet(s, "mine", now), (s, now) => rules.discardBouquet(s, "mine", now),
    (s, now) => rules.listBouquet(s, "mine", 52, now), (s, now) => rules.buyBouquet(s, { ...owned("npc"), price: 52 }, 52, now),
    rules.collectStallCoins,
  ];
  for (const action of actions) {
    const after = action(save, NOW);
    expect(after.bouquets.some(({ id }) => id === "sold"), action.toString()).toBe(false);
    expect(after.lastSaleOn).toBe("2027-01-15");
    expect(rules.saveSchema.parse(after)).toEqual(after);
  }
});
