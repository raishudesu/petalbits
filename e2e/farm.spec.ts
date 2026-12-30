import { expect, type Page, test } from "@playwright/test";
import { finishGrowing } from "../tests/local-db";
import { open, playerId, position, tapMap, walkTo, walkToTown } from "./open-farm";

/** From the road, through the gate, to the plot on tile 19,8. */
async function walkToPlot(page: Page) {
  await walkTo(page, "y", 13 * 16);
  await walkTo(page, "x", 22 * 16);
  await walkTo(page, "y", 8.6 * 16);
  await walkTo(page, "x", 19.5 * 16);
}

test("walk around the farm", async ({ page }, info) => {
  const problems = await open(page);
  await page.screenshot({ path: info.outputPath("start.png") });

  // The house stops the player.
  await page.keyboard.down("w");
  await page.waitForTimeout(1500);
  await page.keyboard.up("w");
  expect((await position(page)).y).toBeGreaterThanOrEqual(8 * 16);
  await page.keyboard.down("ArrowDown");
  await expect.poll(async () => (await position(page)).y).toBeGreaterThan(13 * 16);
  await page.keyboard.up("ArrowDown");

  // Holding the pointer, or a finger, walks toward it.
  const before = await position(page);
  const { width, height } = page.viewportSize()!;
  await page.mouse.move(width * 0.9, height * 0.6);
  await page.mouse.down();
  await expect.poll(async () => (await position(page)).x).toBeGreaterThan(before.x + 20);
  await page.mouse.up();

  // Touch screens also have a stick. Letting go stops the player.
  const stick = page.getByTestId("stick");
  if (info.project.name === "phone") {
    const box = (await stick.boundingBox())!;
    const from = await position(page);
    await page.mouse.move(box.x + 48, box.y + 48);
    await page.mouse.down();
    await page.mouse.move(box.x + 8, box.y + 48);
    await expect.poll(async () => (await position(page)).x).toBeLessThan(from.x - 20);
    await page.mouse.up();
    const stopped = await position(page);
    await page.waitForTimeout(300);
    expect(Math.abs((await position(page)).x - stopped.x)).toBeLessThan(6);
  } else await expect(stick).toBeHidden();
  expect(problems).toEqual([]);
});

test("change the weather", async ({ page }, info) => {
  const problems = await open(page);
  const weather = page.getByRole("button", { name: /^Weather/ });
  await expect(weather).toHaveText("Weather: sunny");
  for (const name of ["rain", "snow"]) {
    await weather.click();
    await expect(weather).toHaveText(`Weather: ${name}`);
    await page.waitForTimeout(500);
    await page.screenshot({ path: info.outputPath(`${name}.png`) });
  }

  // The choice survives a reload, and the town has the same weather.
  await page.reload();
  await expect(page.locator("canvas[data-player]")).toBeVisible();
  await expect(weather).toHaveText("Weather: snow");
  await walkToTown(page);
  await page.waitForTimeout(500);
  await page.screenshot({ path: info.outputPath("town.png") });
  await weather.click();
  await expect(weather).toHaveText("Weather: sunny");
  expect(problems).toEqual([]);
});

