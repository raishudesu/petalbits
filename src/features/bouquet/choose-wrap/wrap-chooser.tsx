"use client";

import { spritesOf } from "@/shared/scene/manifest";
import { ChoiceGroup } from "@/shared/ui/choice-group";

export function WrapChooser({ wrap, onChange }: { wrap: string; onChange: (wrap: string) => void }) {
  return <ChoiceGroup label="Wrapping" choices={spritesOf("wrap")} value={wrap} onChange={onChange} />;
}
