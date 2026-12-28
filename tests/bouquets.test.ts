import { expect, test } from "vitest";
import { buyerPrice } from "@/shared/game/bouquet-value";
import { BOUQUET_XP_PER_STEM, PLANTS } from "@/shared/game/catalog";
import { SLOTS, spritesOf } from "@/shared/scene/manifest";
import { DEFAULT_AVATAR, isGreenerySlot } from "@/shared/scene/scene";
import { newGuest } from "./guest";
import { sql } from "./local-db";

/** A guest with stems of every plant. */
async function florist(stems = 20) {
  const guest = await newGuest();
  sql(`insert into public.inventory (owner, plant, stems) select '${guest.id}', id, ${stems} from public.plants`);
  return guest;
}

const none = null;
const SMALL = ["fern", none, none, none, "daisy", "daisy", "waxflower", none, none, none, none, none, none, none];

test("the database agrees with the sprites about places, plants and wraps", async () => {
  expect(SLOTS.map((_, i) => isGreenerySlot(i))).toEqual(SLOTS.map((_, i) => i < 4));
  for (const [id, plant] of Object.entries(PLANTS)) {
    expect(spritesOf(plant.type).map((sprite) => sprite.id), id).toContain(id);
  }
  const { act } = await florist();
  for (const wrap of spritesOf("wrap")) await act("make_bouquet", { paper: wrap.id, places: SMALL });
});

test("a bouquet uses stems, gives XP and sells for the price shown", async () => {
  const { act, call } = await florist();
  let farm = await act("make_bouquet", { paper: "kraft", places: SMALL });
  expect(farm.xp).toBe(4 * BOUQUET_XP_PER_STEM);
  expect(farm.inventory).toMatchObject({ fern: { stems: 19 }, daisy: { stems: 18 }, waxflower: { stems: 19 }, rose: { stems: 20 } });
  expect(farm.bouquets).toEqual([{ id: expect.any(String), wrap: "kraft", slots: SMALL, mine: true }]);

  const [{ id }] = farm.bouquets;
  const before = farm.coins;
  // Twenty sales at once pay once.
  const tries = await Promise.all(Array.from({ length: 20 }, () => call("sell_bouquet", { bouquet_id: id })));
  expect(tries.filter((t) => !t.error)).toHaveLength(1);
  farm = await act("farm_state");
  expect(farm.coins).toBe(before + buyerPrice(SMALL)); // 78 with prices of today, from 52 in stems.
  expect(farm.bouquets).toEqual([]);

  // Every plant and an odd total, which rounds down.
  const large = ["fern", "eucalyptus", "fern", "fern", "daisy", "babys-breath", "tulip", "waxflower", "sunflower", "carnation",
    "lavender", "rose", "lily", "hydrangea"];
  farm = await act("make_bouquet", { paper: "pink-paper", places: large });
  const coins = farm.coins;
  expect((await act("sell_bouquet", { bouquet_id: farm.bouquets[0].id })).coins).toBe(coins + buyerPrice(large));
});

test("wrong bouquets are refused and cost nothing", async () => {
  const { act, call } = await florist(2);
  const refuse = async (places: unknown, message: string, paper: string | null = "kraft") =>
    expect((await call("make_bouquet", { paper, places })).error?.message).toBe(message);
  const at = (changes: Record<number, string | null>) => SMALL.map((plant, i) => (i in changes ? changes[i] : plant));

  await refuse(SMALL, "That wrapping does not exist", "gold");
  await refuse(SMALL, "That wrapping does not exist", null);
  for (const places of [null, [], SMALL.slice(1), [...SMALL, "daisy"], [SMALL, SMALL]]) {
    await refuse(places, "This bouquet has the wrong size");
  }
  await refuse(at({ 0: "daisy" }), "A flower is in the wrong place");
  await refuse(at({ 7: "fern" }), "A flower is in the wrong place");
  await refuse(at({ 7: "orchid" }), "A flower is in the wrong place");
  await refuse(at({ 1: "fern", 6: null }), "A bouquet needs at least 3 flowers or fillers");
  await refuse(at({ 7: "daisy" }), "You do not have enough stems for this bouquet");
  const farm = await act("farm_state");
  expect(farm).toMatchObject({ xp: 0, bouquets: [] });
  expect(Object.values(farm.inventory).every((item) => item.stems === 2)).toBe(true);
});

test("only the maker can sell a bouquet", async () => {
  const maker = await florist();
  const other = await newGuest();
  const { bouquets: [{ id }] } = await maker.act("make_bouquet", { paper: "kraft", places: SMALL });
  const refused = "You can only sell bouquets you made and still have";
  expect((await other.call("sell_bouquet", { bouquet_id: id })).error?.message).toBe(refused);

  sql(`update public.bouquets set owner = '${other.id}' where id = '${id}'`); // As a gift will do.
  expect((await other.act("farm_state")).bouquets).toMatchObject([{ id, mine: false }]);
  expect((await other.call("sell_bouquet", { bouquet_id: id })).error?.message).toBe(refused);
  expect((await maker.call("sell_bouquet", { bouquet_id: id })).error?.message).toBe(refused);
});

test("a player keeps at most 24 bouquets", async () => {
  const { id, act, call } = await florist(60);
  sql(`insert into public.bouquets (maker, owner, wrap, slots)
       select '${id}', '${id}', 'kraft', array_fill('daisy'::text, array[14]) from generate_series(1, 23)`);
  expect((await act("make_bouquet", { paper: "kraft", places: SMALL })).bouquets).toHaveLength(24);
  expect((await call("make_bouquet", { paper: "kraft", places: SMALL })).error?.message).toBe("You can keep 24 bouquets. Sell one first");
});

test("a look is saved, and junk is refused", async () => {
  const { act, call } = await newGuest();
  expect((await act("farm_state")).avatar).toBeNull();
  const look = { ...DEFAULT_AVATAR, hair: "curly" };
  expect((await act("save_avatar", { look })).avatar).toEqual(look);
  for (const junk of [null, "text", [1], { big: "x".repeat(600) }]) {
    expect((await call("save_avatar", { look: junk })).error?.message).toBe("This look cannot be saved");
  }
});