test("grow a daisy, sell it, and find the farm again", async ({ page }, info) => {
  const problems = await open(page);
  const status = page.getByRole("status");
  const shot = (name: string) => page.screenshot({ path: info.outputPath(`${name}.png`) });

  await page.getByRole("button", { name: "Get seeds to plant" }).click();
  await shot("1-shop");
  await expect(page.getByText("Level 10")).toBeVisible();
  await page.getByRole("button", { name: "Buy 5 Daisy" }).click();
  await page.getByRole("button", { name: "Buy 1 Fern" }).click();
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.getByTestId("coins")).toHaveText("16 coins");
  await page.getByRole("button", { name: "Plant Daisy, 5 seeds" }).click();

  await expect(page.getByText(/^Walk to the brown field/)).toBeVisible();
  await walkToPlot(page);
  if (info.project.name === "phone") await page.getByRole("button", { name: "Use", exact: true }).click();
  else await page.keyboard.press("e");
  await expect(page.getByRole("button", { name: "Plant Daisy, 4 seeds" })).toBeVisible();
  await expect(page.getByText(/^Tap the plant again to water it/)).toBeVisible();

  // Tapping the plot above walks there and plants too.
  await tapMap(page, 19.5 * 16, 7.5 * 16);
  await expect(page.getByRole("button", { name: "Plant Daisy, 3 seeds" })).toBeVisible();
  await page.waitForTimeout(700);
  await shot("2-planted");

  // The watering can never plants. It stays in the hand after watering.
  const can = page.getByRole("button", { name: "Hold the watering can" });
  await can.click();
  await page.keyboard.press("e");
  await page.waitForTimeout(400);
  await shot("3-watering");
  await tapMap(page, 18.5 * 16, 7.5 * 16);
  await expect(status).toHaveText("Pick a seed to plant here.");
  await expect(can).toHaveAttribute("aria-pressed", "true");

  // Watering works once. Then the plant tells the waiting time.
  await tapMap(page, 19.5 * 16, 7.5 * 16);
  await expect(status).toHaveText(/Daisy is ready in 2 min/);

  // The shovel asks first. The plant on the plot above goes, the one below stays.
  await page.getByRole("button", { name: "Hold the shovel to remove plants" }).click();
  await tapMap(page, 19.5 * 16, 7.5 * 16);
  const question = page.getByRole("dialog", { name: "Remove this daisy?" });
  await expect(question).toBeVisible();
  await shot("3-remove");
  await question.getByRole("button", { name: "Keep it" }).click();
  await expect(question).toBeHidden();
  await tapMap(page, 19.5 * 16, 7.5 * 16);
  await question.getByRole("button", { name: "Remove plant" }).click();
  await expect(question).toBeHidden();
  await tapMap(page, 19.5 * 16, 7.5 * 16);
  await expect(status).toHaveText("Pick a seed to plant here.");

  finishGrowing(await playerId(page));
  await page.reload();
  await expect(page.locator("canvas[data-player]")).toBeVisible();
  await page.waitForTimeout(700);
  await shot("4-ready");
  await walkToPlot(page);
  await page.keyboard.press("e");
  await expect(page.getByText("2 / 30 XP")).toBeVisible();

  await page.getByRole("button", { name: "Shop" }).click();
  await page.getByRole("button", { name: "Sell all Daisy" }).click();
  await expect(page.getByText("You have 21 coins")).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();
  expect(problems).toEqual([]);
});

test("a guest keeps the farm with an email, and opens it in another browser", async ({ page, browser }, info) => {
  const problems = await open(page);
  const email = `${info.project.name}-${Date.now()}@example.com`;
  const link = async (after: number) => {
    let url = "";
    await expect.poll(async () => {
      const found = await (await fetch(`http://127.0.0.1:55324/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`)).json();
      if (found.messages.length <= after) return false;
      const message = await (await fetch(`http://127.0.0.1:55324/api/v1/message/${found.messages[0].ID}`)).json();
      url = message.HTML.match(/href="([^"]+)"/)[1].replaceAll("&amp;", "&");
      return true;
    }).toBe(true);
    return url;
  };

  await page.getByRole("button", { name: "Get seeds to plant" }).click();
  await page.getByRole("button", { name: "Buy 5 Daisy" }).click();
  await page.getByRole("button", { name: "Close" }).click();
  await page.getByRole("button", { name: "Account" }).click();
  // Typing must reach the field, not the game.
  await page.getByLabel("Your email").pressSequentially(email);
  await page.getByRole("button", { name: "Keep this farm" }).click();
  await expect(page.getByText(`We sent a link to ${email}`)).toBeVisible();
  await page.goto(await link(0));
  await page.getByRole("button", { name: "Account" }).click();
  await expect(page.getByText(`This farm is saved to ${email}`)).toBeVisible();

  const elsewhere = await (await browser.newContext()).newPage();
  await elsewhere.goto("/");
  await elsewhere.getByRole("button", { name: "Account" }).click();
  await elsewhere.getByLabel("Email of that farm").fill(email);
  await elsewhere.getByRole("button", { name: "Send me a link" }).click();
  await expect(elsewhere.getByText(`We sent a link to ${email}`)).toBeVisible();
  await elsewhere.goto(await link(1));
  await expect(elsewhere.getByRole("button", { name: "Plant Daisy, 5 seeds" })).toBeVisible();
  expect(problems).toEqual([]);
});
