import { createClient } from "@supabase/supabase-js";
import { expect, test } from "vitest";
import { GREETINGS } from "@/shared/game/gifts";
import { BACKGROUNDS } from "@/shared/scene/scene";
import { florist, newGuest, SMALL } from "./guest";
import { sql } from "./local-db";

type Player = Awaited<ReturnType<typeof newGuest>>;

const makeBouquet = async (who: Player) =>
  (await who.act("make_bouquet", { paper: "kraft", places: SMALL })).bouquets.find((b) => b.mine && b.price === null)!.id;

const named = async (who: Player) =>
  ({ ...who, name: (await who.act("choose_name", { first_choice: "Misty", second_choice: "Wren" })).name! });

const card = { backdrop: "mint", message: "birthday" };
const visitor = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
  auth: { persistSession: false },
});

test("a gift goes to the mailbox and then to the player's bouquets", async () => {
  const from = await named(await florist());
  const to = await named(await newGuest());
  const id = await makeBouquet(from);
  const sent = await from.act("send_gift", { ...card, bouquet_id: id, recipient_name: ` ${to.name.toUpperCase()} ` });
  expect(sent).toMatchObject({ bouquets: [], links: [], mail: [] });

  const { mail } = await to.act("farm_state");
  expect(mail).toMatchObject([{ from: from.name, wrap: "kraft", slots: SMALL, background: "mint", greeting: "birthday" }]);
  // Nobody else can open it, and a mailbox gift is not a public link.
  expect((await from.call("open_gift", { gift_id: mail[0].id })).error?.message).toBe("This gift is no longer in your mailbox");
  expect((await visitor.rpc("gift_by_link", { gift_id: mail[0].id })).data).toBeNull();

  // Opening it many times at once gives one bouquet.
  const tries = await Promise.all(Array.from({ length: 6 }, () => to.call("open_gift", { gift_id: mail[0].id })));
  expect(tries.filter((t) => !t.error)).toHaveLength(1);
  const farm = await to.act("farm_state");
  expect(farm).toMatchObject({ mail: [], bouquets: [{ slots: SMALL, mine: false, price: null }] });

  // It can be given on, even back to the maker, but never sold.
  const [{ id: gifted }] = farm.bouquets;
  expect((await to.call("sell_bouquet", { bouquet_id: gifted })).error).not.toBeNull();
  await to.act("send_gift", { ...card, bouquet_id: gifted, recipient_name: from.name });
  const back = (await from.act("farm_state")).mail[0].id;
  const { bouquets: [returned] } = await from.act("open_gift", { gift_id: back });
  expect(returned.mine).toBe(false);
  expect((await from.call("list_bouquet", { bouquet_id: returned.id, asking: 52 })).error).not.toBeNull();
});

test("a link opens without an account and stays when the sender leaves", async () => {
  const from = await florist();
  const { links, bouquets } = await from.act("send_gift", { ...card, bouquet_id: await makeBouquet(from) });
  expect(bouquets).toEqual([]);
  const open = async () => (await visitor.rpc("gift_by_link", { gift_id: links[0].id })).data;
  expect(await open()).toEqual({
    id: links[0].id, from: null, avatar: null, wrap: "kraft", slots: SMALL, background: "mint", greeting: "birthday",
  });
  sql(`delete from auth.users where id = '${from.id}'`);
  expect(await open()).toMatchObject({ slots: SMALL });
});

test("visitors without an account reach nothing else", async () => {
  expect((await visitor.from("gifts").select()).error).not.toBeNull();
  for (const name of ["farm_state", "open_gift", "send_gift"]) {
    const args = { open_gift: { gift_id: crypto.randomUUID() }, send_gift: { ...card, bouquet_id: crypto.randomUUID() } }[name];
    expect((await visitor.rpc(name, args)).error).not.toBeNull();
  }
});

test("the database knows every greeting and background, and nothing else", async () => {
  const from = await florist(40);
  for (const [i, { id: message }] of GREETINGS.entries()) {
    const backdrop = BACKGROUNDS[i % BACKGROUNDS.length].id;
    await from.act("send_gift", { bouquet_id: await makeBouquet(from), backdrop, message });
  }
  const bouquet_id = await makeBouquet(from);
  expect((await from.call("send_gift", { ...card, bouquet_id, message: "rude words" })).error).not.toBeNull();
  expect((await from.call("send_gift", { ...card, bouquet_id, backdrop: "#000" })).error).not.toBeNull();
  expect((await from.act("farm_state")).bouquets).toMatchObject([{ id: bouquet_id }]); // Refused gifts cost nothing.
});

test("gift rules hold", async () => {
  const from = await named(await florist(60));
  const to = await named(await newGuest());
  const bouquet_id = await makeBouquet(from);
  const send = async (recipient_name: string | null, id = bouquet_id) =>
    (await from.call("send_gift", { ...card, bouquet_id: id, recipient_name })).error?.message;
  expect(await send("Nobody Here")).toBe("Nobody has this name. Check the spelling and the number");
  expect(await send(from.name)).toBe("This is your own name");
  const notYours = "You can only give bouquets you have and that are not on your stall";
  expect(await send(null, crypto.randomUUID())).toBe(notYours);
  await from.act("list_bouquet", { bouquet_id, asking: 52 });
  expect(await send(to.name)).toBe(notYours);
  await from.act("unlist_bouquet", { bouquet_id });

  sql(`insert into public.gifts (recipient, is_link, wrap, slots, background, greeting)
       select '${to.id}', false, wrap, slots, 'mint', 'love' from public.bouquets, generate_series(1, 50) where id = '${bouquet_id}'`);
  expect(await send(to.name)).toBe("Their mailbox is full. Try again later");

  sql(`insert into public.bouquets (owner, wrap, slots, passed_on)
       select '${to.id}', wrap, slots, true from public.bouquets, generate_series(1, 24) where id = '${bouquet_id}'`);
  const { mail } = await to.act("farm_state");
  expect((await to.call("open_gift", { gift_id: mail[0].id })).error?.message).toBe("You can keep 24 bouquets. Sell or give one first");
  expect((await to.act("farm_state")).mail).toHaveLength(50); // The gift waits.
});

test("two players sending each other gifts at once both succeed", async () => {
  const [a, b] = await Promise.all([named(await florist()), named(await florist())]);
  for (let round = 0; round < 3; round++) {
    const [x, y] = await Promise.all([makeBouquet(a), makeBouquet(b)]);
    const tries = await Promise.all([
      a.call("send_gift", { ...card, bouquet_id: x, recipient_name: b.name }),
      b.call("send_gift", { ...card, bouquet_id: y, recipient_name: a.name }),
    ]);
    expect(tries.map((t) => t.error?.message)).toEqual([undefined, undefined]);
  }
});
