import { CANVAS, findSprite, RAMPS, RECOLOR_KEYS, SLOTS, slotSprite, type Sprite, type SpriteType, spriteUrl } from "./manifest";
import { BACKGROUNDS, isGreenerySlot, type Scene } from "./scene";

type Layer = { sprite: Sprite; file: string; ramp?: string; x: number; y: number; flip: boolean };

const images = new Map<string, Promise<HTMLImageElement>>();

function loadImage(file: string) {
  let image = images.get(file);
  if (!image) {
    image = new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`Could not load sprite ${file}`));
      el.src = spriteUrl(file);
    });
    images.set(file, image);
    image.catch(() => images.delete(file)); // Allow a retry.
  }
  return image;
}

const toRgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

function newCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

const recolored = new Map<string, HTMLCanvasElement>();

function recolor(image: HTMLImageElement, { sprite, file, ramp }: Layer) {
  if (!sprite.recolor || !ramp) return image;
  const cacheKey = `${file}:${ramp}`;
  const cached = recolored.get(cacheKey);
  if (cached) return cached;

  const target = RAMPS[sprite.recolor].find((r) => r.id === ramp)!.colors.map(toRgb);
  const swaps = new Map(RECOLOR_KEYS[sprite.recolor].map((key, i) => [toRgb(key).join(), target[i]]));
  const canvas = newCanvas(sprite.width, sprite.height);
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const color = swaps.get(`${pixels.data[i]},${pixels.data[i + 1]},${pixels.data[i + 2]}`);
    if (color) pixels.data.set(color, i);
  }
  ctx.putImageData(pixels, 0, 0);
  recolored.set(cacheKey, canvas);
  return canvas;
}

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
  const loaded = await Promise.all(layers.map((layer) => loadImage(layer.file)));
  const canvas = newCanvas(CANVAS.width, CANVAS.height);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = BACKGROUNDS.find((b) => b.id === scene.background)!.color;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  layers.forEach((layer, i) => {
    const image = recolor(loaded[i], layer);
    ctx.save();
    ctx.translate(layer.x + (layer.flip ? layer.sprite.width : 0), layer.y);
    if (layer.flip) ctx.scale(-1, 1);
    ctx.drawImage(image, 0, 0);
    ctx.restore();
  });
  return canvas;
}
