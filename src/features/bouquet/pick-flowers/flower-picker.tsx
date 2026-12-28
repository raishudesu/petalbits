"use client";

import { type SpriteType, spritesOf } from "@/shared/scene/manifest";
import type { Bouquet } from "@/shared/scene/scene";
import { SpriteImage } from "@/shared/scene/sprite-image";
import { addSprite, countSprite, freeSlot, removeSprite, stemsLeft } from "./pick-flowers";

const GROUPS: { type: SpriteType; label: string }[] = [
  { type: "flower", label: "Main flowers" },
  { type: "filler", label: "Little fillers" },
  { type: "greenery", label: "Greenery" },
];

export function FlowerPicker({ slots, stock, onChange }: {
  slots: Bouquet["slots"];
  /** Stems the player owns, by sprite ID, including those in this bouquet. */
  stock: Record<string, number>;
  onChange: (slots: Bouquet["slots"]) => void;
}) {
  // Stems in the bouquet stay listed even when they were sold meanwhile, so they can be taken out.
  const groups = GROUPS.map(({ type, label }) => ({
    type, label, sprites: spritesOf(type).filter((sprite) => stock[sprite.id] || countSprite(slots, sprite)),
  })).filter(({ sprites }) => sprites.length > 0);
  if (groups.length === 0) return <p className="text-sm text-muted">You have no flowers yet. Harvest some on your farm first.</p>;
  return (
    <div className="grid gap-8">
      {groups.map(({ type, label, sprites }) => {
        const full = freeSlot(slots, sprites[0]) < 0;
        return (
          <section key={type}>
            <h3 className="micro-label mb-3">
              {label} {full && <span className="text-clay">(full, remove one to add another)</span>}
            </h3>
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {sprites.map((sprite) => {
                const count = countSprite(slots, sprite);
                const left = stemsLeft(stock, slots, sprite);
                return (
                  <li key={sprite.id} className="card grid justify-items-center gap-2 p-3">
                    <div className="grid h-20 place-items-center"><SpriteImage sprite={sprite} scale={2} /></div>
                    <span className="text-sm">{sprite.name}</span>
                    <span className="micro-label">{left} left</span>
                    <div className="flex items-center gap-2">
                      <button type="button" className="btn btn-quiet btn-round" aria-label={`Remove ${sprite.name}`}
                        disabled={count === 0} onClick={() => onChange(removeSprite(slots, sprite))}>−</button>
                      <span aria-live="polite" className={`min-w-5 text-center font-mono ${count > 0 ? "font-bold" : "text-muted"}`}>{count}</span>
                      <button type="button" className="btn btn-round" aria-label={`Add ${sprite.name}`}
                        disabled={full || left === 0} onClick={() => onChange(addSprite(slots, sprite))}>+</button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
