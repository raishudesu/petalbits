import { LEVEL_XP, levelForXp, MAX_LEVEL } from "@/shared/game/catalog";
import { useGame } from "@/shared/game/farm-store";

export function ProgressCard() {
  const { farm } = useGame();
  if (!farm) return null;
  const level = levelForXp(farm.xp);
  const from = LEVEL_XP[level - 1];
  const to = LEVEL_XP[level];
  return (
    <section aria-label="Your progress" className="grid w-44 shrink-0 gap-1.5 rounded-lg border-2 border-ink bg-paper px-3 py-2 font-pixel text-sm">
      <p className="flex justify-between">
        <span>Level {level}</span>
        <span data-testid="coins">{farm.coins.toLocaleString("en")} coins</span>
      </p>
      {level < MAX_LEVEL ? (
        <>
          <progress className="xp-bar" aria-label="Progress to the next level" max={to - from} value={farm.xp - from} />
          <p className="text-xs text-muted">{farm.xp - from} / {to - from} XP</p>
        </>
      ) : <p className="text-xs text-muted">Every seed unlocked</p>}
    </section>
  );
}
