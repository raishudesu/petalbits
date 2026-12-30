import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { changeSave, open, readSave } from "./open-farm";

const LILAC = [0xf3, 0xec, 0xff];
const BOUQUET = {
  id: "5b0c7f3e-2f0f-4a53-9d0b-6f1f6f0a7c11", mine: true, price: null, soldAt: null, wrap: "pink-paper",
  slots: ["fern", null, null, null, "rose", "rose", "daisy", null, null, null, null, null, null, null],
};

test("save a bouquet as a marked picture, then throw it away", async ({ page }, info) => {
  const shot = (name: string) => page.screenshot({ path: info.outputPath(`${name}.png`) });
  const problems = await open(page);
  await changeSave(page, (save) => { save.bouquets = [BOUQUET]; });
  await page.getByRole("button", { name: "Shop", exact: true }).click();
  await page.getByRole("button", { name: "Save picture" }).click();
  const panel = page.getByRole("dialog", { name: "Save as picture" });
  await expect(panel.getByRole("img", { name: /pink paper: .*2 rose/ })).toBeVisible();
  await panel.getByTitle("Lilac").click();
  const preview = panel.locator("canvas");
  await expect.poll(() => preview.evaluate((canvas: HTMLCanvasElement) =>
    [...canvas.getContext("2d")!.getImageData(0, 0, 1, 1).data.slice(0, 3)])).toEqual(LILAC);
  await shot("1-panel");

  const download = page.waitForEvent("download");
  await panel.getByRole("button", { name: "Save as PNG" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("petalbits-bouquet.png");
  const path = info.outputPath("2-picture.png");
  await file.saveAs(path);
  const png = await readFile(path);
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1280, 1600]);

  // The watermark is in the file, and not in the preview.
  const look = await preview.evaluate(async (canvas: HTMLCanvasElement, base64) => {
    const image = new Image();
    image.src = `data:image/png;base64,${base64}`;
    await image.decode();
    const read = (source: CanvasImageSource) => {
      const small = document.createElement("canvas");
      small.width = 160;
      small.height = 200;
      const ctx = small.getContext("2d")!;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(source, 0, 0, 160, 200);
      // The last letters of the watermark. The rest may lie over the character.
      const { data } = ctx.getImageData(127, 191, 29, 5);
      const ink = data.filter((_, i) => i % 4 === 0 && data[i] === 0x1c && data[i + 1] === 0x14 && data[i + 2] === 0x20).length;
      return { ink, corner: [...ctx.getImageData(0, 0, 1, 1).data.slice(0, 3)] };
    };
    return { file: read(image), preview: read(canvas) };
  }, png.toString("base64"));
  expect(look.file.corner).toEqual(LILAC);
  expect(look.preview.ink).toBe(0);
  expect(look.file.ink).toBeGreaterThan(50);

  // Saving a picture keeps the bouquet.
  expect((await readSave(page)).bouquets).toMatchObject([{ id: BOUQUET.id }]);

  const throwAway = panel.getByRole("button", { name: "Throw away", exact: true });
  const confirm = panel.getByRole("button", { name: "Yes, throw it away" });
  await throwAway.click();
  await shot("3-throw-away");
  await panel.getByRole("button", { name: "Keep it" }).click();
  await expect(confirm).toBeHidden();
  expect((await readSave(page)).bouquets).toHaveLength(1);
  await throwAway.click();
  await confirm.click();
  await expect(panel).toBeHidden();
  expect((await readSave(page)).bouquets).toEqual([]);
  expect(problems).toEqual([]);
});
