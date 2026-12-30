import { useSyncExternalStore } from "react";
import { type Avatar, type Bouquet, DEFAULT_AVATAR, parseAvatar } from "../scene/scene";
import { play, type Sound } from "../sound";
import { openedBadLink, supabase } from "../supabase";
import { buyerPrice } from "./bouquet-value";
import type { Gift } from "./gifts";
import { levelForXp, type PlantId, PLANTS } from "./catalog";
import { formatWait, nextTask, type Plot } from "./plot";

export type Farm = {
  now: number;
  coins: number;
  xp: number;
  plots: Plot[];
  inventory: Partial<Record<PlantId, { seeds: number; stems: number }>>;
  /** Null until the player picks a look. Use the checked avatar in the state below. */
  avatar: unknown;
  /** Null until the player opens a stall. */
  name: string | null;
  /** Earnings that wait at the stall. */
  stallCoins: number;
  /** Seeds without a price the player can still take today. */
  freeSeedsLeft: number;
  bouquets: OwnedBouquet[];
  /** Gifts that wait in the mailbox. */
  mail: Gift[];
  /** Bought clothes and wraps, such as "hat:cap". */
  wardrobe: string[];
  /** The newest gift links the player made. */
  links: Gift[];
};

/** Players can sell only the bouquets they made. */
export type OwnedBouquet = Pick<Bouquet, "wrap" | "slots"> & {
  id: string;
  mine: boolean;
  /** Null when it is not on the stall. */
  price: number | null;
};

/** Another player's stall. */
export type Stall = { name: string; avatar: Avatar; bouquets: (Pick<Bouquet, "wrap" | "slots"> & { id: string; price: number })[] };

/** The open menu. A stall is known by its owner's name, a gift by the ID of the bouquet to give. */
export type OpenPanel = "shop" | "bouquet" | "avatar" | "account" | "my-stall" | "mailbox" | { stall: string } | { gift: string } | { removePlant: number };

export type Place = "farm" | "town";

const WEATHERS = ["sunny", "rain", "snow"] as const;
export type Weather = (typeof WEATHERS)[number];

type State = {
  farm: Farm | null;
  avatar: Avatar;
  failed: boolean;
  /** Stalls in town. Null until the town answers. */
  town: Stall[] | null;
  panel: OpenPanel | null;
  place: Place;
  mapHidden: boolean;
  muted: boolean;
  /** Only for the eye. It does not change how plants grow. */
  weather: Weather;
  /** Null while the player is a guest. */
  email: string | null;
  /** The seed that empty plots get, or a tool. */
  held: PlantId | "can" | "shovel";
  /** The key changes every time, so the same text can show twice. */
  notice: { text: string; key: number } | null;
};

const MAP_HIDDEN = "petalbits-map-hidden";
const MUTED = "petalbits-muted";
const WEATHER = "petalbits-weather";
const stored = (key: string) => typeof localStorage !== "undefined" && localStorage.getItem(key) !== null;
const storedWeather = () => WEATHERS.find((weather) => stored(WEATHER) && localStorage.getItem(WEATHER) === weather) ?? "sunny";

let state: State = { farm: null, avatar: DEFAULT_AVATAR, failed: false, town: null, panel: null, place: "farm", mapHidden: stored(MAP_HIDDEN), muted: stored(MUTED), weather: storedWeather(), email: null, held: "can", notice: null };
/** Where the player stands, in tiles. Not in the state, because it changes on every frame. */
export const playerPosition = { x: 0, y: 0 };

/** The touch stick's direction, and what the Use button does here. The scene on screen reads and sets them. */
export const controls = { x: 0, y: 0, use: () => {} };

let clockOffset = 0;
const listeners = new Set<() => void>();

export const getState = () => state;
export const serverNow = () => Date.now() + clockOffset;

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
export function nextWeather() {
  const weather = WEATHERS[(WEATHERS.indexOf(state.weather) + 1) % WEATHERS.length];
  localStorage.setItem(WEATHER, weather);
  set({ weather });
}
export const openPanel = (panel: OpenPanel | null) => set({ panel });

