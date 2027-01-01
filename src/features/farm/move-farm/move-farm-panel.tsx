import { type ChangeEvent, useRef, useState } from "react";
import { download } from "@/shared/download";
import { levelForXp } from "@/shared/game/catalog";
import { exportSave, finishGuide, importSave, parseSave, type Save, useGame } from "@/shared/game/farm-store";
import { Panel } from "@/shared/ui/panel";

const describe = ({ xp, coins }: Pick<Save, "xp" | "coins">) => `level ${levelForXp(xp)} with ${coins.toLocaleString("en")} coins`;

/** Takes the farm to another browser as a file. */
export function MoveFarmPanel({ onClose }: { onClose: () => void }) {
  const { farm } = useGame();
  const input = useRef<HTMLInputElement>(null);
  const [found, setFound] = useState<Save | null>(null);
  const [error, setError] = useState("");
  if (!farm) return null;

  function save() {
    const text = exportSave();
    if (text) download(new Blob([text], { type: "application/json" }), "petalbits-farm.json");
  }

  async function choose({ target }: ChangeEvent<HTMLInputElement>) {
    const file = target.files?.[0];
    if (!file) return;
    const read = parseSave(await file.text().catch(() => ""));
    target.value = ""; // Choosing the same file again must count as a change.
    setFound(read);
    setError(read ? "" : "This is not a Petalbits farm file. Your farm here is unchanged.");
  }

  function replace() {
    if (!importSave(found!)) return setError("The farm could not be saved in this browser. Your farm here is unchanged.");
    finishGuide(); // Whoever brings a farm knows the game.
    location.reload(); // The world on screen still shows the old farm.
  }

  return (
    <Panel title="Move your farm" onClose={onClose}>
      <section className="grid justify-items-start gap-3">
        <h3 className="micro-label">From this browser</h3>
        <p className="text-sm">Your farm is saved only in this browser. Export it to a file to keep a copy, or to play on in another browser.</p>
        <button type="button" className="btn" onClick={save}>Export farm</button>
      </section>
      <section className="grid justify-items-start gap-3">
        <h3 className="micro-label">To this browser</h3>
        <p className="text-sm">Import a farm file that you exported in another browser. From then on, each browser has its own copy.</p>
        <input ref={input} type="file" accept=".json,application/json" aria-label="Farm file" hidden onChange={choose} />
        {found ? (
          <>
            <p className="text-sm">
              Replace your farm here, {describe(farm)}, with the one in the file, {describe(found)}? You cannot undo this.
            </p>
            <div className="flex flex-wrap gap-2">
              {/* First and focused, so a second Enter never replaces a farm. */}
              <button type="button" className="btn" autoFocus onClick={() => setFound(null)}>Keep my farm</button>
              <button type="button" className="btn btn-quiet" onClick={replace}>Yes, replace it</button>
            </div>
          </>
        ) : <button type="button" className="btn btn-quiet" onClick={() => input.current!.click()}>Import farm</button>}
        {error && <p role="alert" className="text-sm text-clay">{error}</p>}
      </section>
    </Panel>
  );
}
