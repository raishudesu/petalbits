import { expect, test } from "vitest";
import { ITEM_PRICES } from "@/shared/game/wardrobe";
import { findSprite, type SpriteType } from "@/shared/scene/manifest";
import { DEFAULT_AVATAR, DEFAULT_BOUQUET } from "@/shared/scene/scene";
import { florist, newGuest, SMALL } from "./guest";
import { sql } from "./local-db";

async function rich(coins: number) {
  const guest = await florist();
  sql(`update public.profiles set coins = ${coins} where id = '${guest.id}'`);
  return guest;
}

test("the database and the browser agree about prices, and every item exists", async () => {
  const { data } = await (await newGuest()).client.from("items").select();
  expect(Object.fromEntries(data!.map(({ id, price }) => [id, price]))).toEqual(ITEM_PRICES);
  for (const item of Object.keys(ITEM_PRICES)) {
    const [type, id] = item.split(":");
    expect(findSprite(type as SpriteType, id), item).toBeDefined();
  }
  // What new players start with is free.
  for (const free of [`outfit:${DEFAULT_AVATAR.outfit}`, `wrap:${DEFAULT_BOUQUET.wrap}`]) expect(ITEM_PRICES).not.toHaveProperty(free);
});

test("clothes and wraps work only after buying them", async () => {
  const { act, call } = await rich(400);
  const look = { ...DEFAULT_AVATAR, hat: "straw-hat" };
  expect((await call("save_avatar", { look })).error?.message).toBe("Buy everything you want to wear first");
  expect((await call("make_bouquet", { paper: "pink-paper", places: SMALL })).error?.message).toBe("Buy this wrapping first");

  const farm = await act("buy_items", { wanted: ["hat:straw-hat", "wrap:pink-paper"], expected_price: 370 });
  expect(farm).toMatchObject({ coins: 30, wardrobe: ["hat:straw-hat", "wrap:pink-paper"] });
  expect((await act("save_avatar", { look })).avatar).toEqual(look);
  await act("make_bouquet", { paper: "pink-paper", places: SMALL });
  await act("save_avatar", { look: DEFAULT_AVATAR }); // Free things need no purchase.
});

test("a refused purchase costs nothing, and buying twice pays once", async () => {
  const { act, call } = await rich(300);
  const buy = async (wanted: string[] | null, expected_price: number | null) => (await call("buy_items", { wanted, expected_price })).error?.message;
  expect(await buy(["hat:crown"], 5000)).toBe("You need more coins");
  expect(await buy(["hat:cap"], 1)).toBe("The price has changed. Open the menu again");
  expect(await buy(["hat:cap"], null)).toBe("The price has changed. Open the menu again");
  expect(await buy(["hat:halo"], 0)).toBe("You already own this");
  expect(await buy(null, 0)).toBe("You already own this");
  expect(await act("farm_state")).toMatchObject({ coins: 300, wardrobe: [] });

  const tries = await Promise.all(Array.from({ length: 10 }, () => buy(["hat:cap", "hat:cap"], 120)));
  expect(tries.filter((message) => message === undefined)).toHaveLength(1);
  expect(await act("farm_state")).toMatchObject({ coins: 180, wardrobe: ["hat:cap"] });
});