function receive(farm: Farm) {
  const before = state.farm;
  clockOffset = farm.now - Date.now();
  const owned = (Object.keys(PLANTS) as PlantId[]).filter((id) => farm.inventory[id]?.seeds);
  const holdsTool = state.held === "can" || state.held === "shovel";
  // The first answer puts a seed in the hand, and so does using up the last seed of another kind.
  const keeps = holdsTool ? before !== null : owned.includes(state.held as PlantId);
  const held = keeps ? state.held : (owned[0] ?? "can");
  const look = JSON.stringify(farm.avatar);
  const avatar = before && look === JSON.stringify(before.avatar) ? state.avatar : (parseAvatar(farm.avatar) ?? DEFAULT_AVATAR);
  set({ farm, held, avatar });
  if (before && farm.mail.length > before.mail.length) notify("A gift arrived in your mailbox!");
  const level = levelForXp(farm.xp);
  if (before && level > levelForXp(before.xp)) {
    const names = Object.values(PLANTS).filter((plant) => plant.level === level).map((plant) => plant.name.toLowerCase());
    notify(`Level ${level}! New seeds: ${names.join(" and ")}`);
  }
}

/** Opens the player's farm. New visitors get a guest account. */
export async function openFarm() {
  set({ failed: false });
  try {
    const { data: { session } } = await supabase.auth.getSession();
    let user = null;
    if (session) {
      const { data, error } = await supabase.auth.getUser();
      // 401 and 403 mean the account is gone. Anything else, such as no network, must not sign the player out.
      if (error && error.status !== 401 && error.status !== 403) throw error;
      user = data.user;
      if (!user) await supabase.auth.signOut({ scope: "local" });
    }
    if (!user) {
      const { data, error } = await supabase.auth.signInAnonymously();
      if (error) throw error;
      user = data.user;
    }
    const { data, error } = await supabase.rpc("farm_state");
    if (error) throw error;
    if (!data) throw new Error("This account has no farm");
    set({ email: user?.email || null });
    receive(data as Farm);
    const { stallCoins, mail } = state.farm!;
    const news = [
      ...(mail.length ? ["A gift waits in your mailbox!"] : []),
      ...(stallCoins ? [`Your stall in town earned ${stallCoins} coins. Go and collect them.`] : []),
    ];
    if (news.length) notify(news.join(" "));
    if (openedBadLink) notify("That link no longer works. Ask for a new one.");
  } catch (error) {
    console.error(error);
    set({ failed: true });
  }
}

// One action at a time, so answers never arrive out of order.
let queue: Promise<unknown> = Promise.resolve();
function inOrder(task: () => Promise<boolean>): Promise<boolean> {
  const result = queue.then(task).catch((error) => {
    console.error(error);
    notify("Could not reach the farm. Try again.");
    return false;
  });
  queue = result;
  return result;
}

const SOUND_OF: Record<string, Sound> = {
  plant_seed: "plant", water_plot: "water", harvest_plot: "harvest", remove_plant: "plant", make_bouquet: "bouquet", open_gift: "bouquet", send_gift: "bouquet",
  buy_seeds: "coin", buy_plot: "coin", buy_items: "coin", buy_bouquet: "coin", sell_stems: "coin", sell_bouquet: "coin",
  collect_stall_coins: "coin",
};

async function change(name: string, args?: Record<string, unknown>): Promise<boolean> {
  const { data, error } = await supabase.rpc(name, args);
  if (error) {
    // P0001 marks a message our own database functions wrote for the player.
    if (error.code !== "P0001") throw error;
    notify(error.message);
    return false;
  }
  const level = levelForXp(state.farm!.xp);
  receive(data as Farm);
  const sound = levelForXp(state.farm!.xp) > level ? "level" : SOUND_OF[name];
  if (sound && !state.muted) play(sound);
  return true;
}

export const buySeeds = (plant: PlantId, quantity: number) => inOrder(async () => {
  const bought = await change("buy_seeds", { plant_id: plant, quantity });
  if (bought) hold(plant);
  return bought;
});

export const sellStems = (plant: PlantId, quantity: number) => inOrder(() =>
  change("sell_stems", { plant_id: plant, quantity }));

export const buyPlot = () => inOrder(() => change("buy_plot"));

/** Buys clothes or wraps the player does not own yet. */
export const buyItems = ({ missing, cost }: { missing: string[]; cost: number }) => inOrder(() =>
  change("buy_items", { wanted: missing, expected_price: cost }));

export const saveAvatar = (look: Avatar) => inOrder(() => change("save_avatar", { look }));

export const makeBouquet = ({ wrap, slots }: Bouquet) => inOrder(async () => {
  const level = levelForXp(state.farm!.xp);
  const made = await change("make_bouquet", { paper: wrap, places: slots });
  // A new level has its own message.
  if (made && levelForXp(state.farm!.xp) === level) notify("Bouquet made. Sell it in the shop, or for more on your stall in town. The road east leads there.");
  return made;
});

