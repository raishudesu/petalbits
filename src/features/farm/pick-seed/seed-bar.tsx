import type { ReactNode } from "react";
import { type PlantId, PLANTS } from "@/shared/game/catalog";
import { pickSeed, useGame } from "@/shared/game/farm-store";
import { SeedIcon } from "@/shared/ui/seed-icon";

function Slot({ label, held, onPick, children }: { label: string; held: boolean; onPick: () => void; children: ReactNode }) {
  return (
    <li>
      <button type="button" aria-pressed={held} aria-label={label}
        className="grid h-full cursor-pointer content-start justify-items-center rounded-sm border-2 border-transparent px-1.5 py-1 hover:border-wood aria-pressed:border-ink aria-pressed:bg-sun"
        onClick={onPick}>
        {children}
      </button>
    </li>
  );
}

/** What the player can hold: the watering can everybody has, and seeds. */
export function SeedBar({ onShop }: { onShop: () => void }) {
  const { farm, seed } = useGame();
  if (!farm) return null;
  const owned = (Object.keys(PLANTS) as PlantId[]).filter((id) => farm.inventory[id]?.seeds);
  return (
    <div className="flex max-w-full items-center gap-2">
      <ul aria-label="Your tools and seeds" className="panel flex min-w-0 gap-1 overflow-x-auto p-1.5">
        <Slot label="Hold the watering can" held={seed === null} onPick={() => pickSeed(null)}>
          <span aria-hidden="true" className="pixelated block size-[32px] shrink-0"
            style={{ backgroundImage: "url(/world/watering-can.png)", backgroundSize: "64px 32px" }} />
        </Slot>
        {owned.map((id) => (
          <Slot key={id} label={`Plant ${PLANTS[id].name}, ${farm.inventory[id]!.seeds} seeds`} held={seed === id} onPick={() => pickSeed(id)}>
            <SeedIcon plant={id} />
            <span className="font-pixel text-xs">{farm.inventory[id]!.seeds}</span>
          </Slot>
        ))}
      </ul>
      {owned.length === 0 && <button type="button" className="btn" onClick={onShop}>Get seeds to plant</button>}
    </div>
  );
}
