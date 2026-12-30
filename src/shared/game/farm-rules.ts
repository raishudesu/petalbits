import { z } from "zod";
import { type Avatar, avatarSchema, type Bouquet, bouquetSchema, hasEnoughBlooms, parseAvatar } from "../scene/scene";
import { findSprite, SLOTS, slotSprite } from "../scene/manifest";
import { buyerPrice } from "./bouquet-value";
import {
  BOUQUET_XP_PER_STEM, FIRST_DAILY_STALL_SALE_XP, FREE_SEEDS_A_DAY, levelForXp, type PlantId, PLANTS, PLOT_PRICES,
  STARTING_COINS, STARTING_PLOTS, WATERING_CUT,
} from "./catalog";
import type { Plot } from "./plot";
import { afterFee, customerWait, priceRange, STALL_SLOTS } from "./stall";
import { itemsOf, toBuy } from "./wardrobe";

export type OwnedBouquet = Pick<Bouquet, "wrap" | "slots"> & {
  id: string;
  /** Players can sell only the bouquets they made. */
  mine: boolean;
  /** Null when it is not on the stall. */
  price: number | null;
  /** When a customer buys it from the stall, in milliseconds since 1970. Null when it is not on the stall. */
  soldAt: number | null;
};

export type Save = {
  version: 1;
  coins: number;
  xp: number;
  plots: Plot[];
  inventory: Partial<Record<PlantId, { seeds: number; stems: number }>>;
  /** Null until the player picks a look. Use the avatar in the store's state. */
  avatar: Avatar | null;
  /** Earnings that wait at the stall. */
  stallCoins: number;
  /** Days are "YYYY-MM-DD" and change at 00:00 UTC. */
  freeSeeds: { day: string; taken: number };
  lastSaleOn: string | null;
  /** The newest one comes first. */
  bouquets: OwnedBouquet[];
  /** Bought clothes and wraps, such as "hat:cap". */
  wardrobe: string[];
};

export type Farm = Omit<Save, "version" | "freeSeeds" | "lastSaleOn"> & {
  /** Seeds without a price the player can still take today. */
  freeSeedsLeft: number;
};

const count = z.int().min(0);
const plantId = z.enum(Object.keys(PLANTS) as PlantId[]);
const plotNumber = z.int().min(1);
export const saveSchema = z.object({
  version: z.literal(1),
  coins: count,
  xp: count,
  plots: z.array(z.union([
    z.object({ number: plotNumber, watered: z.boolean(), plant: z.null(), plantedAt: z.null(), readyAt: z.null() }),
    z.object({ number: plotNumber, watered: z.boolean(), plant: plantId, plantedAt: count, readyAt: count }),
  ])).min(STARTING_PLOTS).max(STARTING_PLOTS + PLOT_PRICES.length).refine((plots) => plots.every(({ number }, i) => number === i + 1)),
  inventory: z.partialRecord(plantId, z.object({ seeds: count, stems: count })),
  avatar: avatarSchema.nullable(),
  stallCoins: count,
  freeSeeds: z.object({ day: z.string(), taken: count }),
  lastSaleOn: z.string().nullable(),
  bouquets: z.array(z.object({
    id: z.string(),
    mine: z.boolean(),
    wrap: bouquetSchema.shape.wrap,
    slots: bouquetSchema.shape.slots,
    price: count.nullable(),
    soldAt: count.nullable(),
  }).refine(({ price, soldAt }) => (price === null) === (soldAt === null))),
  wardrobe: z.array(z.string()),
}) satisfies z.ZodType<Save>;

/** An action the rules do not allow. The message is for the player. */
export class Refusal extends Error {}

const MAX_BOUQUETS = 24;
const dayOf = (time: number) => new Date(time).toISOString().slice(0, 10);
const emptyPlot = (number: number): Plot => ({ number, plant: null, plantedAt: null, readyAt: null, watered: false });

export const newSave = (): Save => ({
  version: 1, coins: STARTING_COINS, xp: 0, plots: Array.from({ length: STARTING_PLOTS }, (_, i) => emptyPlot(i + 1)), inventory: {},
  avatar: null, stallCoins: 0, freeSeeds: { day: "", taken: 0 }, lastSaleOn: null, bouquets: [], wardrobe: [],
});

const freeSeedsLeft = ({ freeSeeds }: Save, now: number) =>
  FREE_SEEDS_A_DAY - (freeSeeds.day === dayOf(now) ? freeSeeds.taken : 0);

export function farmOf(save: Save, now: number): Farm {
  const { coins, xp, plots, inventory, avatar, stallCoins, bouquets, wardrobe } = save;
  return { coins, xp, plots, inventory, avatar, stallCoins, bouquets, wardrobe, freeSeedsLeft: freeSeedsLeft(save, now) };
}

