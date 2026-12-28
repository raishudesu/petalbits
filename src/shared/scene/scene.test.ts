import { expect, test } from "vitest";
import {
  type Bouquet, DEFAULT_AVATAR, DEFAULT_BOUQUET, describeScene, hasEnoughBlooms, parseAvatar, parseBouquet,
} from "./scene";

const withSlots = (ids: Record<number, string>): Bouquet => ({
  ...DEFAULT_BOUQUET,
  slots: DEFAULT_BOUQUET.slots.map((s, i) => ids[i] ?? s),
});
const describe = (bouquet = DEFAULT_BOUQUET, avatar = DEFAULT_AVATAR) =>
  describeScene({ background: "blush", bouquet, avatar });

test("the defaults are valid, and the bouquet is empty", () => {
  expect(parseBouquet(DEFAULT_BOUQUET)).toEqual(DEFAULT_BOUQUET);
  expect(parseAvatar(DEFAULT_AVATAR)).toEqual(DEFAULT_AVATAR);
  expect(DEFAULT_BOUQUET.slots.every((id) => id === null)).toBe(true);
});

test("rejects unknown sprites, sprites in the wrong slot, and wrong slot counts", () => {
  expect(parseBouquet(withSlots({ 4: "rose" }))).not.toBeNull();
  expect(parseBouquet(withSlots({ 4: "cactus" }))).toBeNull();
  expect(parseBouquet(withSlots({ 0: "rose" }))).toBeNull();
  expect(parseBouquet(withSlots({ 4: "fern" }))).toBeNull();
  expect(parseBouquet({ ...DEFAULT_BOUQUET, slots: [] })).toBeNull();
  expect(parseBouquet({ ...DEFAULT_BOUQUET, wrap: "rose" })).toBeNull();
});

test("drops unknown fields", () => {
  expect(parseBouquet({ ...DEFAULT_BOUQUET, avatar: DEFAULT_AVATAR })).toEqual(DEFAULT_BOUQUET);
  expect(parseAvatar({ ...DEFAULT_AVATAR, extra: "x" })).toEqual(DEFAULT_AVATAR);
});

test("accessories are optional", () => {
  const { glasses, hat, ...bare } = DEFAULT_AVATAR;
  expect([glasses, hat]).toEqual([null, null]);
  expect(parseAvatar(bare)).toEqual(DEFAULT_AVATAR);

  const dressed = { ...bare, glasses: "round", hat: "beanie" };
  expect(parseAvatar(dressed)).toEqual(dressed);
  expect(describe(DEFAULT_BOUQUET, dressed)).toContain("wearing beanie and round glasses,");
  expect(parseAvatar({ ...bare, hat: "round" })).toBeNull();
});

test("a finished bouquet has at least 3 flowers or fillers, not counting greenery", () => {
  expect(hasEnoughBlooms(DEFAULT_BOUQUET)).toBe(false);
  expect(hasEnoughBlooms(withSlots({ 0: "fern", 1: "fern", 4: "rose", 5: "lavender" }))).toBe(false);
  expect(hasEnoughBlooms(withSlots({ 4: "rose", 5: "lavender", 6: "rose" }))).toBe(true);
});

test("describes the bouquet", () => {
  expect(describe()).toContain("no flowers yet");
  expect(describe(withSlots({ 4: "rose", 5: "rose" }))).toContain("2 rose");
});
