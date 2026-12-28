import { expect, test } from "vitest";
import { OWN_SPOT, STALL_SPOTS, TOWN } from "./town-map";

test("the town is a rectangle of known tiles", () => {
  for (const row of TOWN.rows) {
    expect(row).toHaveLength(TOWN.width);
    expect(row).toMatch(/^[.,SPFlTCbO1-8]+$/);
  }
});

test("the player can walk from the road to the shop and to every stall", () => {
  const stalls = [OWN_SPOT, ...STALL_SPOTS];
  const shop = TOWN.findTile("P");
  const blocked = (x: number, y: number) =>
    !/[.,S]/.test(TOWN.tileAt(x, y) ?? "x")
    || stalls.some((stall) => Math.abs(stall.x - x) <= 1 && (stall.y === y || stall.y - 1 === y))
    || (Math.abs(shop.x - x) <= 2 && (shop.y === y || shop.y - 1 === y));
  const queue = [{ x: 0, y: 13 }];
  const seen = new Set(["0,13"]);
  for (const { x, y } of queue) {
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      if (blocked(nx, ny) || seen.has(`${nx},${ny}`)) continue;
      seen.add(`${nx},${ny}`);
      queue.push({ x: nx, y: ny });
    }
  }
  for (const { x, y } of [shop, ...stalls]) expect(seen).toContain(`${x},${y + 1}`);
});
