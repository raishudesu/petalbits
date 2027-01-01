import { useState } from "react";
import { FREE_SEEDS_A_DAY, MIN_BLOOMS, NPC_BOUQUET_MULTIPLIER, WATERING_CUT } from "@/shared/game/catalog";
import { finishGuide } from "@/shared/game/farm-store";
import { STALL_SLOTS } from "@/shared/game/stall";
import { findSprite } from "@/shared/scene/manifest";
import { SpriteImage } from "@/shared/scene/sprite-image";
import { Panel } from "@/shared/ui/panel";

const STEPS = [
  { title: "Welcome to Petalbits!", flower: "lily", lines: [
    "This little farm is yours. Grow flowers, tie them into bouquets, and sell them in town.",
    "Take your time. Flowers never wither, and they keep growing while you are away.",
  ] },
  { title: "Walk around", flower: "tulip", lines: [
    "Walk with WASD or the arrow keys, or hold the mouse button where you want to go. On a touch screen, use the stick.",
    "Press E, or the Use button on a touch screen, to use what is in front of you. You can also tap it.",
  ] },
  { title: "Choose your look", flower: "rose", lines: [
    "Open Look at the top of the screen to change your hair, face, clothes and colors, then press Save look.",
    "Many choices are free. Some outfits, hats and glasses cost coins, but only once.",
  ] },
  { title: "Grow flowers", flower: "daisy", lines: [
    `Get seeds in the Shop. ${FREE_SEEDS_A_DAY} daisy seeds are free every day.`,
    "Pick a seed at the bottom of the screen, then tap an empty plot in the brown field to plant it.",
    `Tap the plant again to water it, which cuts the waiting time by ${WATERING_CUT * 100}%. When it sparkles, tap it to harvest.`,
  ] },
  { title: "Make bouquets", flower: "peony", lines: [
    `Open Bouquet when you have at least ${MIN_BLOOMS} flowers. Pick them, arrange them and choose a wrap.`,
    "You can save any bouquet as a picture from the Shop.",
  ] },
  { title: "Earn coins", flower: "sunflower", lines: [
    `Sell flowers in the Shop. It pays ${NPC_BOUQUET_MULTIPLIER} times as much for them in a bouquet.`,
    `For even more, follow the road east to town and put up to ${STALL_SLOTS} bouquets on your stall. Customers need some time, so come back to collect your coins.`,
    "Harvests and bouquets also give XP. Each new level unlocks new seeds.",
  ] },
];

/** The guide for new players. Seeing the last step finishes it for good. */
export function HowToPlayPanel({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState(0);
  const { title, flower, lines } = STEPS[step];
  const last = step === STEPS.length - 1;

  function next() {
    if (last) return onClose();
    setStep(step + 1);
    if (step + 1 === STEPS.length - 1) finishGuide();
  }

  return (
    <Panel title="How to play" onClose={onClose}>
      <div aria-live="polite" className="grid min-h-72 content-start justify-items-center gap-4">
        <SpriteImage sprite={findSprite("flower", flower)!} scale={3} />
        <h3 className="font-pixel text-lg">{title}</h3>
        <div className="grid gap-3">{lines.map((line) => <p key={line}>{line}</p>)}</div>
      </div>
      <div className="flex items-center justify-between gap-2">
        <button type="button" className="btn btn-quiet" disabled={step === 0} onClick={() => setStep(step - 1)}>Back</button>
        <span className="font-pixel text-sm">{step + 1} of {STEPS.length}</span>
        <button type="button" className="btn" onClick={next}>{last ? "Start playing" : "Next"}</button>
      </div>
    </Panel>
  );
}
