import { expect, test } from "vitest";
import { FARM, plotAt, plotTile } from "./farm-map";

test("the farm is a rectangle of known tiles", () => {
  for (const row of FARM.rows) {
    expect(row).toHaveLength(FARM.width);
    expect(row).toMatch(/^[.,~#fSHTCbmx]+$/);
  }
  expect(FARM.rows.join("").match(/#/g)).toHaveLength(24);
});

test("the player can walk from the start to every plot and to the road out", () => {
  const start = FARM.findTile("S");
  // The house is wider than its tile: 5 tiles across, 2 deep.
  const house = FARM.findTile("H");
  const blocked = (x: number, y: number) =>
    !/[.,#S]/.test(FARM.tileAt(x, y) ?? "~") || (Math.abs(x - house.x) <= 2 && (y === house.y || y === house.y - 1));
  const seen = new Set([`${start.x},${start.y}`]);
  const queue = [start];
  for (const { x, y } of queue) {
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      if (blocked(nx, ny) || seen.has(`${nx},${ny}`)) continue;
      seen.add(`${nx},${ny}`);
      queue.push({ x: nx, y: ny });
    }
  }
  const plots = FARM.rows.flatMap((row, y) => [...row].flatMap((tile, x) => (tile === "#" ? [`${x},${y}`] : [])));
  expect(plots.filter((plot) => !seen.has(plot))).toEqual([]);
  expect(seen).toContain(`${FARM.width - 1},12`);
});

test("terrain joins its neighbors", () => {
  const corner = FARM.findTile("f");
  expect(FARM.joins(corner.x, corner.y)).toBe(2 + 4);
  const start = FARM.findTile("S");
  expect(FARM.joins(start.x, start.y)).toBe(1 + 4);
});

test("every plot number has its own tile", () => {
  for (let number = 1; number <= 24; number++) {
    const { x, y } = plotTile(number);
    expect(plotAt(x, y)).toBe(number);
  }
  expect(plotAt(0, 0)).toBeNull();
});
