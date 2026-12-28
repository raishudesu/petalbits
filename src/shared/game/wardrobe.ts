import type { Avatar } from "../scene/scene";

/** Things that cost coins once, by sprite type and ID. Everything else is free. The database has the same prices. */
export const ITEM_PRICES: Record<string, number> = {
  "wrap:pink-paper": 120,
  "outfit:sweater": 200,
  "glasses:round": 80,
  "glasses:square": 80,
  "glasses:sunglasses": 300,
  "glasses:hearts": 500,
  "hat:cap": 120,
  "hat:beanie": 120,
  "hat:straw-hat": 250,
  "hat:flower-crown": 800,
  "hat:cat-ears": 1500,
  "hat:crown": 5000,
};

export const itemsOf = ({ outfit, hat, glasses }: Avatar) => [`outfit:${outfit}`, `hat:${hat}`, `glasses:${glasses}`];

/** The items a player still has to buy, and what they cost together. */
export function toBuy(items: string[], owned: string[]) {
  const missing = items.filter((item) => item in ITEM_PRICES && !owned.includes(item));
  return { missing, cost: missing.reduce((sum, item) => sum + ITEM_PRICES[item], 0) };
}

/** Adds the price to the name of everything the player does not own yet. */
export const withPrices = <T extends { id: string; name: string }>(type: string, choices: T[], owned: string[]): T[] =>
  choices.map((choice) => {
    const { cost } = toBuy([`${type}:${choice.id}`], owned);
    return cost ? { ...choice, name: `${choice.name}: ${cost.toLocaleString("en")}` } : choice;
  });
