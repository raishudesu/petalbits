import { useSyncExternalStore } from "react";
import { openedBadLink, supabase } from "../supabase";
import { levelForXp, type PlantId, PLANTS } from "./catalog";
import { formatWait, nextTask, type Plot } from "./plot";

export type Farm = {
  now: number;
  coins: number;
  xp: number;
  plots: Plot[];
  inventory: Partial<Record<PlantId, { seeds: number; stems: number }>>;
};

type State = {
  farm: Farm | null;
  failed: boolean;
  /** Null while the player is a guest. */
  email: string | null;
  /** The seed that empty plots get. */
  seed: PlantId | null;
  /** The key changes every time, so the same text can show twice. */
  notice: { text: string; key: number } | null;
};

let state: State = { farm: null, failed: false, email: null, seed: null, notice: null };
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
export const pickSeed = (seed: PlantId) => set({ seed });

function receive(farm: Farm) {
  const before = state.farm;
  clockOffset = farm.now - Date.now();
  const owned = (Object.keys(PLANTS) as PlantId[]).filter((id) => farm.inventory[id]?.seeds);
  const seed = state.seed && owned.includes(state.seed) ? state.seed : (owned[0] ?? null);
  set({ farm, seed });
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
    if (openedBadLink) notify("That link no longer works. Ask for a new one.");
  } catch (error) {
    console.error(error);
    set({ failed: true });
  }
}

// One action at a time, so answers never arrive out of order.
let queue: Promise<unknown> = Promise.resolve();
const inOrder = (task: () => Promise<void>) => (queue = queue.then(task).catch((error) => {
  console.error(error);
  notify("Could not reach the farm. Try again.");
}));

async function change(name: string, args?: Record<string, unknown>): Promise<boolean> {
  const { data, error } = await supabase.rpc(name, args);
  if (error) {
    // P0001 marks a message our own database functions wrote for the player.
    if (error.code !== "P0001") throw error;
    notify(error.message);
    return false;
  }
  receive(data as Farm);
  return true;
}

export const buySeeds = (plant: PlantId, quantity: number) => inOrder(async () => {
  if (await change("buy_seeds", { plant_id: plant, quantity })) pickSeed(plant);
});

export const sellStems = (plant: PlantId, quantity: number) => inOrder(async () => {
  await change("sell_stems", { plant_id: plant, quantity });
});

export const buyPlot = () => inOrder(async () => {
  await change("buy_plot");
});

/** Plants, waters or harvests, whichever the plot needs. */
export const tendPlot = (number: number) => inOrder(async () => {
  const plot = state.farm?.plots.find((p) => p.number === number);
  if (!plot) return;
  const now = serverNow();
  switch (nextTask(plot, now)) {
    case "plant":
      if (state.seed) await change("plant_seed", { plot: number, plant_id: state.seed });
      else notify("You have no seeds. Get some in the shop.");
      break;
    case "water":
      await change("water_plot", { plot: number });
      break;
    case "harvest":
      await change("harvest_plot", { plot: number });
      break;
    case "wait":
      notify(`${PLANTS[plot.plant!].name} is ready in ${formatWait(plot.readyAt! - now)}`);
  }
});
