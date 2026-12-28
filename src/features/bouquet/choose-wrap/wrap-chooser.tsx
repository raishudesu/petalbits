"use client";

import { spritesOf } from "@/shared/scene/manifest";
import { withPrices } from "@/shared/game/wardrobe";
import { ChoiceGroup } from "@/shared/ui/choice-group";

export function WrapChooser({ wrap, owned, onChange }: { wrap: string; owned: string[]; onChange: (wrap: string) => void }) {
  return <ChoiceGroup label="Wrapping" choices={withPrices("wrap", spritesOf("wrap"), owned)} value={wrap} onChange={onChange} />;
}
