import { expect, test } from "@playwright/test";
import { sql } from "../tests/local-db";
import { open, playerId } from "./open-farm";

test("make a bouquet from harvested stems and sell it", async ({ page }, info) => {
  const problems = await open(page);
  const shot = (name: string) => page.screenshot({ path: info.outputPath(`${name}.png`) });
  sql(`insert into public.inventory (owner, plant, stems) values
       ('${await playerId(page)}', 'rose', 2), ('${await playerId(page)}', 'daisy', 1), ('${await playerId(page)}', 'fern', 1)`);
  sql(`update public.profiles set coins = 140 where id = '${await playerId(page)}'`); // 120 for the pink paper.
  await page.reload();
  await page.getByRole("button", { name: "Bouquet" }).click();
  const make = page.getByRole("button", { name: "Make bouquet" });
  await expect(make).toBeDisabled();
  await page.getByRole("button", { name: "Add Rose" }).click();
  await page.getByRole("button", { name: "Add Rose" }).click();
  await expect(page.getByRole("button", { name: "Add Rose" })).toBeDisabled(); // Only 2 stems.
  await expect(page.getByRole("button", { name: "Add Peony" })).toBeHidden(); // None harvested.
  await page.getByRole("button", { name: "Add Fern" }).click();
  await expect(make).toBeDisabled(); // Greenery is not a bloom.

  // Closing keeps the unfinished bouquet.
  await page.getByRole("button", { name: "Close" }).click();
  await page.getByRole("button", { name: "Bouquet" }).click();
  await expect(page.getByRole("img", { name: /kraft.*: .*2 rose/ })).toBeVisible();
  await page.getByRole("button", { name: "Add Daisy" }).click();
  await shot("1-flowers");
  await page.getByRole("button", { name: "Arrange" }).click();
  await page.getByRole("button", { name: "Shuffle" }).click();
  await shot("2-arrange");
  await page.getByRole("button", { name: "Wrap", exact: true }).click();
  await page.getByText("Pink paper").click();
  await expect(page.getByText("The flower buyer pays 414 coins")).toBeVisible(); // 1.5 × (130 + 130 + 5 + 11)
  await page.getByRole("button", { name: "Buy wrap for 120 and make" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Bouquet made" })).toBeVisible();
  await expect(page.getByText("4 / 30 XP")).toBeVisible();

  await page.getByRole("button", { name: "Shop" }).click();
  await expect(page.getByRole("img", { name: /pink paper: .*2 rose/ })).toBeVisible();
  await page.waitForTimeout(300);
  await shot("3-shop");
  await page.getByRole("button", { name: "Sell: 414" }).click();
  await expect(page.getByText("You have 434 coins")).toBeVisible();
  await expect(page.getByText("Your bouquets")).toBeHidden();
  expect(problems).toEqual([]);
});

test("a new look shows on the farm and stays", async ({ page }, info) => {
  const problems = await open(page);
  await page.getByRole("button", { name: "Look", exact: true }).click();
  await page.getByText("Straw hat").click();
  await expect(page.getByRole("button", { name: "Buy for 250 and save" })).toBeDisabled(); // 20 coins are not enough.
  sql(`update public.profiles set coins = 250 where id = '${await playerId(page)}'`);
  await page.reload();
  await page.getByRole("button", { name: "Look", exact: true }).click();
  await page.getByText("Curly").click();
  await page.getByTitle("Espresso").click();
  await page.getByText("Straw hat").click();
  await page.getByText("Overalls").click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: info.outputPath("1-look.png") });
  await page.getByRole("button", { name: "Buy for 250 and save" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.reload();
  await expect(page.locator("canvas[data-player]")).toBeVisible();
  await page.keyboard.press("d", { delay: 500 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: info.outputPath("2-farm.png") });
  await page.getByRole("button", { name: "Look", exact: true }).click();
  await expect(page.getByRole("img", { name: /curly hair, wearing straw hat,/ })).toBeVisible();
  expect(problems).toEqual([]);
});
