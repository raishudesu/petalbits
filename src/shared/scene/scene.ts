import { z } from "zod";
import { findSprite, RAMPS, type RampGroup, SLOTS, slotSprite, type SpriteType } from "./manifest";

export const BACKGROUNDS = [
  { id: "blush", name: "Blush", color: "#fff1ec" },
  { id: "lilac", name: "Lilac", color: "#f3ecff" },
  { id: "butter", name: "Butter", color: "#fff8dc" },
  { id: "mint", name: "Mint", color: "#e9f3e2" },
  { id: "sky", name: "Sky", color: "#e8f0ff" },
];

const spriteId = (type: SpriteType) => z.string().refine((id) => findSprite(type, id));
const rampId = (group: RampGroup) => z.string().refine((id) => RAMPS[group].some((r) => r.id === id));

export const bouquetSchema = z.object({
  version: z.literal(1),
  wrap: spriteId("wrap"),
  /** One entry per manifest slot, in the same order. */
  slots: z
    .array(z.string().nullable())
    .length(SLOTS.length)
    .refine((ids) => ids.every((id, i) => id === null || slotSprite(SLOTS[i], id))),
});

export const avatarSchema = z.object({
  skin: rampId("skin"),
  hair: spriteId("hair"),
  hairColor: rampId("hair"),
  face: spriteId("face"),
  outfit: spriteId("outfit"),
  outfitColor: rampId("outfit"),
  glasses: spriteId("glasses").nullable().default(null),
  hat: spriteId("hat").nullable().default(null),
});

export type Bouquet = z.infer<typeof bouquetSchema>;
export type Avatar = z.infer<typeof avatarSchema>;
/** What gets drawn: an avatar holding a bouquet. The background is an ID from BACKGROUNDS. */
export type Scene = { background: string; bouquet: Bouquet; avatar: Avatar };

/** Checks a saved bouquet. */
export function parseBouquet(value: unknown): Bouquet | null {
  return bouquetSchema.safeParse(value).data ?? null;
}

/** Checks a saved avatar. */
export function parseAvatar(value: unknown): Avatar | null {
  return avatarSchema.safeParse(value).data ?? null;
}

export const isGreenerySlot = (index: number) => SLOTS[index].accepts.includes("greenery");

/** A finished bouquet needs at least 3 flowers or fillers. Greenery does not count. */
export const hasEnoughBlooms = ({ slots }: Bouquet) =>
  slots.filter((id, i) => id !== null && !isGreenerySlot(i)).length >= 3;

export const DEFAULT_BOUQUET: Bouquet = { version: 1, wrap: "kraft", slots: SLOTS.map(() => null) };

export const DEFAULT_AVATAR: Avatar = {
  skin: "honey", hair: "bob", hairColor: "brown", face: "happy", outfit: "dress", outfitColor: "lavender",
  glasses: null, hat: null,
};

/** Text alternative for the canvas. */
export function describeScene({ bouquet, avatar }: Scene): string {
  const counts = new Map<string, number>();
  bouquet.slots.forEach((id, i) => {
    const name = id && slotSprite(SLOTS[i], id)?.name.toLowerCase();
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
  });
  const flowers = [...counts].map(([name, n]) => `${n} ${name}`).join(", ") || "no flowers yet";
  const wrap = findSprite("wrap", bouquet.wrap)!.name.toLowerCase();
  const hair = RAMPS.hair.find((r) => r.id === avatar.hairColor)!.name.toLowerCase();
  const { hat, glasses } = avatar;
  const worn = [hat && findSprite("hat", hat), glasses && findSprite("glasses", glasses)]
    .flatMap((sprite) => (sprite ? [sprite.name.toLowerCase()] : [])).join(" and ");
  return `Pixel-art character with ${hair} ${avatar.hair} hair${worn && `, wearing ${worn},`} holding a bouquet in ${wrap}: ${flowers}.`;
}
