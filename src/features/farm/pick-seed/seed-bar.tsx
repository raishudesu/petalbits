import { type PlantId, PLANTS } from "@/shared/game/catalog";
import { pickSeed, useGame } from "@/shared/game/farm-store";
import { SeedIcon } from "@/shared/ui/seed-icon";

export function SeedBar({ onShop }: { onShop: () => void }) {
  const { farm, seed } = useGame();
  if (!farm) return null;
  const owned = (Object.keys(PLANTS) as PlantId[]).filter((id) => farm.inventory[id]?.seeds);
  if (owned.length === 0) {
    return <button type="button" className="btn border-2 border-ink" onClick={onShop}>Get seeds to plant</button>;
  }
  return (
    <ul aria-label="Your seeds" className="flex max-w-full gap-1 overflow-x-auto rounded-lg border-2 border-ink bg-paper p-1.5">
      {owned.map((id) => (
        <li key={id}>
          <button type="button" aria-pressed={seed === id} aria-label={`Plant ${PLANTS[id].name}, ${farm.inventory[id]!.seeds} seeds`}
            className="grid cursor-pointer justify-items-center rounded-sm border-2 border-transparent px-1.5 py-1 hover:border-strong aria-pressed:border-rose aria-pressed:bg-petal"
            onClick={() => pickSeed(id)}>
            <SeedIcon plant={id} />
            <span className="font-pixel text-xs">{farm.inventory[id]!.seeds}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
