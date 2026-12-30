import { useEffect, useState } from "react";
import { useGame } from "@/shared/game/farm-store";
import { nextTip } from "./next-tip";

export function TipCard() {
  const { farm, place } = useGame();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const tip = farm && place === "farm" && nextTip(farm, now);
  return tip && <p className="rounded-md bg-ink/80 px-3 py-2 text-center font-pixel text-sm text-white">{tip}</p>;
}