/** Sells the bouquets on the stall whose customer has come. Every action does this first. Returns the same save when there are none. */
export function settle(save: Save, now: number): Save {
  const isSold = ({ soldAt }: OwnedBouquet) => soldAt !== null && soldAt <= now;
  const sold = save.bouquets.filter(isSold).sort((a, b) => a.soldAt! - b.soldAt!);
  if (sold.length === 0) return save;
  let { stallCoins, xp, lastSaleOn } = save;
  for (const { price, soldAt } of sold) {
    const day = dayOf(soldAt!);
    stallCoins += afterFee(price!);
    if (day !== lastSaleOn) xp += FIRST_DAILY_STALL_SALE_XP;
    lastSaleOn = day;
  }
  return { ...save, stallCoins, xp, lastSaleOn, bouquets: save.bouquets.filter((bouquet) => !isSold(bouquet)) };
}

function addCoins(save: Save, amount: number): Save {
  if (save.coins + amount < 0) throw new Refusal("You need more coins");
  return { ...save, coins: save.coins + amount };
}

const stockOf = (save: Save, plant: PlantId) => save.inventory[plant] ?? { seeds: 0, stems: 0 };

function addStock(save: Save, plant: PlantId, kind: "seeds" | "stems", amount: number): Save {
  const stock = stockOf(save, plant);
  return { ...save, inventory: { ...save.inventory, [plant]: { ...stock, [kind]: stock[kind] + amount } } };
}

const setPlot = (save: Save, plot: Plot): Save =>
  ({ ...save, plots: save.plots.map((old) => (old.number === plot.number ? plot : old)) });

function checkQuantity(quantity: number) {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 999) throw new Refusal("Choose between 1 and 999");
}

function checkRoom(save: Save) {
  if (save.bouquets.length >= MAX_BOUQUETS) {
    throw new Refusal(`You can keep ${MAX_BOUQUETS} bouquets. Sell one or throw one away first`);
  }
}

export function buySeeds(save: Save, plant: PlantId, quantity: number, now: number): Save {
  save = settle(save, now);
  checkQuantity(quantity);
  const { level, seedPrice } = PLANTS[plant];
  if (levelForXp(save.xp) < level) throw new Refusal(`This seed unlocks at level ${level}`);
  if (seedPrice === 0) {
    const left = freeSeedsLeft(save, now);
    if (quantity > left) throw new Refusal(`You have ${left} free seeds left today`);
    save = { ...save, freeSeeds: { day: dayOf(now), taken: FREE_SEEDS_A_DAY - left + quantity } };
  }
  return addStock(addCoins(save, -seedPrice * quantity), plant, "seeds", quantity);
}

export function sellStems(save: Save, plant: PlantId, quantity: number, now: number): Save {
  save = settle(save, now);
  checkQuantity(quantity);
  if (stockOf(save, plant).stems < quantity) throw new Refusal("You do not have that many stems");
  return addCoins(addStock(save, plant, "stems", -quantity), PLANTS[plant].sellPrice * quantity);
}

export function buyPlot(save: Save, now: number): Save {
  save = settle(save, now);
  const price = PLOT_PRICES[save.plots.length - STARTING_PLOTS];
  if (price === undefined) throw new Refusal("You own every plot");
  return { ...addCoins(save, -price), plots: [...save.plots, emptyPlot(save.plots.length + 1)] };
}

export function plantSeed(save: Save, number: number, plant: PlantId, now: number): Save {
  save = settle(save, now);
  if (stockOf(save, plant).seeds < 1) throw new Refusal("You have no seeds of this plant");
  if (save.plots.find((plot) => plot.number === number)?.plant !== null) throw new Refusal("This plot is not free");
  const readyAt = now + PLANTS[plant].growMinutes * 60_000;
  return setPlot(addStock(save, plant, "seeds", -1), { number, plant, plantedAt: now, readyAt, watered: false });
}

export function waterPlot(save: Save, number: number, now: number): Save {
  save = settle(save, now);
  const plot = save.plots.find((p) => p.number === number);
  if (!plot?.plant || plot.watered || plot.readyAt <= now) throw new Refusal("This plot needs no water");
  return setPlot(save, { ...plot, watered: true, readyAt: Math.ceil(now + (plot.readyAt - now) * (1 - WATERING_CUT)) });
}

export function harvestPlot(save: Save, number: number, now: number): Save {
  save = settle(save, now);
  const plot = save.plots.find((p) => p.number === number);
  if (!plot?.plant || plot.readyAt > now) throw new Refusal("This plot is not ready");
  const harvested = addStock(setPlot(save, emptyPlot(number)), plot.plant, "stems", 1);
  return { ...harvested, xp: save.xp + PLANTS[plot.plant].harvestXp };
}

/** Digs up a growing plant. The seed is lost. A ready plant is refused, because it may have ripened while the player decided. */
export function removePlant(save: Save, number: number, now: number): Save {
  save = settle(save, now);
  const plot = save.plots.find((p) => p.number === number);
  if (!plot?.plant) throw new Refusal("Nothing grows here");
  if (plot.readyAt <= now) throw new Refusal("This plant is ready. Harvest it instead");
  return setPlot(save, emptyPlot(number));
}