export const sellBouquet = ({ id, slots }: OwnedBouquet) => inOrder(async () => {
  const sold = await change("sell_bouquet", { bouquet_id: id });
  if (sold) notify(`Sold for ${buyerPrice(slots)} coins`);
  return sold;
});

export const chooseName = (first: string, second: string) => inOrder(() =>
  change("choose_name", { first_choice: first, second_choice: second }));

export const listBouquet = (id: string, price: number) => inOrder(() => change("list_bouquet", { bouquet_id: id, asking: price }));

export const unlistBouquet = (id: string) => inOrder(() => change("unlist_bouquet", { bouquet_id: id }));

export const collectStallCoins = () => inOrder(async () => {
  const coins = state.farm!.coins;
  const collected = await change("collect_stall_coins");
  if (collected) notify(`Collected ${state.farm!.coins - coins} coins`);
  return collected;
});

/** Looks up which stalls are open. With a name, also opens that player's stall if it sells something. */
export const loadTown = (wanted?: string) => inOrder(async () => {
  const [stalls, farm] = await Promise.all([supabase.rpc("town_stalls", { wanted: wanted ?? null }), supabase.rpc("farm_state")]);
  if (stalls.error) throw stalls.error;
  if (farm.error) throw farm.error;
  const town = (stalls.data as (Omit<Stall, "avatar"> & { avatar: unknown })[])
    .map((stall) => ({ ...stall, avatar: parseAvatar(stall.avatar) ?? DEFAULT_AVATAR }));
  set({ town });
  receive(farm.data as Farm); // Sales since the last look.
  if (!wanted) {
    if (town.length === 0) notify("No other stalls are open yet. Yours can be the first!");
    return true;
  }
  const found = town.find(({ name }) => name.toLowerCase() === wanted.trim().toLowerCase());
  if (found) openPanel({ stall: found.name });
  else {
    if (state.panel && typeof state.panel === "object" && "stall" in state.panel) openPanel(null); // The stall on screen just closed.
    notify(`${wanted.trim()} sells nothing right now`);
  }
  return found !== undefined;
});

export const buyBouquet = (id: string, price: number, stall: string) => inOrder(async () => {
  const bought = await change("buy_bouquet", { bouquet_id: id, expected_price: price });
  if (!bought) {
    void loadTown(stall); // It may be sold already or have a new price.
    return false;
  }
  set({ town: state.town!.map((stall) => ({ ...stall, bouquets: stall.bouquets.filter((bouquet) => bouquet.id !== id) })) });
  notify("Bought! Find it with your bouquets in the shop.");
  return true;
});

/** Gives a bouquet away. Without a name, it becomes a link that shows up in the mailbox. */
export const sendGift = (id: string, background: string, greeting: string, to: string | null) => inOrder(async () => {
  const sent = await change("send_gift", { bouquet_id: id, backdrop: background, message: greeting, recipient_name: to });
  if (!sent) return false;
  openPanel(to ? null : "mailbox");
  if (to) notify(`Your gift is in the mailbox of ${to.trim()}`);
  return true;
});

export const openGift = (id: string) => inOrder(() => change("open_gift", { gift_id: id }));

export const removePlant = (plot: number) => inOrder(() => change("remove_plant", { plot }));

/** Plants, waters or harvests, whichever the plot needs. With the shovel, asks before it removes a growing plant. */
export const tendPlot = (number: number) => inOrder(async () => {
  const plot = state.farm?.plots.find((p) => p.number === number);
  if (!plot) return false;
  const now = serverNow();
  const task = nextTask(plot, now);
  if (state.held === "shovel" && (task === "water" || task === "wait")) {
    openPanel({ removePlant: number });
    return false;
  }
  switch (task) {
    case "plant":
      if (state.held !== "can" && state.held !== "shovel") return change("plant_seed", { plot: number, plant_id: state.held });
      notify(Object.values(state.farm!.inventory).some(({ seeds }) => seeds)
        ? "Pick a seed to plant here."
        : "You have no seeds. Get some in the shop.");
      return false;
    case "water":
      return change("water_plot", { plot: number });
    case "harvest":
      return change("harvest_plot", { plot: number });
    case "wait":
      notify(`${PLANTS[plot.plant!].name} is ready in ${formatWait(plot.readyAt! - now)}`);
      return false;
  }
});
