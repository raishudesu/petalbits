import { useState } from "react";
import { openGift, useGame } from "@/shared/game/farm-store";
import { type Gift, greetingOf, senderOf } from "@/shared/game/gifts";
import { BouquetPicture } from "@/shared/scene/bouquet-picture";
import { NameForm } from "@/shared/ui/name-form";
import { Panel } from "@/shared/ui/panel";
import { GiftReveal } from "./gift-reveal";

function LinkRow({ gift }: { gift: Gift }) {
  const { avatar } = useGame();
  const [copied, setCopied] = useState("");
  const url = `${location.origin}/g/${gift.id}`;
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied("Copied!");
    } catch {
      setCopied("Select the link and copy it.");
    }
  }
  return (
    <li className="card flex items-center gap-3 p-2">
      <BouquetPicture bouquet={gift} avatar={avatar} />
      <div className="grid min-w-0 flex-1 gap-2 text-sm">
        <span>{greetingOf(gift)}</span>
        <input aria-label="Gift link" readOnly value={url} onFocus={(event) => event.target.select()}
          className="field min-h-9 w-full px-2 text-xs" />
        <div className="flex items-center gap-2">
          <button type="button" className="btn btn-quiet" onClick={copy}>Copy link</button>
          <span role="status">{copied}</span>
        </div>
      </div>
    </li>
  );
}

export function MailboxPanel({ onClose }: { onClose: () => void }) {
  const { farm, notice } = useGame();
  const [openedAt] = useState(notice?.key ?? 0);
  // A copy, because the opened gift leaves the mailbox.
  const [gift, setGift] = useState<Gift | null>(null);
  if (!farm) return null;
  return (
    <Panel title="Mailbox" onClose={onClose}>
      {gift ? (
        <>
          <GiftReveal key={gift.id} gift={gift} onOpen={() => openGift(gift.id)} />
          <button type="button" className="btn btn-quiet justify-self-center" onClick={() => setGift(null)}>Back to the mailbox</button>
        </>
      ) : (
        <>
          <section>
            <h3 className="micro-label mb-2">Gifts for you</h3>
            {farm.mail.length === 0 && <p className="text-sm text-muted">No gifts right now.</p>}
            <ul className="grid gap-2">
              {farm.mail.map((mail) => (
                <li key={mail.id} className="card flex items-center justify-between gap-3 p-3 text-sm">
                  A gift from {senderOf(mail)}
                  <button type="button" className="btn" onClick={() => setGift(mail)}>Take it out</button>
                </li>
              ))}
            </ul>
          </section>
          {farm.links.length > 0 && (
            <section>
              <h3 className="micro-label mb-2">Gift links you made</h3>
              <p className="mb-2 text-sm text-muted">Anybody with the link can open the gift, also without an account.</p>
              <ul className="grid gap-2">{farm.links.map((link) => <LinkRow key={link.id} gift={link} />)}</ul>
            </section>
          )}
          <section>
            <h3 className="micro-label mb-2">Your name</h3>
            {farm.name
              ? <p className="text-sm">Friends send gifts to <strong>{farm.name}</strong>.</p>
              : <NameForm />}
          </section>
        </>
      )}
      <p role="status" className="text-sm">{notice && notice.key > openedAt ? notice.text : ""}</p>
    </Panel>
  );
}