/** The expected price is the one on the button. It differs when another tab bought one of the items. */
export function buyItems(save: Save, wanted: string[], expectedPrice: number, now: number): Save {
  save = settle(save, now);
  const { missing, cost } = toBuy([...new Set(wanted)], save.wardrobe);
  if (missing.length === 0) throw new Refusal("You already own this");
  if (cost !== expectedPrice) throw new Refusal("The price has changed. Open the menu again");
  return { ...addCoins(save, -cost), wardrobe: [...save.wardrobe, ...missing] };
}

export function saveAvatar(save: Save, look: Avatar, now: number): Save {
  save = settle(save, now);
  const avatar = parseAvatar(look);
  if (!avatar) throw new Refusal("This look cannot be saved");
  if (toBuy(itemsOf(avatar), save.wardrobe).cost) throw new Refusal("Buy everything you want to wear first");
  return { ...save, avatar };
}

export function makeBouquet(save: Save, bouquet: Bouquet, id: string, now: number): Save {
  save = settle(save, now);
  const { wrap, slots } = bouquet;
  if (!findSprite("wrap", wrap)) throw new Refusal("That wrapping does not exist");
  if (toBuy([`wrap:${wrap}`], save.wardrobe).cost) throw new Refusal("Buy this wrapping first");
  if (slots.length !== SLOTS.length) throw new Refusal("This bouquet has the wrong size");
  if (!slots.every((plant, i) => plant === null || (plant in PLANTS && slotSprite(SLOTS[i], plant)))) {
    throw new Refusal("A flower is in the wrong place");
  }
  if (!hasEnoughBlooms(bouquet)) throw new Refusal("A bouquet needs at least 3 flowers or fillers");
  checkRoom(save);
  const stems = slots.filter((plant) => plant !== null) as PlantId[];
  for (const plant of stems) {
    if (stockOf(save, plant).stems < 1) throw new Refusal("You do not have enough stems for this bouquet");
    save = addStock(save, plant, "stems", -1);
  }
  return {
    ...save,
    xp: save.xp + stems.length * BOUQUET_XP_PER_STEM,
    bouquets: [{ id, wrap, slots, mine: true, price: null, soldAt: null }, ...save.bouquets],
  };
}

function sellable(save: Save, id: string): OwnedBouquet {
  const bouquet = save.bouquets.find((b) => b.id === id && b.mine && b.price === null);
  if (!bouquet) throw new Refusal("You can only sell bouquets you made and still have");
  return bouquet;
}

const withoutBouquet = (save: Save, id: string): Save => ({ ...save, bouquets: save.bouquets.filter((bouquet) => bouquet.id !== id) });

/** Bouquets on the stall must be taken down before the flower buyer gets them. */
export function sellBouquet(save: Save, id: string, now: number): Save {
  save = settle(save, now);
  return addCoins(withoutBouquet(save, id), buyerPrice(sellable(save, id).slots));
}

export function discardBouquet(save: Save, id: string, now: number): Save {
  save = settle(save, now);
  if (!save.bouquets.some((bouquet) => bouquet.id === id)) throw new Refusal("You no longer have this bouquet");
  return withoutBouquet(save, id);
}

const setPrice = (save: Save, id: string, price: number | null, soldAt: number | null): Save =>
  ({ ...save, bouquets: save.bouquets.map((bouquet) => (bouquet.id === id ? { ...bouquet, price, soldAt } : bouquet)) });

export function listBouquet(save: Save, id: string, price: number, now: number): Save {
  save = settle(save, now);
  const { slots } = sellable(save, id);
  if (save.bouquets.filter((bouquet) => bouquet.price !== null).length >= STALL_SLOTS) {
    throw new Refusal(`Your stall holds ${STALL_SLOTS} bouquets`);
  }
  const { min, max } = priceRange(slots);
  if (!Number.isInteger(price) || price < min || price > max) throw new Refusal(`The price must be between ${min} and ${max}`);
  return setPrice(save, id, price, now + customerWait(slots, price));
}

export function unlistBouquet(save: Save, id: string, now: number): Save {
  save = settle(save, now);
  if (!save.bouquets.some((bouquet) => bouquet.id === id && bouquet.price !== null)) {
    throw new Refusal("This bouquet is no longer on your stall");
  }
  return setPrice(save, id, null, null);
}

export function collectStallCoins(save: Save, now: number): Save {
  save = settle(save, now);
  return { ...addCoins(save, save.stallCoins), stallCoins: 0 };
}

/** Buys from a stall in town. The bouquet is undefined when the stall no longer has it. */
export function buyBouquet(
  save: Save, bouquet: Pick<OwnedBouquet, "id" | "wrap" | "slots" | "price"> | undefined, expectedPrice: number, now: number,
): Save {
  save = settle(save, now);
  if (!bouquet || bouquet.price !== expectedPrice) throw new Refusal("This bouquet was sold or has a new price");
  checkRoom(save);
  const { id, wrap, slots } = bouquet;
  const paid = addCoins(save, -expectedPrice);
  return { ...paid, bouquets: [{ id, wrap, slots, mine: false, price: null, soldAt: null }, ...paid.bouquets] };
}
