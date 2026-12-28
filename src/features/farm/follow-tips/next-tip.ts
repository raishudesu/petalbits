import { levelForXp, type PlantId, PLANTS } from "@/shared/game/catalog";
import type { Farm } from "@/shared/game/farm-store";
import { formatWait, growthStage } from "@/shared/game/plot";

/** The most useful next step for a new player. Reads the farm only, so it is right after every reload. Ends at level 2. */
export function nextTip(farm: Farm, now: number): string | null {
  if (levelForXp(farm.xp) > 1) return null;
  const growing = farm.plots.filter((plot) => plot.plant !== null);
  const ready = growing.find((plot) => growthStage(plot, now) === 3);
  const items = Object.entries(farm.inventory) as [PlantId, { seeds: number; stems: number }][];
  const blooms = items.reduce((sum, [id, { stems }]) => sum + (PLANTS[id].type === "greenery" ? 0 : stems), 0);

  if (ready) return `Your ${PLANTS[ready.plant].name.toLowerCase()} is ready. Tap it to harvest.`;
  if (farm.bouquets.some((bouquet) => bouquet.mine && bouquet.price === null)) {
    return "Sell your bouquet in the shop, or for more on your stall in town. Follow the road east.";
  }
  if (blooms >= 3) return "You have enough flowers. Open Bouquet and make one.";
  if (growing.some((plot) => !plot.watered)) return "Tap the plant again to water it. Watered plants grow faster.";
  if (items.some(([, { seeds }]) => seeds > 0) && growing.length < farm.plots.length) {
    return farm.xp === 0 && growing.length === 0
      ? "Walk to the brown field with WASD, arrows, or by holding the screen. Tap a plot, or stand on it and press E, to plant."
      : "Tap an empty plot to plant another seed.";
  }
  if (growing.length === 0) return `Get seeds in the shop. ${farm.freeSeedsLeft ? "Daisies are free." : "Free daisies come back tomorrow."}`;
  const next = growing.reduce((first, plot) => (plot.readyAt < first.readyAt ? plot : first));
  return `Your ${PLANTS[next.plant].name.toLowerCase()} is ready in ${formatWait(next.readyAt - now)}. Get more seeds, or look around.`;
}
