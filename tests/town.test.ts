import { expect, test } from "vitest";
import { FIRST_DAILY_STALL_SALE_XP, STARTING_COINS } from "@/shared/game/catalog";
import { FIRST_WORDS, SECOND_WORDS } from "@/shared/game/names";
import { afterFee, priceRange, STALL_SLOTS } from "@/shared/game/stall";
import { florist, newGuest, SMALL } from "./guest";
import { sql } from "./local-db";

type Stall = { name: string; bouquets: { id: string; price: number }[] };

/** A named player with bouquets on their stall. */
async function seller(prices: number[]) {
  const guest = await florist();
  const { name } = await guest.act("choose_name", { first_choice: "Rosy", second_choice: "Meadow" });
  const ids: string[] = [];
  for (const asking of prices) {
    const id = (await guest.act("make_bouquet", { paper: "kraft", places: SMALL })).bouquets.find((b) => b.price === null)!.id;
    await guest.act("list_bouquet", { bouquet_id: id, asking });
    ids.push(id);
  }
  return { ...guest, name: name!, ids };
}

async function buyer(coins = 1000) {
  const guest = await newGuest();
  sql(`update public.profiles set coins = ${coins} where id = '${guest.id}'`);
  return guest;
}

test("the database and the browser use the same words for names", async () => {
  const { client } = await newGuest();
  const { data } = await client.from("name_words").select().order("word");
  const words = (place: number) => data!.filter((row) => row.place === place).map((row) => row.word);
  expect(words(1)).toEqual([...FIRST_WORDS]);
  expect(words(2)).toEqual([...SECOND_WORDS]);
});

test("names come from the lists, are unique and stay", async () => {
  const players = await Promise.all(Array.from({ length: 5 }, newGuest));
  const farms = await Promise.all(players.map((p) => p.act("choose_name", { first_choice: "Cozy", second_choice: "Otter" })));
  expect(new Set(farms.map((farm) => farm.name)).size).toBe(5);
  for (const farm of farms) expect(farm.name).toMatch(/^Cozy Otter( \d+)?$/);

  const again = await players[0].call("choose_name", { first_choice: "Wild", second_choice: "Fox" });
  expect(again.error?.message).toBe("You already have a name");
  const { call } = await newGuest();
  for (const [first_choice, second_choice] of [["Rude", "Fox"], ["Fox", "Wild"], [null, "Fox"], ["Wild", null]]) {
    expect((await call("choose_name", { first_choice, second_choice })).error?.message).toBe("Choose both words from the lists");
  }
});

test("a player sells a bouquet to another player", async () => {
  const from = await seller([100]);
  const to = await buyer();
  const [id] = from.ids;
  const { data } = await to.call("town_stalls", { wanted: ` ${from.name.toLowerCase()} ` });
  const stalls = data as Stall[];
  expect(stalls[0]).toMatchObject({ name: from.name, bouquets: [{ id, price: 100 }] });
  expect(Object.keys(stalls[0]).sort()).toEqual(["avatar", "bouquets", "name"]); // Nothing private.

  const xp = (await from.act("farm_state")).xp;
  const bought = await to.act("buy_bouquet", { bouquet_id: id, expected_price: 100 });
  expect(bought.coins).toBe(900);
  expect(bought.bouquets).toMatchObject([{ id, mine: false, price: null }]);

  let farm = await from.act("farm_state");
  expect(farm).toMatchObject({ coins: STARTING_COINS, stallCoins: afterFee(100), bouquets: [], xp: xp + FIRST_DAILY_STALL_SALE_XP });
  const collected = await Promise.all(Array.from({ length: 10 }, () => from.call("collect_stall_coins")));
  expect(collected.every((c) => !c.error)).toBe(true);
  farm = await from.act("farm_state");
  expect(farm).toMatchObject({ coins: STARTING_COINS + afterFee(100), stallCoins: 0 });

  // Bought bouquets are never sold again, not even by the maker who gets one back.
  const refused = "You can only sell bouquets you made and still have";
  await to.act("choose_name", { first_choice: "Wild", second_choice: "Fox" });
  expect((await to.call("sell_bouquet", { bouquet_id: id })).error?.message).toBe(refused);
  expect((await to.call("list_bouquet", { bouquet_id: id, asking: 100 })).error?.message).toBe(refused);
  sql(`update public.bouquets set owner = '${from.id}' where id = '${id}'`);
  expect((await from.call("sell_bouquet", { bouquet_id: id })).error?.message).toBe(refused);
  expect((await from.call("list_bouquet", { bouquet_id: id, asking: 100 })).error?.message).toBe(refused);
});

