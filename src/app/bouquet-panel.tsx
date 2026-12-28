import { useState } from "react";
import { FlowerArranger } from "@/features/bouquet/arrange-flowers/flower-arranger";
import { WrapChooser } from "@/features/bouquet/choose-wrap/wrap-chooser";
import { FlowerPicker } from "@/features/bouquet/pick-flowers/flower-picker";
import { buyerPrice } from "@/shared/game/bouquet-value";
import { makeBouquet, useGame } from "@/shared/game/farm-store";
import { type Bouquet, DEFAULT_BOUQUET, hasEnoughBlooms } from "@/shared/scene/scene";
import { SceneCanvas } from "@/shared/scene/scene-canvas";
import { Panel } from "@/shared/ui/panel";

const STEPS = ["Flowers", "Arrange", "Wrap"] as const;

export function BouquetPanel({ draft, onDraft, onClose }: {
  draft: Bouquet;
  onDraft: (bouquet: Bouquet) => void;
  onClose: () => void;
}) {
  const { farm, avatar, notice } = useGame();
  const [step, setStep] = useState<(typeof STEPS)[number]>("Flowers");
  const [problem, setProblem] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!farm) return null;

  const change = (part: Partial<Bouquet>) => onDraft({ ...draft, ...part });
  const stock = Object.fromEntries(Object.entries(farm.inventory).map(([id, { stems }]) => [id, stems]));

  async function make() {
    setBusy(true);
    const made = await makeBouquet(draft);
    setBusy(false);
    setProblem(!made);
    if (!made) return;
    onDraft(DEFAULT_BOUQUET);
    onClose();
  }

  return (
    <Panel title="Make a bouquet" onClose={onClose}>
      <div className="panel-preview">
        <SceneCanvas scene={{ background: "blush", bouquet: draft, avatar }} className="w-[160px]" />
        <div className="grid max-w-52 gap-3 text-sm">
          <p>{hasEnoughBlooms(draft)
            ? `The flower buyer pays ${buyerPrice(draft.slots).toLocaleString("en")} coins for this one.`
            : "Pick at least 3 flowers or fillers. Greenery is extra."}</p>
          <button type="button" className="btn" disabled={busy || !hasEnoughBlooms(draft)} onClick={make}>Make bouquet</button>
          {problem && <p role="alert" className="text-rose">{notice?.text}</p>}
        </div>
      </div>
      <div className="grid gap-5">
        <nav aria-label="Steps" className="flex flex-wrap gap-2">
          {STEPS.map((name) => (
            <button key={name} type="button" className="btn aria-[current]:border-rose aria-[current]:bg-petal aria-[current]:text-rose"
              aria-current={step === name ? "step" : undefined} onClick={() => setStep(name)}>{name}</button>
          ))}
        </nav>
        {step === "Flowers" && <FlowerPicker slots={draft.slots} stock={stock} onChange={(slots) => change({ slots })} />}
        {step === "Arrange" && <FlowerArranger slots={draft.slots} onChange={(slots) => change({ slots })} />}
        {step === "Wrap" && <WrapChooser wrap={draft.wrap} onChange={(wrap) => change({ wrap })} />}
      </div>
    </Panel>
  );
}
