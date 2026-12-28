import { useState } from "react";
import { AvatarEditor } from "@/features/avatar/customize-avatar/avatar-editor";
import { buyItems, saveAvatar, useGame } from "@/shared/game/farm-store";
import { itemsOf, toBuy } from "@/shared/game/wardrobe";
import type { Bouquet } from "@/shared/scene/scene";
import { SceneCanvas } from "@/shared/scene/scene-canvas";
import { Panel } from "@/shared/ui/panel";

// Only for the preview.
const SAMPLE: Bouquet = {
  version: 1,
  wrap: "kraft",
  slots: [
    null, null, "eucalyptus", "eucalyptus",
    "rose", "babys-breath", "babys-breath", "waxflower", "waxflower", "peony", "daisy", "daisy", "tulip", "rose",
  ],
};

export function AvatarPanel({ onClose }: { onClose: () => void }) {
  const { farm, avatar: saved, notice } = useGame();
  const [avatar, setAvatar] = useState(saved);
  const [problem, setProblem] = useState(false);

  if (!farm) return null;
  const purchase = toBuy(itemsOf(avatar), farm.wardrobe);

  async function save() {
    const done = (purchase.cost === 0 || await buyItems(purchase)) && await saveAvatar(avatar);
    setProblem(!done);
    if (done) onClose();
  }

  return (
    <Panel title="Your look" onClose={onClose}>
      <div className="panel-preview">
        <SceneCanvas scene={{ background: "blush", bouquet: SAMPLE, avatar }} className="w-[160px]" />
        <div className="grid gap-3 text-sm">
          <button type="button" className="btn" disabled={farm.coins < purchase.cost} onClick={save}>
            {purchase.cost ? `Buy for ${purchase.cost.toLocaleString("en")} and save` : "Save look"}
          </button>
          <p>You have {farm.coins.toLocaleString("en")} coins</p>
          {problem && <p role="alert" className="text-clay">{notice?.text}</p>}
        </div>
      </div>
      <AvatarEditor owned={farm.wardrobe} avatar={avatar} onChange={setAvatar} />
    </Panel>
  );
}