test("a bought bouquet stays when its maker deletes the account", async () => {
  const from = await seller([100, 52]);
  const to = await buyer();
  await to.act("buy_bouquet", { bouquet_id: from.ids[0], expected_price: 100 });
  sql(`delete from auth.users where id = '${from.id}'`);
  expect((await to.act("farm_state")).bouquets).toMatchObject([{ id: from.ids[0], mine: false }]);
  expect((await to.call("buy_bouquet", { bouquet_id: from.ids[1], expected_price: 52 })).error?.message)
    .toBe("Somebody else just bought this bouquet");
});

test("only the first sale of a day gives XP", async () => {
  const from = await seller([52, 52]);
  const to = await buyer();
  const { xp } = await from.act("farm_state");
  for (const id of from.ids) await to.act("buy_bouquet", { bouquet_id: id, expected_price: 52 });
  expect((await from.act("farm_state")).xp).toBe(xp + FIRST_DAILY_STALL_SALE_XP);
});

test("stall rules hold", async () => {
  const from = await seller([52, 100, 156]);
  const to = await buyer(60);
  const make = async () =>
    (await from.act("make_bouquet", { paper: "kraft", places: SMALL })).bouquets.find((b) => b.price === null)!.id;
  const extra = await make();
  const { min, max } = priceRange(SMALL);
  for (const asking of [min - 1, max + 1, 0, -5, null]) {
    expect((await from.call("list_bouquet", { bouquet_id: extra, asking })).error?.message)
      .toBe(`The price must be between ${min} and ${max}`);
  }
  await from.act("list_bouquet", { bouquet_id: extra, asking: min });
  const fifth = await make();
  expect((await from.call("list_bouquet", { bouquet_id: fifth, asking: min })).error?.message).toBe(`Your stall holds ${STALL_SLOTS} bouquets`);

  const buy = async (who: { call: typeof to.call }, bouquet_id: string, expected_price: number | null) =>
    (await who.call("buy_bouquet", { bouquet_id, expected_price })).error?.message;
  expect(await buy(from, from.ids[0], 52)).toBe("This is your own stall");
  expect(await buy(to, from.ids[0], 1)).toBe("This bouquet was sold or has a new price");
  expect(await buy(to, from.ids[0], null)).toBe("This bouquet was sold or has a new price");
  expect(await buy(to, from.ids[1], 100)).toBe("You need more coins");
  expect(await buy(to, fifth, 52)).toBe("Somebody else just bought this bouquet"); // Never listed.
  // The failed attempts moved nothing.
  expect((await to.act("farm_state"))).toMatchObject({ coins: 60, bouquets: [] });

  expect((await from.call("sell_bouquet", { bouquet_id: extra })).error).not.toBeNull(); // Still on the stall.
  expect((await to.call("unlist_bouquet", { bouquet_id: extra })).error?.message).toBe("This bouquet is no longer on your stall");
  await from.act("unlist_bouquet", { bouquet_id: extra });
  await from.act("sell_bouquet", { bouquet_id: extra });

  const nameless = await florist();
  const { bouquets: [{ id }] } = await nameless.act("make_bouquet", { paper: "kraft", places: SMALL });
  expect((await nameless.call("list_bouquet", { bouquet_id: id, asking: min })).error?.message).toBe("Choose a name for your stall first");
});

test("many buyers at once: one gets the bouquet", async () => {
  const from = await seller([100]);
  const buyers = await Promise.all(Array.from({ length: 8 }, () => buyer()));
  const tries = await Promise.all(buyers.map((b) => b.call("buy_bouquet", { bouquet_id: from.ids[0], expected_price: 100 })));
  expect(tries.filter((t) => !t.error)).toHaveLength(1);
  const farms = await Promise.all(buyers.map((b) => b.act("farm_state")));
  expect(farms.reduce((sum, farm) => sum + farm.coins, 0)).toBe(8 * 1000 - 100);
  expect((await from.act("farm_state")).stallCoins).toBe(95);
});

test("two players buying from each other at once both succeed", async () => {
  for (let round = 0; round < 3; round++) {
    const [a, b] = await Promise.all([seller([52, 52, 52, 52]), seller([52, 52, 52, 52])]);
    sql(`update public.profiles set coins = 1000 where id in ('${a.id}', '${b.id}')`);
    const tries = await Promise.all(a.ids.flatMap((id, i) => [
      b.call("buy_bouquet", { bouquet_id: id, expected_price: 52 }),
      a.call("buy_bouquet", { bouquet_id: b.ids[i], expected_price: 52 }),
    ]));
    expect(tries.map((t) => t.error?.message)).toEqual(Array(8).fill(undefined));
  }
});
