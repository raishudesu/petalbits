import { expect, test } from "vitest";
import { FARM, findTile, joins, plotAt, plotTile, tileAt } from "./farm-map";

test("the farm is a rectangle of known tiles", () => {
  for (const row of FARM) {
    expect(row).toHaveLength(FARM[0].length);
    expect(row).toMatch(/^[.,~#fSHTCbmx]+$/);
  }
  expect(FARM.join("").match(/#/g)).toHaveLength(24);
});

test("the player can walk from the start to every plot and to the road out", () => {
  const start = findTile("S");
  // The house is wider than its tile: 5 tiles across, 2 deep.
  const house = findTile("H");
  const blocked = (x: number, y: number) =>
    !/[.,#S]/.test(tileAt(x, y) ?? "~") || (Math.abs(x - house.x) <= 2 && (y === house.y || y === house.y - 1));
  const seen = new Set([`${start.x},${start.y}`]);
  const queue = [start];
  for (const { x, y } of queue) {
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      if (blocked(nx, ny) || seen.has(`${nx},${ny}`)) continue;
      seen.add(`${nx},${ny}`);
      queue.push({ x: nx, y: ny });
    }
  }
  const plots = FARM.flatMap((row, y) => [...row].flatMap((tile, x) => (tile === "#" ? [`${x},${y}`] : [])));
  expect(plots.filter((plot) => !seen.has(plot))).toEqual([]);
  expect(seen).toContain(`${FARM[0].length - 1},12`);
});

test("terrain joins its neighbors", () => {
  const corner = findTile("f");
  expect(joins(corner.x, corner.y)).toBe(2 + 4);
  const start = findTile("S");
  expect(joins(start.x, start.y)).toBe(1 + 4);
});

test("every plot number has its own tile", () => {
  for (let number = 1; number <= 24; number++) {
    const { x, y } = plotTile(number);
    expect(plotAt(x, y)).toBe(number);
  }
  expect(plotAt(0, 0)).toBeNull();
});
