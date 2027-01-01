import { expect, test } from "@playwright/test";
import { farmReady, open } from "./open-farm";

test("the guide welcomes a new player, and is gone after the last step", async ({ page }, info) => {
  const problems = await open(page, { guideDone: false });
  const guide = page.getByRole("dialog", { name: "How to play" });
  const button = page.getByRole("button", { name: "How to play" });
  await expect(guide.getByText("Welcome to Petalbits!")).toBeVisible();

  // Closing it early keeps a button to open it again.
  await guide.getByRole("button", { name: "Close" }).click();
  await expect(guide).toBeHidden();
  await page.screenshot({ path: info.outputPath("closed.png") });
  await button.click();

  for (const [i, title] of ["Welcome", "Walk around", "Choose your look", "Grow flowers", "Make bouquets", "Earn coins"].entries()) {
    await expect(guide.getByRole("heading", { level: 3 })).toContainText(title);
    await page.waitForTimeout(200); // The flower loads.
    await page.screenshot({ path: info.outputPath(`step-${i + 1}.png`) });
    if (i < 5) await guide.getByRole("button", { name: "Next" }).click();
  }
  await guide.getByRole("button", { name: "Start playing" }).click();
  await expect(guide).toBeHidden();
  await expect(button).toHaveCount(0);

  await page.reload();
  await farmReady(page);
  await expect(guide).toBeHidden();
  await expect(button).toHaveCount(0);
  expect(problems).toEqual([]);
});
