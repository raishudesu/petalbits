import { useSyncExternalStore } from "react";
import { type Avatar, type Bouquet, DEFAULT_AVATAR } from "../scene/scene";
import { play, type Sound } from "../sound";
import { buyerPrice } from "./bouquet-value";
import { levelForXp, type PlantId, PLANTS } from "./catalog";
import * as rules from "./farm-rules";
import type { Farm, OwnedBouquet, Save } from "./farm-rules";
import { newId, type Stall, townStalls } from "./npc-stalls";
import { formatWait, nextTask } from "./plot";

export type { Farm, OwnedBouquet, Save, Stall };

/** The open menu. A stall is known by its keeper's name, a picture by the ID of the bouquet to save. */
export type OpenPanel = "shop" | "bouquet" | "avatar" | "guide" | "move-farm" | "my-stall" | { stall: string } | { picture: string } | { removePlant: number };

export type Place = "farm" | "town";

const WEATHERS = ["sunny", "rain", "snow"] as const;
export type Weather = (typeof WEATHERS)[number];

type State = {
  farm: Farm | null;
  avatar: Avatar;
  /** True when the save cannot be read. It stays as it is, so nothing is lost. */
  failed: boolean;
  /** Stalls in town. Null until the first visit. */
  town: Stall[] | null;
  panel: OpenPanel | null;
  place: Place;
  mapHidden: boolean;
  muted: boolean;
  /** True when the player has seen the whole guide. It never shows again. */
  guideDone: boolean;
  /** Only for the eye. It does not change how plants grow. */
  weather: Weather;
  /** The seed that empty plots get, or a tool. */
  held: PlantId | "can" | "shovel";
  /** The key changes every time, so the same text can show twice. */
  notice: { text: string; key: number } | null;
};

