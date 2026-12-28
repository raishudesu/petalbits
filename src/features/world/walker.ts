import type { RampGroup } from "@/shared/scene/manifest";
import type { Avatar } from "@/shared/scene/scene";
import { loadImage, newCanvas, recolor } from "@/shared/scene/sprite-pixels";

/** The small walking avatar: 3 rows (down, up, side) of 3 frames (standing, left step, right step). */
export const WALKER = { frameWidth: 16, frameHeight: 24, columns: 3, rows: 3 };

export async function drawWalker(avatar: Avatar): Promise<HTMLCanvasElement> {
  // Back to front.
  const layers: { file: string; group?: RampGroup; ramp?: string }[] = [
    { file: "body", group: "skin", ramp: avatar.skin },
    { file: `outfit-${avatar.outfit}`, group: "outfit", ramp: avatar.outfitColor },
    ...(avatar.glasses ? [{ file: `glasses-${avatar.glasses}` }] : []),
    { file: `hair-${avatar.hair}`, group: "hair", ramp: avatar.hairColor },
    ...(avatar.hat ? [{ file: `hat-${avatar.hat}` }] : []),
  ];
  const loaded = await Promise.all(layers.map(({ file }) => loadImage(`/world/walker/${file}.png`)));
  const canvas = newCanvas(WALKER.frameWidth * WALKER.columns, WALKER.frameHeight * WALKER.rows);
  const ctx = canvas.getContext("2d")!;
  layers.forEach(({ group, ramp }, i) => ctx.drawImage(group && ramp ? recolor(loaded[i], group, ramp) : loaded[i], 0, 0));
  return canvas;
}
