import type { PlantId } from "./catalog";

/** Times are milliseconds since 1970, by the server's clock. */
export type Plot = { number: number; watered: boolean } & (
  | { plant: null; plantedAt: null; readyAt: null }
  | { plant: PlantId; plantedAt: number; readyAt: number }
);

/** Column in plants.png: seeds, sprout, young plant, ready. */
export function growthStage(plot: Plot & { plant: PlantId }, now: number): 0 | 1 | 2 | 3 {
  if (now >= plot.readyAt) return 3;
  const grown = (now - plot.plantedAt) / (plot.readyAt - plot.plantedAt);
  return grown < 0.25 ? 0 : grown < 0.6 ? 1 : 2;
}

/** What tending this plot does right now. */
export function nextTask(plot: Plot, now: number): "plant" | "water" | "wait" | "harvest" {
  if (plot.plant === null) return "plant";
  if (now >= plot.readyAt) return "harvest";
  return plot.watered ? "wait" : "water";
}

export function formatWait(ms: number): string {
  const seconds = Math.max(1, Math.ceil(ms / 1000));
  if (seconds < 60) return `${seconds} s`;
  const minutes = Math.ceil(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ""}`;
}
