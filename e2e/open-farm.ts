import { expect, type Page, test } from "@playwright/test";

const SAVE = "petalbits-save";

/** The parts of the save that tests read or change. The rest stays as the game wrote it. */
type Save = {
  coins: number;
  plots: { plant: string | null; plantedAt: number | null; readyAt: number | null }[];
  inventory: Record<string, { seeds: number; stems: number }>;
  bouquets: { id: string; mine: boolean; price: number | null; soldAt: number | null; wrap: string; slots: (string | null)[] }[];
};

/** Collects browser errors and requests to other hosts, and opens the farm as a new player who knows the guide. */
export async function open(page: Page, { guideDone = true } = {}) {
  const problems: string[] = [];
  const { host } = new URL(test.info().project.use.baseURL!);
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => message.type() === "error" && problems.push(message.text()));
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (!["blob:", "data:"].includes(url.protocol) && url.host !== host) problems.push(`Request to ${url.href}`);
  });
  if (guideDone) await page.addInitScript(() => localStorage.setItem("petalbits-guide-done", "1"));
  await page.goto("/");
  await farmReady(page);
  return problems;
}

export const farmReady = (page: Page) => expect(page.locator("canvas[data-player]")).toBeVisible();

export const rawSave = (page: Page) => page.evaluate((key) => localStorage.getItem(key), SAVE);

export async function readSave(page: Page): Promise<Save> {
  if (await rawSave(page) === null) {
    // The game writes its save on the first action.
    await page.getByRole("button", { name: "Shop", exact: true }).click();
    await page.getByRole("button", { name: "Buy 1 Daisy" }).click();
    await page.getByRole("button", { name: "Close" }).click();
    await expect.poll(() => rawSave(page)).not.toBeNull();
  }
  return JSON.parse((await rawSave(page))!);
}

/** Replaces the save and opens the game again. */
export async function reloadWith(page: Page, save: string) {
  await page.evaluate(([key, text]) => localStorage.setItem(key, text), [SAVE, save]);
  await page.reload();
}

export async function changeSave(page: Page, change: (save: Save) => void) {
  const save = await readSave(page);
  change(save);
  await reloadWith(page, JSON.stringify(save));
  await farmReady(page);
}

export const position = async (page: Page) => {
  const [x, y] = (await page.locator("canvas[data-player]").getAttribute("data-player"))!.split(",").map(Number);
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
  const zoom = Math.max(2, Math.ceil(width / 640), Math.ceil(height / 448));
  const left = Math.min(Math.max(at.x - width / zoom / 2, 0), 640 - width / zoom);
  const top = Math.min(Math.max(at.y - height / zoom / 2, 0), 448 - height / zoom);
  await page.mouse.click((x - left) * zoom, (y - top) * zoom);
}

/** From the farm's front door along the road. */
export async function walkToTown(page: Page) {
  await walkTo(page, "y", 13 * 16);
  await page.keyboard.down("d");
  await expect(page.locator("canvas[data-player]")).toHaveAttribute("data-place", "town", { timeout: 20_000 });
  await page.keyboard.up("d");
}
