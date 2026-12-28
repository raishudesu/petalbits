import { useState } from "react";
import { PLANTS } from "@/shared/game/catalog";
import { removePlant, useGame } from "@/shared/game/farm-store";
import { Panel } from "@/shared/ui/panel";

export function RemovePlantPanel({ plot: number, onClose }: { plot: number; onClose: () => void }) {
  const { farm } = useGame();
  const [busy, setBusy] = useState(false);
  const plant = farm?.plots.find((plot) => plot.number === number)?.plant;
  if (!plant) return null;

  async function remove() {
    setBusy(true);
    await removePlant(number);
    onClose(); // A refusal shows as a notice on the farm.
  }

  return (
    <Panel title={`Remove this ${PLANTS[plant].name.toLowerCase()}?`} onClose={onClose}>
      <p>The plant is gone for good, and you do not get the seed back.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-quiet" onClick={onClose}>Keep it</button>
        <button type="button" className="btn" disabled={busy} onClick={remove}>Remove plant</button>
      </div>
    </Panel>
  );
}
