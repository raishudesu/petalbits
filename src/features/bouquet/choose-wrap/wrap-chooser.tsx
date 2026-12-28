"use client";

import { spritesOf } from "@/shared/scene/manifest";
import { BACKGROUNDS, type Bouquet, type Scene } from "@/shared/scene/scene";
import { ChoiceGroup } from "@/shared/ui/choice-group";

type Look = Pick<Bouquet, "wrap"> & Pick<Scene, "background">;

export function WrapChooser({ wrap, background, onChange }: Look & { onChange: (change: Partial<Look>) => void }) {
  return (
    <div className="grid gap-6">
      <ChoiceGroup label="Wrapping" choices={spritesOf("wrap")} value={wrap} onChange={(id) => onChange({ wrap: id })} />
      <ChoiceGroup
        label="Background"
        choices={BACKGROUNDS.map(({ id, name, color }) => ({ id, name, swatch: color }))}
        value={background}
        onChange={(id) => onChange({ background: id })}
      />
    </div>
  );
}
