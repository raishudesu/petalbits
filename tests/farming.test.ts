import { createClient } from "@supabase/supabase-js";
import { expect, test } from "vitest";
import { FREE_SEEDS_A_DAY, LEVEL_XP, PLANTS, PLOT_PRICES, STARTING_COINS, STARTING_PLOTS, WATERING_CUT } from "@/shared/game/catalog";
import { newGuest } from "./guest";
import { finishGrowing, sql } from "./local-db";

test("the database and the browser use the same game numbers", async () => {
  const { client } = await newGuest();
  const plants = await client.from("plants").select().order("level");
  expect(Object.fromEntries(plants.data!.map((p) => [p.id, p]))).toEqual(Object.fromEntries(
    Object.entries(PLANTS).map(([id, p]) => [id, {
      id, type: p.type, level: p.level, seed_price: p.seedPrice, sell_price: p.sellPrice, grow_minutes: p.growMinutes, harvest_xp: p.harvestXp,
    }])));
  const levels = await client.from("levels").select().order("level");
  expect(levels.data!.map((l) => l.xp)).toEqual([...LEVEL_XP]);
  const plots = await client.from("plot_prices").select().order("number");
  expect(plots.data!.map((p) => p.price)).toEqual([...PLOT_PRICES]);
  expect(plots.data![0].number).toBe(STARTING_PLOTS + 1);
});

test("a new guest can grow, sell and level up", async () => {
  const { act, call, id } = await newGuest();
  let farm = await act("farm_state");
  expect(farm).toMatchObject({ coins: STARTING_COINS, xp: 0, inventory: {} });
  expect(farm.plots).toHaveLength(STARTING_PLOTS);

  farm = await act("buy_seeds", { plant_id: "fern", quantity: 5 });
  expect(farm.coins).toBe(0);
  farm = await act("plant_seed", { plot: 1, plant_id: "fern" });
  expect(farm.inventory.fern).toEqual({ seeds: 4, stems: 0 });
  const planted = farm.plots[0];
  expect(planted.readyAt! - planted.plantedAt!).toBeCloseTo(PLANTS.fern.growMinutes * 60_000, -1);

  // Watering cuts the remaining time, once.
  farm = await act("water_plot", { plot: 1 });
  const left = farm.plots[0].readyAt! - farm.now;
  expect(Math.abs(left - PLANTS.fern.growMinutes * 60_000 * (1 - WATERING_CUT))).toBeLessThan(2000);
  expect((await call("water_plot", { plot: 1 })).error?.message).toBe("This plot needs no water");

  expect((await call("harvest_plot", { plot: 1 })).error?.message).toBe("This plot is not ready");
  expect((await call("plant_seed", { plot: 1, plant_id: "fern" })).error?.message).toBe("This plot is not free");
  finishGrowing(id);
  farm = await act("harvest_plot", { plot: 1 });
  expect(farm).toMatchObject({ xp: PLANTS.fern.harvestXp, inventory: { fern: { seeds: 4, stems: 1 } } });
  expect(farm.plots[0]).toMatchObject({ plant: null, readyAt: null, watered: false });
  farm = await act("sell_stems", { plant_id: "fern", quantity: 1 });
  expect(farm.coins).toBe(PLANTS.fern.sellPrice);

  // The ledger explains every coin.
  expect(sql(`select sum(amount) + ${STARTING_COINS} from public.coin_ledger where owner = '${id}'`)).toBe(String(farm.coins));

  expect((await call("buy_seeds", { plant_id: "tulip", quantity: 1 })).error?.message).toBe("This seed unlocks at level 2");
  sql(`update public.profiles set xp = ${LEVEL_XP[1]} where id = '${id}'`);
  farm = await act("buy_seeds", { plant_id: "tulip", quantity: 1 });
  expect(farm.inventory.tulip?.seeds).toBe(1);
});

test("daisy seeds are free, so a player without coins can start again", async () => {
  const { act, id } = await newGuest();
  sql(`update public.profiles set coins = 0 where id = '${id}'`);
  expect((await act("buy_seeds", { plant_id: "daisy", quantity: 5 })).inventory.daisy?.seeds).toBe(5);
});

test("plots are bought in order, up to 24", async () => {
  const { act, call, id } = await newGuest();
  expect((await call("buy_plot")).error?.message).toBe("You need more coins");
  sql(`update public.profiles set coins = 50000 where id = '${id}'`);
  let farm = await act("buy_plot");
  expect(farm.coins).toBe(50000 - PLOT_PRICES[0]);
  for (let i = 1; i < PLOT_PRICES.length; i++) farm = await act("buy_plot");
  expect(farm.plots).toHaveLength(24);
  expect((await call("buy_plot")).error?.message).toBe("You own every plot");
});

