import { expect, test } from "vitest";
import { formatWait, growthStage, nextTask, type Plot } from "./plot";

const growing = { number: 1, plant: "daisy", plantedAt: 0, readyAt: 100, watered: false } as const;

test("plants pass through every stage", () => {
  expect([0, 24, 25, 59, 60, 99, 100].map((now) => growthStage(growing, now))).toEqual([0, 0, 1, 1, 2, 2, 3]);
});

test("tending a plot does the next useful thing", () => {
  const empty: Plot = { number: 1, plant: null, plantedAt: null, readyAt: null, watered: false };
  expect(nextTask(empty, 0)).toBe("plant");
  expect(nextTask(growing, 50)).toBe("water");
  expect(nextTask({ ...growing, watered: true }, 50)).toBe("wait");
  expect(nextTask(growing, 100)).toBe("harvest");
});

test("waiting times read well", () => {
  expect([0, 59_000, 61_000, 3_600_000, 5_400_000].map(formatWait)).toEqual(["1 s", "59 s", "2 min", "1 h", "1 h 30 min"]);
});
