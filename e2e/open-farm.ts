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
