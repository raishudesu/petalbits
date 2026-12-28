import { type FormEvent, useMemo, useState } from "react";
import { sendGift, useGame } from "@/shared/game/farm-store";
import { GREETINGS } from "@/shared/game/gifts";
import { BACKGROUNDS } from "@/shared/scene/scene";
import { SceneCanvas } from "@/shared/scene/scene-canvas";
import { ChoiceGroup } from "@/shared/ui/choice-group";
import { Panel } from "@/shared/ui/panel";

const SWATCHES = BACKGROUNDS.map(({ id, name, color }) => ({ id, name, swatch: color }));

export function SendGiftPanel({ bouquetId, onClose }: { bouquetId: string; onClose: () => void }) {
  const { farm, avatar, notice } = useGame();
  const [openedAt] = useState(notice?.key ?? 0);
  const [background, setBackground] = useState(BACKGROUNDS[0].id);
  const [greeting, setGreeting] = useState(GREETINGS[0].id);
  const [busy, setBusy] = useState(false);
  const bouquet = farm?.bouquets.find(({ id }) => id === bouquetId);
  const scene = useMemo(
    () => bouquet && { background, avatar, bouquet: { version: 1 as const, wrap: bouquet.wrap, slots: bouquet.slots } },
    [background, avatar, bouquet],
  );
  if (!scene) return null;

  async function send(to: string | null) {
    setBusy(true);
    await sendGift(bouquetId, background, greeting, to);
    setBusy(false);
  }
  const sendToPlayer = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void send(String(new FormData(event.currentTarget).get("name")));
  };

  return (
    <Panel title="Give a bouquet" onClose={onClose}>
      <div className="grid justify-items-center"><SceneCanvas scene={scene} className="w-[160px]" /></div>
      <ChoiceGroup label="Background" choices={SWATCHES} value={background} onChange={setBackground} />
      <ChoiceGroup label="Greeting" choices={GREETINGS} value={greeting} onChange={setGreeting} />
      <section className="grid gap-4">
        <p className="text-sm text-muted">The bouquet leaves your collection. You cannot take a gift back.</p>
        <form onSubmit={sendToPlayer} className="grid gap-2">
          <label className="grid gap-1 text-sm">
            Name of the player
            <input name="name" required maxLength={40} placeholder="Rosy Meadow" autoComplete="off" className="field" />
          </label>
          <button className="btn" disabled={busy}>Send to their mailbox</button>
          <p role="status" className="text-sm">{notice && notice.key > openedAt ? notice.text : ""}</p>
        </form>
        <p className="text-center text-sm text-muted">or, for somebody who does not play</p>
        <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => send(null)}>Make a gift link</button>
      </section>
    </Panel>
  );
}
