import { type FormEvent, useState } from "react";
import {
  chooseName, collectStallCoins, listBouquet, loadTown, type OwnedBouquet, unlistBouquet, useGame,
} from "@/shared/game/farm-store";
import { FIRST_WORDS, SECOND_WORDS } from "@/shared/game/names";
import { afterFee, priceRange, STALL_SLOTS } from "@/shared/game/stall";
import { BouquetPicture } from "@/shared/scene/bouquet-picture";
import type { Avatar } from "@/shared/scene/scene";
import { Panel } from "@/shared/ui/panel";

const pick = (words: readonly string[]) => words[Math.floor(Math.random() * words.length)];

function NameForm() {
  const [first, setFirst] = useState(() => pick(FIRST_WORDS));
  const [second, setSecond] = useState(() => pick(SECOND_WORDS));
  const select = (label: string, words: readonly string[], value: string, onChange: (word: string) => void) => (
    <label className="grid gap-1 text-sm">
      {label}
      <select className="min-h-11 rounded-sm border border-strong bg-paper px-3" value={value} onChange={(event) => onChange(event.target.value)}>
        {words.map((word) => <option key={word}>{word}</option>)}
      </select>
    </label>
  );
  return (
    <section className="grid gap-4">
      <p className="text-sm">Choose the name other players see. You keep it for good. If somebody has it already, yours gets a number.</p>
      <div className="grid grid-cols-2 gap-3">
        {select("First word", FIRST_WORDS, first, setFirst)}
        {select("Second word", SECOND_WORDS, second, setSecond)}
      </div>
      <p className="text-center font-pixel text-xl">{first} {second}</p>
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" className="btn" onClick={() => { setFirst(pick(FIRST_WORDS)); setSecond(pick(SECOND_WORDS)); }}>Surprise me</button>
        <button type="button" className="btn" onClick={() => chooseName(first, second)}>Open my stall</button>
      </div>
    </section>
  );
}

function PriceForm({ bouquet, avatar, full }: { bouquet: OwnedBouquet; avatar: Avatar; full: boolean }) {
  const { min, max } = priceRange(bouquet.slots);
  const [price, setPrice] = useState(Math.round((min + max) / 2));
  return (
    <li className="card flex items-center gap-3 p-2">
      <BouquetPicture bouquet={bouquet} avatar={avatar} />
      <div className="grid min-w-0 flex-1 gap-2 text-sm">
        <label className="grid gap-1">
          <span>Price: {price.toLocaleString("en")} coins</span>
          <input type="range" className="w-full accent-rose" min={min} max={max} value={price} onChange={(event) => setPrice(Number(event.target.value))} />
        </label>
        <span className="text-xs text-muted">You get {afterFee(price).toLocaleString("en")}</span>
        <button type="button" className="btn" disabled={full} onClick={() => listBouquet(bouquet.id, price)}>Put on stall</button>
      </div>
    </li>
  );
}

function VisitForm() {
  const visit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void loadTown(String(new FormData(event.currentTarget).get("name")));
  };
  return (
    <form onSubmit={visit} className="grid gap-2">
      <label className="grid gap-1 text-sm">
        Visit a friend&apos;s stall by name
        <input name="name" required maxLength={40} placeholder="Rosy Meadow" autoComplete="off" className="min-h-11 rounded-sm border border-strong px-3" />
      </label>
      <button className="btn">Visit</button>
    </form>
  );
}

export function StallOwnerPanel({ onClose }: { onClose: () => void }) {
  const { farm, avatar, notice } = useGame();
  const [openedAt] = useState(notice?.key ?? 0);
  if (!farm) return null;
  const listed = farm.bouquets.filter((bouquet) => bouquet.price !== null);
  const ready = farm.bouquets.filter((bouquet) => bouquet.mine && bouquet.price === null);
  return (
    <Panel title={farm.name ?? "Your stall"} onClose={onClose}>
      {farm.stallCoins > 0 && (
        <button type="button" className="btn border-rose bg-petal text-rose" onClick={collectStallCoins}>
          Collect {farm.stallCoins.toLocaleString("en")} coins
        </button>
      )}
      {!farm.name ? <NameForm /> : (
        <>
          <section>
            <h3 className="micro-label mb-2">On your stall ({listed.length} of {STALL_SLOTS})</h3>
            {listed.length === 0 && <p className="text-sm text-muted">Nothing yet. Your stall stays open while you are away.</p>}
            <ul className="flex flex-wrap gap-2">
              {listed.map((bouquet) => (
                <li key={bouquet.id} className="card grid justify-items-center gap-2 p-2">
                  <BouquetPicture bouquet={bouquet} avatar={avatar} />
                  <span className="font-pixel text-sm">{bouquet.price!.toLocaleString("en")}</span>
                  <button type="button" className="btn px-2.5" onClick={() => unlistBouquet(bouquet.id)}>Take down</button>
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
        </>
      )}
      <div>
        <VisitForm />
        <p role="status" className="mt-2 text-sm">{notice && notice.key > openedAt ? notice.text : ""}</p>
      </div>
    </Panel>
  );
}
