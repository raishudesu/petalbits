"use client";

import { RAMPS, type RampGroup, spritesOf } from "@/shared/scene/manifest";
import { withPrices } from "@/shared/game/wardrobe";
import type { Avatar } from "@/shared/scene/scene";
import { ChoiceGroup } from "@/shared/ui/choice-group";
import { randomAvatar } from "./random-avatar";

const swatches = (group: RampGroup) => RAMPS[group].map(({ id, name, colors }) => ({ id, name, swatch: colors[1] }));
const NONE = { id: "", name: "None" };

export function AvatarEditor({ avatar, owned, onChange }: { avatar: Avatar; owned: string[]; onChange: (avatar: Avatar) => void }) {
  const set = (key: keyof Avatar) => (id: string) => onChange({ ...avatar, [key]: id || null });
  return (
    <div className="grid gap-6">
      <button type="button" className="btn btn-quiet justify-self-start" onClick={() => onChange(randomAvatar(owned))}>Surprise me</button>
      <ChoiceGroup label="Skin" choices={swatches("skin")} value={avatar.skin} onChange={set("skin")} />
      <ChoiceGroup label="Hair" choices={spritesOf("hair")} value={avatar.hair} onChange={set("hair")} />
      <ChoiceGroup label="Hair color" choices={swatches("hair")} value={avatar.hairColor} onChange={set("hairColor")} />
      <ChoiceGroup label="Expression" choices={spritesOf("face")} value={avatar.face} onChange={set("face")} />
      <ChoiceGroup label="Hat" choices={[NONE, ...withPrices("hat", spritesOf("hat"), owned)]} value={avatar.hat ?? ""} onChange={set("hat")} />
      <ChoiceGroup label="Glasses" choices={[NONE, ...withPrices("glasses", spritesOf("glasses"), owned)]} value={avatar.glasses ?? ""} onChange={set("glasses")} />
      <ChoiceGroup label="Outfit" choices={withPrices("outfit", spritesOf("outfit"), owned)} value={avatar.outfit} onChange={set("outfit")} />
      <ChoiceGroup label="Outfit color" choices={swatches("outfit")} value={avatar.outfitColor} onChange={set("outfitColor")} />
    </div>
  );
}
