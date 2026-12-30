import { expect, test } from "@playwright/test";
import { changeSave, open, readSave, tapMap, walkTo, walkToTown } from "./open-farm";

const OWN_STALL = { x: 8.5 * 16, y: 18 * 16 - 20 };
const FIRST_STALL = { x: 14.5 * 16, y: 18 * 16 - 20 };

test("buy a bouquet in town and sell one on the own stall", async ({ page }, info) => {
  test.setTimeout(90_000); // Two walks to town.
  const shot = (name: string) => page.screenshot({ path: info.outputPath(`${name}.png`) });
  const problems = await open(page);
  // 1.5 × (130 + 130 + 5) = 397, and on a stall 265 to 795.
  await changeSave(page, (save) => {
    save.inventory = { rose: { seeds: 0, stems: 2 }, daisy: { seeds: 0, stems: 1 } };
    save.coins = 100_000;
  });
  await page.getByRole("button", { name: "Bouquet" }).click();
  await page.getByRole("button", { name: "Add Rose" }).click();
  await page.getByRole("button", { name: "Add Rose" }).click();
  await page.getByRole("button", { name: "Add Daisy" }).click();
  await page.getByRole("button", { name: "Make bouquet" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeHidden();

  await walkToTown(page);
  await page.waitForTimeout(700);
  await shot("1-town");
  await tapMap(page, OWN_STALL.x, OWN_STALL.y);
  await expect(dialog.getByRole("heading", { level: 2 })).toHaveText("Your stall");
  await expect(dialog.getByText("Ready to sell")).toBeVisible();
  await expect(dialog.getByText("Price: 530 coins")).toBeVisible();
  await shot("2-set-price");
  await dialog.getByRole("button", { name: "Put on stall" }).click();
  await expect(dialog.getByText("On your stall (1 of 4)")).toBeVisible();
  await dialog.getByRole("button", { name: "Close" }).click();

  // A seller in town has a name and at least one bouquet.
  await walkTo(page, "x", FIRST_STALL.x);
  await page.waitForTimeout(300);
  await shot("3-stalls");
  await tapMap(page, FIRST_STALL.x, FIRST_STALL.y);
  await expect(dialog.getByRole("heading", { level: 2 })).toHaveText(/^[A-Z]\w+ [A-Z]\w+$/);
  const offers = dialog.getByRole("button", { name: /^Buy: / });
  const count = await offers.count();
  expect(count).toBeGreaterThan(0);
  const price = Number((await offers.first().innerText()).replace(/\D/g, ""));
  expect(price).toBeGreaterThan(0);
  await page.waitForTimeout(300);
  await shot("4-buy");
  await offers.first().click();
  await expect(dialog.getByText(`You have ${(100_000 - price).toLocaleString("en")} coins`)).toBeVisible();
  await expect(offers).toHaveCount(count - 1);
  await dialog.getByRole("button", { name: "Close" }).click();

  // One bouquet is on the stall. The bought one can be kept, not sold.
  await page.getByRole("button", { name: "Shop", exact: true }).click();
  await expect(dialog.getByRole("img", { name: /holding a bouquet/ })).toHaveCount(2);
  await expect(dialog.getByText("On your stall")).toHaveCount(1);
  await expect(dialog.getByRole("button", { name: "Save picture" })).toHaveCount(1);
  await expect(dialog.getByRole("button", { name: /^Sell: / })).toHaveCount(0);
  await dialog.getByRole("button", { name: "Close" }).click();

  // A customer comes while the player is away.
  await changeSave(page, (save) => {
    const listed = save.bouquets.filter((bouquet) => bouquet.price !== null);
    expect(listed).toMatchObject([{ price: 530, mine: true, soldAt: expect.any(Number) }]);
    expect(listed[0].soldAt).toBeGreaterThan(Date.now());
    listed[0].soldAt = Date.now() - 1000;
  });
  await expect(page.getByRole("status").filter({ hasText: "earned 503 coins" })).toBeVisible();
  await walkToTown(page);
  await tapMap(page, OWN_STALL.x, OWN_STALL.y);
  await page.getByRole("button", { name: "Collect 503 coins" }).click();
  await expect(page.getByTestId("coins")).toHaveText(`${(100_503 - price).toLocaleString("en")} coins`);
  expect((await readSave(page)).bouquets).toMatchObject([{ mine: false }]);
  expect(problems).toEqual([]);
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
