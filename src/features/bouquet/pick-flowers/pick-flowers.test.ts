import { expect, test } from "vitest";
import { findSprite, SLOTS, slotSprite, spritesOf } from "@/shared/scene/manifest";
import { addSprite, countSprite, freeSlot, removeSprite, stemsLeft } from "./pick-flowers";

const empty = SLOTS.map(() => null);
const rose = findSprite("flower", "rose")!;
const fern = findSprite("greenery", "fern")!;

test.each([...spritesOf("flower"), ...spritesOf("filler"), ...spritesOf("greenery")])(
  "$id fills every slot that accepts it, then stops",
  (sprite) => {
    const capacity = SLOTS.filter((s) => s.accepts.includes(sprite.type)).length;
    let slots: (string | null)[] = empty;
    for (let i = 0; i < capacity + 3; i++) slots = addSprite(slots, sprite);
    expect(countSprite(slots, sprite)).toBe(capacity);
    expect(freeSlot(slots, sprite)).toBe(-1);
    slots.forEach((id, i) => id && expect(slotSprite(SLOTS[i], id)).toBeDefined());
  },
);

test("removing takes one of that flower only", () => {
  const slots = addSprite(addSprite(addSprite(empty, rose), rose), fern);
  const after = removeSprite(slots, rose);
  expect(countSprite(after, rose)).toBe(1);
  expect(countSprite(after, fern)).toBe(1);
  expect(removeSprite(empty, rose)).toEqual(empty);
});

test("stems in the bouquet are used up, and removing one gives it back", () => {
  const stock = { rose: 2 };
  const one = addSprite(empty, rose);
  const two = addSprite(one, rose);
  expect([empty, one, two].map((slots) => stemsLeft(stock, slots, rose))).toEqual([2, 1, 0]);
  expect(stemsLeft(stock, removeSprite(two, rose), rose)).toBe(1);
  expect(stemsLeft(stock, two, fern)).toBe(0);
  expect(stemsLeft({ rose: 1 }, two, rose)).toBe(0);
});
