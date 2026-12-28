import { CANVAS, findSprite, SLOTS, slotSprite, type Sprite, type SpriteType, spriteUrl } from "./manifest";
import { BACKGROUNDS, isGreenerySlot, type Scene } from "./scene";
import { loadImage, newCanvas, recolor } from "./sprite-pixels";

type Layer = { sprite: Sprite; file: string; ramp?: string; x: number; y: number; flip: boolean };

/** Back to front. Must match "Layer order" in docs/ASSET_SPEC.md. */
function layersOf({ avatar, bouquet: { wrap, slots } }: Scene): Layer[] {
  const full = (type: SpriteType, id: string, part = "main", ramp?: string): Layer => {
    const sprite = findSprite(type, id)!;
    return { sprite, file: sprite.files[part], ramp, x: 0, y: 0, flip: false };
  };
  const worn = (type: SpriteType, id: string | null) => (id ? [full(type, id)] : []);
  const placed = (greenery: boolean) =>
    slots.flatMap((id, i): Layer[] => {
      if (id === null || isGreenerySlot(i) !== greenery) return [];
      const slot = SLOTS[i];
      const sprite = slotSprite(slot, id)!;
      const x = slot.x - sprite.width / 2;
      const y = slot.y - sprite.height / 2;
      return [{ sprite, file: sprite.files.main, x, y, flip: slot.flip }];
    });
  return [
    full("hair", avatar.hair, "back", avatar.hairColor),
    full("avatar", "body", "main", avatar.skin),
    full("outfit", avatar.outfit, "main", avatar.outfitColor),
    full("face", avatar.face),
    ...worn("glasses", avatar.glasses),
    full("hair", avatar.hair, "front", avatar.hairColor),
    ...worn("hat", avatar.hat),
    full("wrap", wrap, "back"),
    ...placed(true),
    ...placed(false),
    full("wrap", wrap, "front"),
    full("ribbon", "bow"),
    full("outfit", avatar.outfit, "sleeves", avatar.outfitColor),
    full("avatar", "hands", "main", avatar.skin),
  ];
}

/** Draws a scene at 1x. */
export async function renderScene(scene: Scene): Promise<HTMLCanvasElement> {
  const layers = layersOf(scene);
  const loaded = await Promise.all(layers.map((layer) => loadImage(spriteUrl(layer.file))));
  const canvas = newCanvas(CANVAS.width, CANVAS.height);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = BACKGROUNDS.find((b) => b.id === scene.background)!.color;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  layers.forEach((layer, i) => {
    const { sprite: { recolor: group }, ramp } = layer;
    const image = group && ramp ? recolor(loaded[i], group, ramp) : loaded[i];
    ctx.save();
    ctx.translate(layer.x + (layer.flip ? layer.sprite.width : 0), layer.y);
    if (layer.flip) ctx.scale(-1, 1);
    ctx.drawImage(image, 0, 0);
    ctx.restore();
  });
  return canvas;
}