const MAP_HIDDEN = "petalbits-map-hidden";
const MUTED = "petalbits-muted";
const GUIDE_DONE = "petalbits-guide-done";
const WEATHER = "petalbits-weather";
const SAVE = "petalbits-save";
/** Null on the build machine and when the browser blocks storage. */
function stored(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
const storedWeather = () => WEATHERS.find((weather) => stored(WEATHER) === weather) ?? "sunny";

let state: State = { farm: null, avatar: DEFAULT_AVATAR, failed: false, town: null, panel: null, place: "farm", mapHidden: stored(MAP_HIDDEN) !== null, muted: stored(MUTED) !== null, guideDone: stored(GUIDE_DONE) !== null, weather: storedWeather(), held: "can", notice: null };
/** Where the player stands, in tiles. Not in the state, because it changes on every frame. */
export const playerPosition = { x: 0, y: 0 };

/** The touch stick's direction, and what the Use button does here. The scene on screen reads and sets them. */
export const controls = { x: 0, y: 0, use: () => {} };

const listeners = new Set<() => void>();

export const getState = () => state;

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export const useGame = () => useSyncExternalStore(subscribe, getState, getState);

function set(change: Partial<State>) {
  state = { ...state, ...change };
  listeners.forEach((listener) => listener());
}

export const notify = (text: string) => set({ notice: { text, key: (state.notice?.key ?? 0) + 1 } });
export const hold = (held: State["held"]) => set({ held });
export const enterPlace = (place: Place) => set({ place });
/** These choices stay on this device. */
function store(key: string, on: boolean) {
  if (on) localStorage.setItem(key, "1");
  else localStorage.removeItem(key);
  return on;
}
export const toggleMap = () => set({ mapHidden: store(MAP_HIDDEN, !state.mapHidden) });
export const toggleSound = () => set({ muted: store(MUTED, !state.muted) });
export const finishGuide = () => set({ guideDone: store(GUIDE_DONE, true) });
export function nextWeather() {
  const weather = WEATHERS[(WEATHERS.indexOf(state.weather) + 1) % WEATHERS.length];
  localStorage.setItem(WEATHER, weather);
  set({ weather });
}
export const openPanel = (panel: OpenPanel | null) => set({ panel });

/** Shows a save. The news appears together with a new level. */
function receive(save: Save, now: number, news = "") {
  const before = state.farm;
  const farm = rules.farmOf(save, now);
  const owned = (Object.keys(PLANTS) as PlantId[]).filter((id) => farm.inventory[id]?.seeds);
  const holdsTool = state.held === "can" || state.held === "shovel";
  // Opening the farm puts a seed in the hand, and so does using up the last seed of another kind.
  const keeps = holdsTool ? before !== null : owned.includes(state.held as PlantId);
  const held = keeps ? state.held : (owned[0] ?? "can");
  // The same object while the look is the same, so the player is not drawn again.
  const avatar = before && JSON.stringify(farm.avatar) === JSON.stringify(before.avatar) ? state.avatar : (farm.avatar ?? DEFAULT_AVATAR);
  set({ farm, held, avatar });
  const level = levelForXp(farm.xp);
  if (before && level > levelForXp(before.xp)) {
    const names = Object.values(PLANTS).filter((plant) => plant.level === level).map((plant) => plant.name.toLowerCase());
    news = `${news} Level ${level}! New seeds: ${names.join(" and ")}`.trim();
  }
  if (news) notify(news);
}

/** Always reads the stored save, because another tab may have changed it. Null when it cannot be read. */
function load(): Save | null {
  try {
    const text = localStorage.getItem(SAVE);
    return text === null ? rules.newSave() : rules.saveSchema.parse(JSON.parse(text));
  } catch (error) {
    console.error(error);
    set({ failed: true });
    return null;
  }
}

function write(save: Save): boolean {
  try {
    // Checked first, because a save that cannot be read again would lock the player out.
    localStorage.setItem(SAVE, JSON.stringify(rules.saveSchema.parse(save)));
    return true;
  } catch (error) {
    console.error(error);
    notify("Could not save your farm. Try again.");
    return false;
  }
}

/** The stored farm as text for a file. Null when it cannot be read. */
export function exportSave(): string | null {
  const save = load();
  return save && JSON.stringify(save);
}

/** Reads the text of an exported file. Null when it is not a farm. */
export function parseSave(text: string): Save | null {
  try {
    return rules.saveSchema.parse(JSON.parse(text));
  } catch {
    return null;
  }
}

/** Replaces the stored farm. Reload the page after it. */
export const importSave = (save: Save) => write(save);

/** Shows what is stored, after the customers who came to the stall since the last look. */
function refresh(): boolean {
  const save = load();
  if (!save) return false;
  const now = Date.now();
  const settled = rules.settle(save, now);
  if (settled !== save && !write(settled)) {
    if (!state.farm) receive(save, now);
    return false;
  }
  const sold = save.bouquets.length - settled.bouquets.length;
  receive(settled, now, sold && state.farm
    ? `${sold === 1 ? "A customer bought a bouquet" : `Customers bought ${sold} bouquets`} from your stall. ${settled.stallCoins} coins wait there.`
    : "");
  return true;
}

let watching = false;
function watch() {
  if (watching) return;
  watching = true;
  const look = () => {
    if (state.farm && !state.failed) refresh();
  };
  setInterval(look, 5000);
  addEventListener("storage", look); // Another tab changed something.
}

/** Opens the player's farm. A new player gets a new one, and the guide. */
export async function openFarm() {
  set({ failed: false });
  watch();
  const isNew = stored(SAVE) === null;
  if (!refresh()) return;
  if (isNew && !state.guideDone) openPanel("guide");
  const { stallCoins } = state.farm!;
  if (stallCoins) notify(`Your stall in town earned ${stallCoins} coins. Go and collect them.`);
}

/** Does one action. A refused one changes nothing and tells the player why. */
async function change(rule: (save: Save, now: number) => Save, sound?: Sound): Promise<boolean> {
  const save = refresh() && load();
  if (!save) return false;
  const now = Date.now();
  let changed: Save;
  try {
    changed = rule(save, now);
  } catch (error) {
    if (!(error instanceof rules.Refusal)) throw error;
    notify(error.message);
    return false;
  }
  if (!write(changed)) return false;
  receive(changed, now);
  const heard = levelForXp(changed.xp) > levelForXp(save.xp) ? "level" : sound;
  if (heard && !state.muted) play(heard);
  return true;
}

export async function buySeeds(plant: PlantId, quantity: number) {
  const bought = await change((save, now) => rules.buySeeds(save, plant, quantity, now), "coin");
  if (bought) hold(plant);
  return bought;
}

export const sellStems = (plant: PlantId, quantity: number) =>
  change((save, now) => rules.sellStems(save, plant, quantity, now), "coin");

export const buyPlot = () => change(rules.buyPlot, "coin");

/** Buys clothes or wraps the player does not own yet. */
export const buyItems = ({ missing, cost }: { missing: string[]; cost: number }) =>
  change((save, now) => rules.buyItems(save, missing, cost, now), "coin");

export const saveAvatar = (look: Avatar) => change((save, now) => rules.saveAvatar(save, look, now));

export async function makeBouquet(bouquet: Bouquet) {
  const level = levelForXp(state.farm!.xp);
  const made = await change((save, now) => rules.makeBouquet(save, bouquet, newId(), now), "bouquet");
  // A new level has its own message.
  if (made && levelForXp(state.farm!.xp) === level) notify("Bouquet made. Sell it in the shop, or for more on your stall in town. The road east leads there.");
  return made;
}

export async function sellBouquet({ id, slots }: OwnedBouquet) {
  const sold = await change((save, now) => rules.sellBouquet(save, id, now), "coin");
  if (sold) notify(`Sold for ${buyerPrice(slots)} coins`);
  return sold;
}

/** Throws a bouquet away for good. */
export const discardBouquet = (id: string) => change((save, now) => rules.discardBouquet(save, id, now));

export const listBouquet = (id: string, price: number) => change((save, now) => rules.listBouquet(save, id, price, now));

export const unlistBouquet = (id: string) => change((save, now) => rules.unlistBouquet(save, id, now));

export async function collectStallCoins() {
  const coins = state.farm!.coins;
  const collected = await change(rules.collectStallCoins, "coin");
  if (collected) notify(`Collected ${state.farm!.coins - coins} coins`);
  return collected;
}

/** Opens new stalls in town. They are not saved, so every visit is different. */
export const loadTown = () => set({ town: townStalls(Math.random) });

export async function buyBouquet(id: string, price: number, stall: string) {
  const wanted = state.town?.find(({ name }) => name === stall)?.bouquets.find((bouquet) => bouquet.id === id);
  const bought = await change((save, now) => rules.buyBouquet(save, wanted, price, now), "coin");
  if (!bought) return false;
  set({ town: state.town!.map((other) => ({ ...other, bouquets: other.bouquets.filter((bouquet) => bouquet.id !== id) })) });
  notify("Bought! Find it with your bouquets in the shop.");
  return true;
}

export const removePlant = (plot: number) => change((save, now) => rules.removePlant(save, plot, now), "plant");

/** Plants, waters or harvests, whichever the plot needs. With the shovel, asks before it removes a growing plant. */
export async function tendPlot(number: number): Promise<boolean> {
  const plot = state.farm?.plots.find((p) => p.number === number);
  if (!plot) return false;
  const now = Date.now();
  const task = nextTask(plot, now);
  if (state.held === "shovel" && (task === "water" || task === "wait")) {
    openPanel({ removePlant: number });
    return false;
  }
  switch (task) {
    case "plant":
      if (state.held !== "can" && state.held !== "shovel") {
        const seed = state.held;
        return change((save, time) => rules.plantSeed(save, number, seed, time), "plant");
      }
      notify(Object.values(state.farm!.inventory).some(({ seeds }) => seeds)
        ? "Pick a seed to plant here."
        : "You have no seeds. Get some in the shop.");
      return false;
    case "water":
      return change((save, time) => rules.waterPlot(save, number, time), "water");
    case "harvest":
      return change((save, time) => rules.harvestPlot(save, number, time), "harvest");
    case "wait":
      notify(`${PLANTS[plot.plant!].name} is ready in ${formatWait(plot.readyAt! - now)}`);
      return false;
  }
}
