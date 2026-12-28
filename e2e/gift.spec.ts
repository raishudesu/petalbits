import { expect, test } from "@playwright/test";
import { sql } from "../tests/local-db";
import { open, playerId, tapMap } from "./open-farm";

const MAILBOX = { x: 12.5 * 16, y: 9 * 16 - 10 };
const SLOTS = "array['fern',null,null,null,'rose','rose','daisy',null,null,null,null,null,null,null]";

test("give a bouquet to a player and to somebody without an account", async ({ page, browser }, info) => {
  const shot = (name: string, of = page) => of.screenshot({ path: info.outputPath(`${name}.png`) });
  const problems = await open(page);
  const sender = await playerId(page);
  sql(`insert into public.bouquets (maker, owner, wrap, slots) select '${sender}', '${sender}', 'pink-paper', ${SLOTS} from generate_series(1, 2)`);

  // The friend picks a name at their mailbox.
  const friend = await (await browser.newContext({ viewport: page.viewportSize() })).newPage();
  const friendProblems = await open(friend);
  await tapMap(friend, MAILBOX.x, MAILBOX.y);
  const mailbox = friend.getByRole("dialog", { name: "Mailbox" });
  await mailbox.getByLabel("First word").selectOption("Honey");
  await mailbox.getByLabel("Second word").selectOption("Otter");
  await mailbox.getByRole("button", { name: "Keep this name" }).click();
  const name = await mailbox.locator("strong").innerText();
  expect(name).toMatch(/^Honey Otter( \d+)?$/);

  await page.reload();
  await page.getByRole("button", { name: "Shop", exact: true }).click();
  await page.getByRole("button", { name: "Give" }).first().click();
  const give = page.getByRole("dialog", { name: "Give a bouquet" });
  await give.getByTitle("Lilac").click();
  await give.getByText("Happy birthday!").click();
  await give.getByLabel("Name of the player").fill("Nobody Here");
  await give.getByRole("button", { name: "Send to their mailbox" }).click();
  await expect(give.getByText("Nobody has this name")).toBeVisible();
  await shot("1-give");
  await give.getByLabel("Name of the player").fill(name);
  await give.getByRole("button", { name: "Send to their mailbox" }).click();
  await expect(give).toBeHidden();

  await friend.reload();
  await expect(friend.getByRole("status").filter({ hasText: "A gift waits in your mailbox!" })).toBeVisible();
  await friend.waitForTimeout(700);
  await shot("2-gift-waits", friend);
  await tapMap(friend, MAILBOX.x, MAILBOX.y);
  await mailbox.getByRole("button", { name: "Take it out" }).click();
  await friend.waitForTimeout(300);
  await shot("3-closed", friend);
  await mailbox.getByRole("button", { name: "Open your gift" }).click();
  await expect(mailbox.getByRole("heading", { name: "Happy birthday!" })).toBeVisible();
  await expect(mailbox.getByRole("img", { name: /pink paper: .*2 rose/ })).toBeVisible();
  await friend.waitForTimeout(1200);
  await shot("4-open", friend);
  await mailbox.getByRole("button", { name: "Back to the mailbox" }).click();
  await expect(mailbox.getByText("No gifts right now.")).toBeVisible();

  // The second bouquet becomes a link, and a visitor without an account opens it.
  await page.getByRole("button", { name: "Shop", exact: true }).click();
  await page.getByRole("button", { name: "Give" }).click();
  await give.getByText("Thank you!").click();
  await give.getByRole("button", { name: "Make a gift link" }).click();
  const url = await page.getByLabel("Gift link").inputValue();
  await shot("5-link");
  const visitor = await (await browser.newContext({ viewport: page.viewportSize() })).newPage();
  visitor.on("pageerror", (error) => problems.push(error.message));
  await visitor.goto(url);
  await expect(visitor).toHaveTitle("Someone sent you a bouquet");
  await expect(visitor.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await visitor.getByRole("button", { name: "Open your gift" }).click();
  await expect(visitor.getByRole("heading", { name: "Thank you!" })).toBeVisible();
  await visitor.waitForTimeout(1200);
  await shot("6-link-open", visitor);
  // Looking at a gift creates no account.
  expect(await visitor.evaluate(() => Object.keys(localStorage))).toEqual([]);
  for (const wrong of [crypto.randomUUID(), "nonsense"]) {
    expect((await visitor.goto(new URL(`/g/${wrong}`, url).href))!.status()).toBe(404);
  }
  // The browser reports the refused name, and nothing else.
  expect([...problems, ...friendProblems]).toEqual([expect.stringContaining("status of 400")]);
});
