"use client";

import { useMemo, useState } from "react";
import { type Gift, greetingOf, sceneOf, senderOf } from "@/shared/game/gifts";
import { findSprite, spriteUrl } from "@/shared/scene/manifest";
import { SceneCanvas } from "@/shared/scene/scene-canvas";

const PETALS = Array.from({ length: 14 }, (_, i) => ({
  left: `${(i * 37) % 100}%`,
  animationDelay: `${(i % 7) * 0.35}s`,
  animationDuration: `${4 + (i % 4)}s`,
}));

/** A closed bouquet that opens on a tap. `onOpen` can keep it closed by returning false. */
export function GiftReveal({ gift, onOpen }: { gift: Gift; onOpen?: () => Promise<boolean> }) {
  const [stage, setStage] = useState<"closed" | "opening" | "open">("closed");
  const scene = useMemo(() => sceneOf(gift), [gift]);

  async function open() {
    setStage("opening");
    setStage(!onOpen || (await onOpen()) ? "open" : "closed");
  }

  if (stage === "open") {
    return (
      <>
        <div className="petals" aria-hidden="true">{PETALS.map((style, i) => <span key={i} style={style} />)}</div>
        <article className="gift-pop grid justify-items-center gap-5 text-center">
          <h2 ref={(heading) => heading?.focus()} tabIndex={-1} className="font-pixel text-2xl outline-none">{greetingOf(gift)}</h2>
          <SceneCanvas scene={scene} className="w-[320px]" />
          <p>From {senderOf(gift)}</p>
        </article>
      </>
    );
  }
  const wrap = findSprite("wrap", gift.wrap)!;
  return (
    <div className="grid justify-items-center gap-5 text-center">
      <h2 className="font-pixel text-2xl">A gift for you!</h2>
      <div className="gift-wobble relative h-[240px] w-[320px] overflow-hidden" aria-hidden="true">
        {[wrap.files.back, wrap.files.front, findSprite("ribbon", "bow")!.files.main].map((file) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={file} src={spriteUrl(file)} alt="" className="pixelated absolute -top-[160px] left-0 w-[320px] max-w-none" />
        ))}
      </div>
      <p>From {senderOf(gift)}</p>
      <button type="button" className="btn" disabled={stage === "opening"} onClick={open}>Open your gift</button>
    </div>
  );
}
