import { useMemo, useState } from "react";
import { discardBouquet, useGame } from "@/shared/game/farm-store";
import { sceneToPng } from "@/shared/scene/render-scene";
import { BACKGROUNDS } from "@/shared/scene/scene";
import { SceneCanvas } from "@/shared/scene/scene-canvas";
import { ChoiceGroup } from "@/shared/ui/choice-group";
import { Panel } from "@/shared/ui/panel";

const SWATCHES = BACKGROUNDS.map(({ id, name, color }) => ({ id, name, swatch: color }));

export function SavePicturePanel({ bouquetId, onClose }: { bouquetId: string; onClose: () => void }) {
  const { farm, avatar } = useGame();
  const [background, setBackground] = useState(BACKGROUNDS[0].id);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const bouquet = farm?.bouquets.find(({ id }) => id === bouquetId);
  const scene = useMemo(
    () => bouquet && { background, avatar, bouquet: { version: 1 as const, wrap: bouquet.wrap, slots: bouquet.slots } },
    [background, avatar, bouquet],
  );
  if (!bouquet || !scene) return null;
  const picture = scene;

  async function download() {
    try {
      const url = URL.createObjectURL(await sceneToPng(picture));
      const link = document.createElement("a");
      link.href = url;
      link.download = "petalbits-bouquet.png";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setError("");
    } catch {
      setError("The picture could not be saved. Please try again.");
    }
  }

  async function throwAway() {
    if (await discardBouquet(bouquetId)) onClose();
    else setError("The bouquet could not be thrown away. Please try again.");
  }

  return (
    <Panel title="Save as picture" onClose={onClose}>
      <div className="grid justify-items-center"><SceneCanvas scene={scene} className="w-[160px]" /></div>
      <ChoiceGroup label="Background" choices={SWATCHES} value={background} onChange={setBackground} />
      <section className="grid gap-3">
        <p className="text-sm text-muted">You keep the bouquet. The picture has a small Petalbits mark in the corner.</p>
        <button type="button" className="btn" onClick={download}>Save as PNG</button>
        {error && <p role="alert" className="text-sm text-clay">{error}</p>}
      </section>
      {bouquet.price === null && (confirming ? (
        <section className="grid gap-3">
          <p className="text-sm">Throw this bouquet away? You cannot get it back.</p>
          <div className="flex flex-wrap gap-2">
            {/* First and focused, so a double click or a second Enter never throws anything away. */}
            <button type="button" className="btn" autoFocus onClick={() => setConfirming(false)}>Keep it</button>
            <button type="button" className="btn btn-quiet" onClick={throwAway}>Yes, throw it away</button>
          </div>
        </section>
      ) : (
        <button type="button" className="btn btn-quiet justify-self-start" onClick={() => setConfirming(true)}>Throw away</button>
      ))}
    </Panel>
  );
}
