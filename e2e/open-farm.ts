import { expect, type Page } from "@playwright/test";

/** Fails the test on any browser error, and opens the farm as a new guest. */
export async function open(page: Page) {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => message.type() === "error" && problems.push(message.text()));
  await page.goto("/");
  await expect(page.locator("canvas")).toHaveAttribute("data-player", /\d/);
  return problems;
}

export const playerId = (page: Page): Promise<string> => page.evaluate(() =>
  JSON.parse(localStorage.getItem(Object.keys(localStorage).find((key) => key.endsWith("-auth-token"))!)!).user.id);

export const position = async (page: Page) => {
  const [x, y] = (await page.locator("canvas").getAttribute("data-player"))!.split(",").map(Number);
  return { x, y };
};

/** Walks along one axis to a point. Steps back when a slow frame overshoots it. */
export async function walkTo(page: Page, axis: "x" | "y", target: number) {
  const [back, ahead] = axis === "x" ? ["a", "d"] : ["w", "s"];
  await expect(async () => {
    const away = target - (await position(page))[axis];
    if (Math.abs(away) <= 5) return;
    // 80 pixels a second, stopping a little early.
    await page.keyboard.press(away > 0 ? ahead : back, { delay: Math.max(30, (Math.abs(away) - 4) * 12) });
    expect(Math.abs(target - (await position(page))[axis])).toBeLessThanOrEqual(5);
  }).toPass({ timeout: 20_000, intervals: [50] });
}

/** Taps a point of the map. The zoom and the camera follow the same rules as in the game. */
export async function tapMap(page: Page, x: number, y: number) {
  const at = await position(page);
  const { width, height } = page.viewportSize()!;
  const zoom = Math.max(2, Math.round(width / 400), Math.ceil(width / 640), Math.ceil(height / 448));
  const left = Math.min(Math.max(at.x - width / zoom / 2, 0), 640 - width / zoom);
  const top = Math.min(Math.max(at.y - height / zoom / 2, 0), 448 - height / zoom);
  await page.mouse.click((x - left) * zoom, (y - top) * zoom);
}

/** From the farm's front door along the road. */
export async function walkToTown(page: Page) {
  await walkTo(page, "y", 13 * 16);
  await page.keyboard.down("d");
  await expect(page.locator("canvas")).toHaveAttribute("data-place", "town", { timeout: 20_000 });
  await page.keyboard.up("d");
}
