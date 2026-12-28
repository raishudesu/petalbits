import { expect, type Page, test } from "@playwright/test";
import { finishGrowing } from "../tests/local-db";

const position = async (page: Page) => {
  const [x, y] = (await page.locator("canvas").getAttribute("data-player"))!.split(",").map(Number);
  return { x, y };
};

/** Fails the test on any browser error, and opens the farm as a new guest. */
async function open(page: Page) {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => message.type() === "error" && problems.push(message.text()));
  await page.goto("/");
  await expect(page.locator("canvas")).toHaveAttribute("data-player", /\d/);
  return problems;
}

/** Walks along one axis to a point. Steps back when a slow frame overshoots it. */
async function walkTo(page: Page, axis: "x" | "y", target: number) {
  const [back, ahead] = axis === "x" ? ["a", "d"] : ["w", "s"];
  await expect(async () => {
    const away = target - (await position(page))[axis];
    if (Math.abs(away) <= 5) return;
    // 80 pixels a second, stopping a little early.
    await page.keyboard.press(away > 0 ? ahead : back, { delay: Math.max(30, (Math.abs(away) - 4) * 12) });
    expect(Math.abs(target - (await position(page))[axis])).toBeLessThanOrEqual(5);
  }).toPass({ timeout: 20_000, intervals: [50] });
}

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

  await walkToPlot(page);
  await page.keyboard.press("e");
  await expect(page.getByRole("button", { name: "Plant Daisy, 4 seeds" })).toBeVisible();

  // Tapping the plot above walks there and plants too. The zoom is the same rule the game uses.
  const at = await position(page);
  const { width, height } = page.viewportSize()!;
  const zoom = Math.max(2, Math.round(width / 400), Math.ceil(width / 640), Math.ceil(height / 448));
  const left = Math.min(Math.max(at.x - width / zoom / 2, 0), 640 - width / zoom);
  const top = Math.min(Math.max(at.y - height / zoom / 2, 0), 448 - height / zoom);
  await page.mouse.click((19.5 * 16 - left) * zoom, (7.5 * 16 - top) * zoom);
  await expect(page.getByRole("button", { name: "Plant Daisy, 3 seeds" })).toBeVisible();
  await page.waitForTimeout(700);
  await shot("2-planted");

  // The same key waters, then tells the waiting time.
  await page.keyboard.press("e");
  await page.keyboard.press("e");
  await expect(status).toHaveText(/Daisy is ready in 2 min/);

  const player = await page.evaluate(() =>
    JSON.parse(localStorage.getItem(Object.keys(localStorage).find((key) => key.endsWith("-auth-token"))!)!).user.id);
  finishGrowing(player);
  await page.reload();
  await expect(page.locator("canvas")).toHaveAttribute("data-player", /\d/);
  await page.waitForTimeout(700);
  await shot("3-ready");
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
