import { useState } from "react";
import { buyBouquet, useGame } from "@/shared/game/farm-store";
import { BouquetPicture } from "@/shared/scene/bouquet-picture";
import { Panel } from "@/shared/ui/panel";

export function StallPanel({ name, onClose }: { name: string; onClose: () => void }) {
  const { farm, town, notice } = useGame();
  const [message, setMessage] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const stall = town?.find((s) => s.name === name);
  if (!farm || !stall) return null;

  async function buy(id: string, price: number) {
    setBusy(true);
    setMessage(notice?.key ?? 0);
    await buyBouquet(id, price, name);
    setBusy(false);
  }

  return (
    <Panel title={name} onClose={onClose}>
      <p className="font-pixel text-sm">You have {farm.coins.toLocaleString("en")} coins</p>
      {stall.bouquets.length === 0 && <p className="text-sm text-muted">Sold out for now.</p>}
      <ul className="flex flex-wrap gap-2">
        {stall.bouquets.map((bouquet) => (
          <li key={bouquet.id} className="card grid justify-items-center gap-2 p-2">
            <BouquetPicture bouquet={bouquet} avatar={stall.avatar} />
            <button type="button" className="btn px-2.5" disabled={busy || farm.coins < bouquet.price}
              onClick={() => buy(bouquet.id, bouquet.price)}>
              Buy: {bouquet.price.toLocaleString("en")}
            </button>
          </li>
        ))}
      </ul>
      <div>
        <p role="status" className="text-sm">{message !== null && notice && notice.key > message ? notice.text : ""}</p>
        <p className="text-sm text-muted">Bouquets you buy are yours to keep or give away. They cannot be sold again.</p>
      </div>
    </Panel>
  );
}
