import { expect, test } from "vitest";
import { hasEnoughBlooms, parseAvatar, parseBouquet } from "../scene/scene";
import { townStalls } from "./npc-stalls";
import { priceRange, STALL_SLOTS } from "./stall";

/** Mulberry32, a small random function that gives the same numbers for the same seed. */
const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
};

function check(stalls: ReturnType<typeof townStalls>) {
  expect(stalls).toHaveLength(8);
  expect(new Set(stalls.map(({ name }) => name)).size).toBe(8);
  for (const { name, avatar, bouquets } of stalls) {
    expect(name).toMatch(/^[A-Z][a-z]+ [A-Z][a-z]+$/);
    expect(parseAvatar(avatar)).toEqual(avatar);
    expect(bouquets.length).toBeGreaterThanOrEqual(1);
    expect(bouquets.length).toBeLessThanOrEqual(STALL_SLOTS);
    for (const { wrap, slots, price } of bouquets) {
      const bouquet = parseBouquet({ version: 1, wrap, slots });
      expect(bouquet && hasEnoughBlooms(bouquet)).toBe(true);
      const { min, max } = priceRange(slots);
      expect(Number.isInteger(price) && price >= min && price <= max).toBe(true);
    }
  }
}

test("every town has 8 different sellers with valid bouquets", () => {
  for (let seed = 0; seed < 300; seed++) {
    const stalls = townStalls(seeded(seed));
    check(stalls);
    const ids = stalls.flatMap(({ bouquets }) => bouquets.map(({ id }) => id));
    expect(new Set(ids).size).toBe(ids.length);
  }
  check(townStalls(() => 0));
  check(townStalls(() => 1 - 2 ** -32));
  expect(townStalls(seeded(1))).not.toEqual(townStalls(seeded(2)));
});
