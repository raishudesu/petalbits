import { useState } from "react";
import { collectStallCoins, listBouquet, type OwnedBouquet, unlistBouquet, useGame } from "@/shared/game/farm-store";
import { formatWait } from "@/shared/game/plot";
import { afterFee, customerWait, priceRange, STALL_SLOTS } from "@/shared/game/stall";
import { BouquetPicture } from "@/shared/scene/bouquet-picture";
import type { Avatar } from "@/shared/scene/scene";
import { Panel } from "@/shared/ui/panel";

function PriceForm({ bouquet, avatar, full }: { bouquet: OwnedBouquet; avatar: Avatar; full: boolean }) {
  const { min, max } = priceRange(bouquet.slots);
  const [price, setPrice] = useState(Math.round((min + max) / 2));
  return (
    <li className="card flex items-center gap-3 p-2">
      <BouquetPicture bouquet={bouquet} avatar={avatar} />
      <div className="grid min-w-0 flex-1 gap-2 text-sm">
        <label className="grid gap-1">
          <span>Price: {price.toLocaleString("en")} coins</span>
          <input type="range" className="slider" min={min} max={max} value={price} onChange={(event) => setPrice(Number(event.target.value))} />
        </label>
        <span className="text-xs text-muted">You get {afterFee(price).toLocaleString("en")}. A customer buys it in about {formatWait(customerWait(bouquet.slots, price))}.</span>
        <button type="button" className="btn" disabled={full} onClick={() => listBouquet(bouquet.id, price)}>Put on stall</button>
      </div>
    </li>
  );
}

export function StallOwnerPanel({ onClose }: { onClose: () => void }) {
  const { farm, avatar, notice } = useGame();
  const [openedAt] = useState(notice?.key ?? 0);
  if (!farm) return null;
  const listed = farm.bouquets.filter((bouquet) => bouquet.price !== null);
  const ready = farm.bouquets.filter((bouquet) => bouquet.mine && bouquet.price === null);
  return (
    <Panel title="Your stall" onClose={onClose}>
      {farm.stallCoins > 0 && (
        <button type="button" className="btn btn-earn" onClick={collectStallCoins}>
          Collect {farm.stallCoins.toLocaleString("en")} coins
        </button>
      )}
      <section>
        <h3 className="micro-label mb-2">On your stall ({listed.length} of {STALL_SLOTS})</h3>
        {listed.length === 0 && <p className="text-sm text-muted">Nothing yet. Your stall stays open while you are away.</p>}
        <ul className="flex flex-wrap gap-2">
          {listed.map((bouquet) => (
            <li key={bouquet.id} className="card grid justify-items-center gap-2 p-2">
              <BouquetPicture bouquet={bouquet} avatar={avatar} />
              <span className="font-pixel text-sm">{bouquet.price!.toLocaleString("en")}</span>
              <button type="button" className="btn btn-quiet px-2.5" onClick={() => unlistBouquet(bouquet.id)}>Take down</button>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h3 className="micro-label mb-2">Ready to sell</h3>
        {ready.length === 0 && <p className="text-sm text-muted">Bouquets you make show up here.</p>}
        <ul className="grid gap-2">
          {ready.map((bouquet) => (
            <PriceForm key={bouquet.id} bouquet={bouquet} avatar={avatar} full={listed.length >= STALL_SLOTS} />
          ))}
        </ul>
      </section>
      <p role="status" className="text-sm">{notice && notice.key > openedAt ? notice.text : ""}</p>
    </Panel>
  );
}
