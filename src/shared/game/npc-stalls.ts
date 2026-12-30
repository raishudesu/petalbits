import { RAMPS, SLOTS, spritesOf } from "../scene/manifest";
import { type Avatar, type Bouquet, isGreenerySlot } from "../scene/scene";
import { MAX_BLOOMS, MIN_BLOOMS, type PlantId, PLANTS } from "./catalog";
import { FIRST_WORDS, SECOND_WORDS } from "./names";
import { priceRange, STALL_SLOTS } from "./stall";

/** A stall in town. The names of open stalls are all different. */
export type Stall = { name: string; avatar: Avatar; bouquets: (Pick<Bouquet, "wrap" | "slots"> & { id: string; price: number })[] };

/** Returns 0 to 1, without 1, like Math.random. */
type Random = () => number;

const TOWN_STALLS = 8;
const plantIds = Object.keys(PLANTS) as PlantId[];
const GREENERY = plantIds.filter((id) => PLANTS[id].type === "greenery");
const BLOOMS = plantIds.filter((id) => PLANTS[id].type !== "greenery");

/** Not crypto.randomUUID, which is missing when a phone opens the game over plain http. */
export const newId = (random: Random = Math.random) => Math.floor(random() * 2 ** 52).toString(36);

const between = (min: number, max: number, random: Random) => min + Math.floor(random() * (max - min + 1));
const pick = <T>(items: readonly T[], random: Random) => items[between(0, items.length - 1, random)];
const shuffled = <T>(items: readonly T[], random: Random) =>
  items.map((item) => ({ item, order: random() })).sort((a, b) => a.order - b.order).map(({ item }) => item);

function randomLook(random: Random): Avatar {
  const maybe = (items: { id: string }[]) => (random() < 0.5 ? pick(items, random).id : null);
  return {
    skin: pick(RAMPS.skin, random).id,
    hair: pick(spritesOf("hair"), random).id,
    hairColor: pick(RAMPS.hair, random).id,
    face: pick(spritesOf("face"), random).id,
    outfit: pick(spritesOf("outfit"), random).id,
    outfitColor: pick(RAMPS.outfit, random).id,
    glasses: maybe(spritesOf("glasses")),
    hat: maybe(spritesOf("hat")),
  };
}

function randomBouquet(random: Random): Stall["bouquets"][number] {
  // Few kinds in one bouquet look better, and make some bouquets cheap enough for a new player.
  const kinds = shuffled(BLOOMS, random).slice(0, between(1, 3, random));
  const leaves = pick(GREENERY, random);
  const places = SLOTS.map((_, i) => i);
  const filled = new Set([
    ...shuffled(places.filter((i) => !isGreenerySlot(i)), random).slice(0, between(MIN_BLOOMS, MAX_BLOOMS, random)),
    ...places.filter((i) => isGreenerySlot(i) && random() < 0.5),
  ]);
  const slots = places.map((i) => (!filled.has(i) ? null : isGreenerySlot(i) ? leaves : pick(kinds, random)));
  const { min, max } = priceRange(slots);
  return { id: newId(random), wrap: pick(spritesOf("wrap"), random).id, slots, price: between(min, max, random) };
}

export function townStalls(random: Random): Stall[] {
  const seconds = shuffled(SECOND_WORDS, random);
  return shuffled(FIRST_WORDS, random).slice(0, TOWN_STALLS).map((first, i) => ({
    name: `${first} ${seconds[i]}`,
    avatar: randomLook(random),
    bouquets: Array.from({ length: between(1, STALL_SLOTS, random) }, () => randomBouquet(random)),
  }));
}
