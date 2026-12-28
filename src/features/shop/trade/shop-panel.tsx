import { levelForXp, type PlantId, PLANTS, PLOT_PRICES, STARTING_PLOTS } from "@/shared/game/catalog";
import { buyPlot, buySeeds, sellStems, useGame } from "@/shared/game/farm-store";
import { formatWait } from "@/shared/game/plot";
import { findSprite } from "@/shared/scene/manifest";
import { SpriteImage } from "@/shared/scene/sprite-image";
import { Panel } from "@/shared/ui/panel";
import { SeedIcon } from "@/shared/ui/seed-icon";

const IDS = Object.keys(PLANTS) as PlantId[];

export function ShopPanel({ onClose }: { onClose: () => void }) {
  const { farm, notice } = useGame();
  if (!farm) return null;
  const level = levelForXp(farm.xp);
  const stems = IDS.filter((id) => farm.inventory[id]?.stems);
  const plotPrice = PLOT_PRICES[farm.plots.length - STARTING_PLOTS];
  return (
    <Panel title="Shop" onClose={onClose}>
      <p className="font-pixel text-sm">You have {farm.coins.toLocaleString("en")} coins</p>
      <section>
        <h3 className="micro-label mb-2">Sell your flowers</h3>
        {stems.length === 0 && <p className="text-sm text-muted">Flowers you harvest show up here.</p>}
        <ul className="grid gap-2">
          {stems.map((id) => {
            const { name, type, sellPrice } = PLANTS[id];
            const count = farm.inventory[id]!.stems;
            return (
              <li key={id} className="card flex items-center gap-3 p-2">
                <SpriteImage sprite={findSprite(type, id)!} scale={1} />
                <span className="mr-auto text-sm">{name} × {count}</span>
                <button type="button" className="btn" aria-label={`Sell 1 ${name} for ${sellPrice} coins`} onClick={() => sellStems(id, 1)}>
                  Sell 1
                </button>
                <button type="button" className="btn" aria-label={`Sell all ${name}`} onClick={() => sellStems(id, Math.min(count, 999))}>
                  All: {sellPrice * Math.min(count, 999)}
                </button>
              </li>
            );
          })}
        </ul>
      </section>
      <section>
        <h3 className="micro-label mb-2">Buy seeds</h3>
        <ul className="grid gap-2">
          {IDS.map((id) => {
            const plant = PLANTS[id];
            const locked = plant.level > level;
            const price = (n: number) => (plant.seedPrice ? `${n} for ${plant.seedPrice * n}` : `${n} free`);
            return (
              <li key={id} className={`card flex items-center gap-3 p-2 ${locked ? "opacity-60" : ""}`}>
                <SeedIcon plant={id} />
                <span className="mr-auto grid text-sm">
                  {plant.name}
                  <span className="text-xs text-muted">{formatWait(plant.growMinutes * 60_000)}, sells for {plant.sellPrice}</span>
                </span>
                {locked ? <span className="px-2 font-pixel text-sm">Level {plant.level}</span> : [1, 5].map((n) => (
                  <button key={n} type="button" className="btn px-2.5 whitespace-nowrap" aria-label={`Buy ${n} ${plant.name}`}
                    disabled={farm.coins < plant.seedPrice * n} onClick={() => buySeeds(id, n)}>
                    {price(n)}
                  </button>
                ))}
              </li>
            );
          })}
        </ul>
      </section>
      <section>
        <h3 className="micro-label mb-2">Grow your field</h3>
        {plotPrice ? (
          <button type="button" className="btn" disabled={farm.coins < plotPrice} onClick={buyPlot}>
            Buy plot {farm.plots.length + 1} for {plotPrice.toLocaleString("en")}
          </button>
        ) : <p className="text-sm text-muted">You own every plot.</p>}
      </section>
      {/* The page's own notice is behind this panel. */}
      <p role="status" className="sr-only">{notice?.text}</p>
    </Panel>
  );
}
