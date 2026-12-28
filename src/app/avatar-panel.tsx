import { useState } from "react";
import { AvatarEditor } from "@/features/avatar/customize-avatar/avatar-editor";
import { saveAvatar, useGame } from "@/shared/game/farm-store";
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
  const { avatar: saved, notice } = useGame();
  const [avatar, setAvatar] = useState(saved);
  const [problem, setProblem] = useState(false);

  async function save() {
    const done = await saveAvatar(avatar);
    setProblem(!done);
    if (done) onClose();
  }

  return (
    <Panel title="Your look" onClose={onClose}>
      <div className="panel-preview">
        <SceneCanvas scene={{ background: "blush", bouquet: SAMPLE, avatar }} className="w-[160px]" />
        <div className="grid gap-3 text-sm">
          <button type="button" className="btn" onClick={save}>Save look</button>
          {problem && <p role="alert" className="text-clay">{notice?.text}</p>}
        </div>
      </div>
      <AvatarEditor avatar={avatar} onChange={setAvatar} />
    </Panel>
  );
}
