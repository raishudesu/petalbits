import { RAMPS, RECOLOR_KEYS, type RampGroup } from "./manifest";

const images = new Map<string, Promise<HTMLImageElement>>();

export function loadImage(url: string) {
  let image = images.get(url);
  if (!image) {
    image = new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`Could not load sprite ${url}`));
      el.src = url;
    });
    images.set(url, image);
    image.catch(() => images.delete(url)); // Allow a retry.
  }
  return image;
}

export function newCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

const toRgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

const recolored = new Map<string, HTMLCanvasElement>();

/** Swaps the key colors of a sprite for a ramp, such as brown hair. */
export function recolor(image: HTMLImageElement, group: RampGroup, ramp: string) {
  const cacheKey = `${image.src}:${ramp}`;
  const cached = recolored.get(cacheKey);
  if (cached) return cached;

  const target = RAMPS[group].find((r) => r.id === ramp)!.colors.map(toRgb);
  const swaps = new Map(RECOLOR_KEYS[group].map((key, i) => [toRgb(key).join(), target[i]]));
  const canvas = newCanvas(image.naturalWidth, image.naturalHeight);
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
