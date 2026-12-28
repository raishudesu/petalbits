import manifest from "../../../public/sprites/manifest.json";

export type SpriteType =
  | "flower" | "filler" | "greenery" | "wrap" | "ribbon" | "avatar" | "face" | "hair" | "outfit" | "glasses" | "hat";
export type RampGroup = keyof typeof manifest.ramps;
export type Sprite = {
  id: string;
  type: SpriteType;
  name: string;
  files: Record<string, string>;
  width: number;
  height: number;
  recolor: RampGroup | null;
};
export type Slot = { x: number; y: number; accepts: SpriteType[]; flip: boolean };

export const CANVAS = manifest.canvas;
export const RAMPS = manifest.ramps;
export const RECOLOR_KEYS = manifest.recolorKeys;
export const SLOTS = manifest.slots as Slot[];

const sprites = manifest.sprites as unknown as Sprite[];

export const spritesOf = (type: SpriteType) => sprites.filter((s) => s.type === type);
export const findSprite = (type: SpriteType, id: string) =>
  sprites.find((s) => s.type === type && s.id === id);
/** The sprite an ID means in a given slot. */
export const slotSprite = (slot: Slot, id: string) =>
  sprites.find((s) => s.id === id && slot.accepts.includes(s.type));

export const spriteUrl = (file: string) => `/sprites/${file}`;
