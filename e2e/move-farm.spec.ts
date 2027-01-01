import { expect, test } from "@playwright/test";
import { changeSave, farmReady, open, rawSave } from "./open-farm";

test("take the farm to another browser", async ({ page, browser }, info) => {
  const problems = await open(page);
  await changeSave(page, (save) => { save.coins = 4321; });
  await page.getByRole("button", { name: "Move farm" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export farm" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("petalbits-farm.json");
  const path = info.outputPath("petalbits-farm.json");
  await file.saveAs(path);

  const context = await browser.newContext(info.project.use);
  const other = await context.newPage();
  const otherProblems = await open(other);
  await other.screenshot({ path: info.outputPath("1-buttons.png") });
  await other.getByRole("button", { name: "Move farm" }).click();
  const input = other.getByLabel("Farm file");
  await input.setInputFiles({ name: "wrong.json", mimeType: "application/json", buffer: Buffer.from("{}") });
  await expect(other.getByText("This is not a Petalbits farm file.")).toBeVisible();

  await input.setInputFiles(path);
  await other.screenshot({ path: info.outputPath("2-confirm.png") });
  await other.getByRole("button", { name: "Keep my farm" }).click();
  expect(await rawSave(other)).toBeNull();

  const chooser = other.waitForEvent("filechooser");
  await other.getByRole("button", { name: "Import farm" }).click();
  await (await chooser).setFiles(path);
  await other.getByRole("button", { name: "Yes, replace it" }).click();
  await expect(other.getByTestId("coins")).toHaveText("4,321 coins");
  await farmReady(other);
  expect(JSON.parse((await rawSave(other))!)).toEqual(JSON.parse((await rawSave(page))!));
  expect([...problems, ...otherProblems]).toEqual([]);
  await context.close();
});
