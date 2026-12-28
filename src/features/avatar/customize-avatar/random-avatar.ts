import { toBuy } from "@/shared/game/wardrobe";
import { RAMPS, spritesOf, type SpriteType } from "@/shared/scene/manifest";
import type { Avatar } from "@/shared/scene/scene";

const pick = (items: { id: string }[]) => items[Math.floor(Math.random() * items.length)].id;
const maybe = (items: { id: string }[]) => (items.length > 0 && Math.random() < 0.5 ? pick(items) : null);

/** Uses only free things and things the player owns, so the look can always be saved. */
export function randomAvatar(owned: string[]): Avatar {
  const usable = (type: SpriteType) => spritesOf(type).filter(({ id }) => toBuy([`${type}:${id}`], owned).cost === 0);
  return {
    skin: pick(RAMPS.skin),
    hair: pick(spritesOf("hair")),
    hairColor: pick(RAMPS.hair),
    face: pick(spritesOf("face")),
    outfit: pick(usable("outfit")),
    outfitColor: pick(RAMPS.outfit),
    glasses: maybe(usable("glasses")),
    hat: maybe(usable("hat")),
  };
}
