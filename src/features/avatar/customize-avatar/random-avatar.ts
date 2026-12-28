import { RAMPS, spritesOf } from "@/shared/scene/manifest";
import type { Avatar } from "@/shared/scene/scene";

const pick = (items: { id: string }[]) => items[Math.floor(Math.random() * items.length)].id;
const maybe = (items: { id: string }[]) => (Math.random() < 0.5 ? pick(items) : null);

export function randomAvatar(): Avatar {
  return {
    skin: pick(RAMPS.skin),
    hair: pick(spritesOf("hair")),
    hairColor: pick(RAMPS.hair),
    face: pick(spritesOf("face")),
    outfit: pick(spritesOf("outfit")),
    outfitColor: pick(RAMPS.outfit),
    glasses: maybe(spritesOf("glasses")),
    hat: maybe(spritesOf("hat")),
  };
}
