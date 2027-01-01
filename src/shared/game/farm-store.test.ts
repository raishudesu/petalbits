import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { customerWait } from "./stall";

vi.mock("../sound", () => ({ play: vi.fn() }));

const KEY = "petalbits-save";
const NOW = Date.UTC(2027, 0, 15, 12);
const SLOTS = [null, null, null, null, "daisy", "daisy", "daisy", ...Array(7).fill(null)];
const bouquet = { id: "a", wrap: "kraft", slots: SLOTS, mine: true, price: null, soldAt: null };

let saved: Map<string, string>;
let setItem: (key: string, value: string) => void;

/** A tab that opens the game. Every call gives a new one with the same storage. */
async function openTab() {
  vi.resetModules();
  const store = await import("./farm-store");
  await store.openFarm();
  return store;
}
const stored = () => JSON.parse(saved.get(KEY)!);
async function put(change: object) {
  const { newSave } = await import("./farm-rules");
  saved.set(KEY, JSON.stringify({ ...newSave(), ...change }));
}

beforeEach(() => {
  saved = new Map();
  setItem = (key, value) => void saved.set(key, value);
  vi.useFakeTimers({ now: NOW });
  vi.stubGlobal("addEventListener", vi.fn());
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => setItem(key, value),
    removeItem: (key: string) => saved.delete(key),
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test("progress stays after a reload, and two tabs keep each other's progress", async () => {
  const one = await openTab();
  const two = await openTab();
  expect(await one.buySeeds("daisy", 2)).toBe(true);
  expect(one.getState().held).toBe("daisy");
  expect(await two.buySeeds("fern", 1)).toBe(true);
  expect(stored().inventory).toEqual({ daisy: { seeds: 2, stems: 0 }, fern: { seeds: 1, stems: 0 } });
  expect((await openTab()).getState().farm).toMatchObject({ coins: 16, freeSeedsLeft: 8 });
  vi.advanceTimersByTime(5000);
  expect(one.getState().farm!.inventory.fern?.seeds).toBe(1);
});

test("a save that cannot be read is never overwritten", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  await put({});
  const good = saved.get(KEY)!;
  for (const bad of ["{", "null", "{}", good.replace('"version":1', '"version":2'), good.replace('"coins":20', '"coins":-1')]) {
    saved.set(KEY, bad);
    const store = await openTab();
    expect(store.getState()).toMatchObject({ failed: true, farm: null });
    expect(await store.buyPlot()).toBe(false);
    vi.advanceTimersByTime(20_000);
    expect(saved.get(KEY)).toBe(bad);
  }
  const store = await openTab();
  saved.set(KEY, good);
  await store.openFarm(); // Try again.
  expect(store.getState()).toMatchObject({ failed: false, farm: { coins: 20 } });
});

test("an action that cannot be saved does not happen", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const store = await openTab();
  await store.buySeeds("fern", 1);
  const before = saved.get(KEY);
  setItem = () => {
    throw new DOMException("full", "QuotaExceededError");
  };
  expect(await store.buySeeds("fern", 1)).toBe(false);
  expect(store.getState().farm).toMatchObject({ coins: 16, inventory: { fern: { seeds: 1 } } });
  expect(store.getState().notice!.text).toBe("Could not save your farm. Try again.");
  expect(saved.get(KEY)).toBe(before);
});

test("a refused action changes nothing and says why", async () => {
  await put({ xp: 5 });
  const before = saved.get(KEY);
  const store = await openTab();
  expect(await store.buyPlot()).toBe(false);
  expect(store.getState().notice!.text).toBe("You need more coins");
  expect(saved.get(KEY)).toBe(before);
});

test("customers buy from the stall while the game is open and while it is closed", async () => {
  await put({ bouquets: [bouquet, { ...bouquet, id: "b" }] });
  const store = await openTab();
  await store.listBouquet("a", 15);
  await store.listBouquet("b", 45);
  vi.advanceTimersByTime(customerWait(SLOTS, 15) + 5000);
  expect(store.getState().farm!.bouquets.map(({ id }) => id)).toEqual(["b"]);
  expect(store.getState().notice!.text).toBe(
    "A customer bought a bouquet from your stall. 14 coins wait there. Level 2! New seeds: tulip");
  expect(stored()).toMatchObject({ stallCoins: 14, xp: 50 });

  vi.setSystemTime(NOW + customerWait(SLOTS, 45));
  const later = await openTab();
  expect(later.getState().notice!.text).toBe("Your stall in town earned 56 coins. Go and collect them.");
  await later.collectStallCoins();
  expect(stored()).toMatchObject({ coins: 76, stallCoins: 0, bouquets: [] });
});

test("the player buys a bouquet from a stall in town once", async () => {
  await put({ coins: 100_000 });
  const store = await openTab();
  store.loadTown();
  const [{ name, bouquets: [wanted] }] = store.getState().town!;
  expect(await store.buyBouquet(wanted.id, wanted.price, name)).toBe(true);
  expect(stored()).toMatchObject({ coins: 100_000 - wanted.price, bouquets: [{ id: wanted.id, mine: false }] });
  expect(store.getState().town![0].bouquets).not.toContain(wanted);
  expect(await store.buyBouquet(wanted.id, wanted.price, name)).toBe(false);
  expect(stored().bouquets).toHaveLength(1);
  expect(await store.discardBouquet(wanted.id)).toBe(true);
  expect(stored().bouquets).toEqual([]);
});

test("an exported farm opens in another browser, and a wrong file is refused", async () => {
  await put({ coins: 777, bouquets: [bouquet] });
  const text = (await openTab()).exportSave()!;
  const farm = stored();
  saved.clear();
  const other = await openTab();
  for (const bad of ["", "{}", "null", "[1]", text.replace('"coins":777', '"coins":-1')]) expect(other.parseSave(bad)).toBeNull();
  expect(other.importSave(other.parseSave(text)!)).toBe(true);
  expect(stored()).toEqual(farm);
  expect((await openTab()).getState().farm!.coins).toBe(777);
});
