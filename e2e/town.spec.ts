import { expect, test } from "@playwright/test";
import { sql } from "../tests/local-db";
import { open, playerId, tapMap, walkTo, walkToTown } from "./open-farm";

const OWN_STALL = { x: 8.5 * 16, y: 18 * 16 - 20 };

test("sell a bouquet to another player in town", async ({ page, browser }, info) => {
  test.setTimeout(90_000); // Three walks to town.
  const shot = (name: string, of = page) => of.screenshot({ path: info.outputPath(`${name}.png`) });
  const problems = await open(page);
  const seller = await playerId(page);
  // 1.5 × (130 + 130 + 5) = 397, and on a stall 265 to 795.
  sql(`insert into public.inventory (owner, plant, stems) values ('${seller}', 'rose', 2), ('${seller}', 'daisy', 1)`);
  await page.reload();
  await page.getByRole("button", { name: "Bouquet" }).click();
  await page.getByRole("button", { name: "Add Rose" }).click();
  await page.getByRole("button", { name: "Add Rose" }).click();
  await page.getByRole("button", { name: "Add Daisy" }).click();
  await page.getByRole("button", { name: "Make bouquet" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();

  await walkToTown(page);
  await page.waitForTimeout(700);
  await shot("1-town");
  await tapMap(page, OWN_STALL.x, OWN_STALL.y);
  const stall = page.getByRole("dialog");
  await stall.getByLabel("First word").selectOption("Velvet");
  await stall.getByLabel("Second word").selectOption("Teapot");
  await stall.getByRole("button", { name: "Keep this name" }).click();
  await expect(stall.getByText("Ready to sell")).toBeVisible();
  const name = await stall.getByRole("heading", { level: 2 }).innerText();
  expect(name).toMatch(/^Velvet Teapot( \d+)?$/);
  await expect(stall.getByText("Price: 530 coins")).toBeVisible();
  await shot("2-set-price");
  await stall.getByRole("button", { name: "Put on stall" }).click();
  await expect(stall.getByText("On your stall (1 of 4)")).toBeVisible();

  // Another player finds the stall by name and buys.
  const other = await (await browser.newContext({ viewport: page.viewportSize() })).newPage();
  const otherProblems = await open(other);
  sql(`update public.profiles set coins = 600 where id = '${await playerId(other)}'`);
  await walkToTown(other);
  await other.waitForTimeout(700);
  await shot("3-town-with-stalls", other);
  await tapMap(other, OWN_STALL.x, OWN_STALL.y);
  await other.getByLabel("Visit a friend's stall by name").fill(name.toLowerCase());
  await other.getByRole("button", { name: "Visit" }).click();
  await expect(other.getByRole("dialog", { name, exact: true })).toBeVisible();
  await other.waitForTimeout(300);
  await shot("4-buy", other);
  await other.getByRole("button", { name: "Buy: 530" }).click();
  await expect(other.getByText("You have 70 coins")).toBeVisible();
  await expect(other.getByText("Sold out for now.")).toBeVisible();
  await other.getByRole("button", { name: "Close" }).click();
  await other.getByRole("button", { name: "Shop", exact: true }).click();
  await expect(other.getByRole("button", { name: "Give" })).toBeVisible();
  await expect(other.getByRole("button", { name: /^Sell: / })).toBeHidden();

  // The bouquet is gone, so the stall is closed.
  await other.getByRole("button", { name: "Close" }).click();
  await tapMap(other, OWN_STALL.x, OWN_STALL.y);
  await other.getByLabel("Visit a friend's stall by name").fill(name);
  await other.getByRole("button", { name: "Visit" }).click();
  await expect(other.getByRole("dialog").getByText(`${name} sells nothing right now`)).toBeVisible();

  await other.close(); // A second running game slows the first one down.

  // The seller comes back later and collects.
  await page.reload();
  await expect(page.getByRole("status").filter({ hasText: "earned 503 coins" })).toBeVisible();
  await walkToTown(page);
  await tapMap(page, OWN_STALL.x, OWN_STALL.y);
  await page.getByRole("button", { name: "Collect 503 coins" }).click();
  await expect(page.getByTestId("coins")).toHaveText("523 coins");
  expect([...problems, ...otherProblems]).toEqual([]);
});

test("the shop in town opens with E, and the road leads back to the farm", async ({ page }, info) => {
  const problems = await open(page);
  // The map stays on screen, and the pin follows the player.
  const map = page.getByRole("region", { name: "Map" });
  const pin = async () => (await map.getByTestId("you").boundingBox())!.x - (await map.boundingBox())!.x;
  await expect(map.getByText("You are here: Your farm")).toBeVisible();
  const home = await pin();
  await page.waitForTimeout(500);
  await page.screenshot({ path: info.outputPath("map-farm.png") });
  await walkToTown(page);
  await expect(map.getByText("You are here: Town")).toBeVisible();
  // From tile 9 of the farm to about tile 2 of the town, at 3 pixels a tile. Phones show only the town, 40 tiles less.
  const least = info.project.name === "phone" ? -30 : 90;
  await expect.poll(async () => (await pin()) - home).toBeGreaterThan(least);
  expect((await pin()) - home).toBeLessThan(least + 35);
  await page.screenshot({ path: info.outputPath("map-town.png") });
  await map.getByRole("button", { name: "Hide" }).click();
  await expect(map).toBeHidden();
  await page.keyboard.press("m");
  await expect(map).toBeVisible();

  await walkTo(page, "x", 20.5 * 16);
  await walkTo(page, "y", 8.7 * 16);
  await page.keyboard.press("e");
  await expect(page.getByRole("dialog", { name: "Shop" })).toBeVisible();
  await page.getByRole("button", { name: "Buy 5 Daisy" }).click();
  await page.getByRole("button", { name: "Close" }).click();
  await walkTo(page, "y", 13 * 16);
  await page.keyboard.down("a");
  await expect(page.locator("canvas[data-player]")).toHaveAttribute("data-place", "farm", { timeout: 20_000 });
  await page.keyboard.up("a");
  // Plots work after coming back.
  await page.waitForTimeout(300);
  await walkTo(page, "x", 22 * 16);
  await walkTo(page, "y", 9.5 * 16); // Through the gate.
  await tapMap(page, 19.5 * 16, 8.5 * 16);
  await expect(page.getByRole("button", { name: "Plant Daisy, 4 seeds" })).toBeVisible({ timeout: 10_000 });
  expect(problems).toEqual([]);
});
