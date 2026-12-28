import { expect, test } from "vitest";
import { DEFAULT_BOUQUET, isGreenerySlot, parseBouquet } from "@/shared/scene/scene";
import { shuffleBlooms, swapSlots } from "./arrange-flowers";

const slots = [
  null, null, "eucalyptus", "eucalyptus",
  "rose", null, null, null, null, "peony", "daisy", "daisy", "tulip", "rose",
];

test("swap exchanges two places, including an empty one", () => {
  expect(swapSlots(["a", "b", null], 0, 2)).toEqual([null, "b", "a"]);
});

test("shuffle keeps the same flowers and leaves greenery alone", () => {
  const shuffled = shuffleBlooms(slots, () => 0);
  expect(shuffled).not.toEqual(slots);
  expect([...shuffled].sort()).toEqual([...slots].sort());
  expect(shuffled.filter((_, i) => isGreenerySlot(i))).toEqual(slots.filter((_, i) => isGreenerySlot(i)));
  expect(parseBouquet({ ...DEFAULT_BOUQUET, slots: shuffled })).not.toBeNull();
});