test("cheating does not work", async () => {
  const { client, act, call, id } = await newGuest();
  const other = await newGuest();

  // No direct access to player data, not even to read it.
  for (const table of ["profiles", "plots", "inventory", "coin_ledger", "bouquets"]) {
    expect((await client.from(table).select()).error?.code, table).toBe("42501");
  }
  expect((await client.from("profiles").update({ coins: 9999 }).eq("id", id)).error?.code).toBe("42501");
  expect((await client.from("plants").update({ seed_price: 0 }).eq("id", "peony")).error?.code).toBe("42501");
  expect((await client.schema("private").rpc("add_coins", { player_id: id, amount: 999, reason: "x" })).error).not.toBeNull();

  for (const quantity of [0, -5, 1000, null]) {
    expect((await call("buy_seeds", { plant_id: "daisy", quantity })).error?.message).toBe("Choose between 1 and 999");
    expect((await call("sell_stems", { plant_id: "daisy", quantity })).error?.message).toBe("Choose between 1 and 999");
  }
  expect((await call("buy_seeds", { plant_id: "fern", quantity: 6 })).error?.message).toBe("You need more coins");
  expect((await call("buy_seeds", { plant_id: "orchid", quantity: 1 })).error?.message).toBe("That seed does not exist");
  expect((await call("sell_stems", { plant_id: "daisy", quantity: 1 })).error?.message).toBe("You do not have that many stems");
  // A failed planting gives the seed back.
  await act("buy_seeds", { plant_id: "daisy", quantity: 1 });
  expect((await call("plant_seed", { plot: 7, plant_id: "daisy" })).error?.message).toBe("This plot is not free");
  expect((await act("farm_state")).inventory.daisy?.seeds).toBe(1);

  // Twenty harvests at once pay once.
  await act("plant_seed", { plot: 1, plant_id: "daisy" });
  finishGrowing(id);
  const tries = await Promise.all(Array.from({ length: 20 }, () => call("harvest_plot", { plot: 1 })));
  expect(tries.filter((t) => !t.error)).toHaveLength(1);
  expect((await act("farm_state")).inventory.daisy?.stems).toBe(1);

  // Nothing here touched the other player.
  expect(await other.act("farm_state")).toMatchObject({ coins: STARTING_COINS, xp: 0, inventory: {} });

  const visitor = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
  expect((await visitor.rpc("farm_state")).error?.code).toBe("42501");
});

test("free seeds have a daily limit", async () => {
  const { act, call, id } = await newGuest();
  const take = (quantity: number) => call("buy_seeds", { plant_id: "daisy", quantity });
  expect((await act("farm_state")).freeSeedsLeft).toBe(FREE_SEEDS_A_DAY);
  expect((await take(FREE_SEEDS_A_DAY + 1)).error?.message).toBe(`You have ${FREE_SEEDS_A_DAY} free seeds left today`);

  // Requests at the same time cannot pass the limit together.
  const tries = await Promise.all(Array.from({ length: FREE_SEEDS_A_DAY + 5 }, () => take(1)));
  expect(tries.filter((t) => !t.error)).toHaveLength(FREE_SEEDS_A_DAY);
  expect(await act("farm_state")).toMatchObject({ freeSeedsLeft: 0, inventory: { daisy: { seeds: FREE_SEEDS_A_DAY } } });
  await act("buy_seeds", { plant_id: "fern", quantity: 1 }); // Paid seeds have no limit.

  sql(`update public.profiles set free_seeds_on = current_date - 1 where id = '${id}'`);
  expect((await act("buy_seeds", { plant_id: "daisy", quantity: 3 })).freeSeedsLeft).toBe(FREE_SEEDS_A_DAY - 3);
});

test("a growing plant can be removed, a ready one cannot", async () => {
  const { act, call, id } = await newGuest();
  const refused = async (plot: number) => (await call("remove_plant", { plot })).error?.message;
  await act("buy_seeds", { plant_id: "daisy", quantity: 2 });
  await act("plant_seed", { plot: 1, plant_id: "daisy" });
  await act("plant_seed", { plot: 2, plant_id: "daisy" });
  await act("water_plot", { plot: 1 });

  const farm = await act("remove_plant", { plot: 1 });
  expect(farm.plots[0]).toEqual({ number: 1, plant: null, plantedAt: null, readyAt: null, watered: false });
  expect(farm.plots[1].plant).toBe("daisy");
  expect(farm).toMatchObject({ xp: 0, inventory: { daisy: { seeds: 0, stems: 0 } } });
  expect(await refused(1)).toBe("Nothing grows here");
  expect(await refused(24)).toBe("Nothing grows here"); // Not bought yet.

  finishGrowing(id);
  expect(await refused(2)).toBe("This plant is ready. Harvest it instead");
  expect((await act("harvest_plot", { plot: 2 })).inventory.daisy?.stems).toBe(1);
});
