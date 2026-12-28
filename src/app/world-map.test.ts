import { expect, test } from "vitest";
import { TOWN } from "@/features/world/visit-town/town-map";
import { FARM } from "@/features/world/walk-farm/farm-map";
import { drawMap, SCALE } from "@/features/world/view-map/draw-map";

test("every tile and picture of both places has a color", () => {
  for (const map of [FARM, TOWN]) {
    let filled = 0;
    const ctx = {
      set fillStyle(color: string | undefined) {
        expect(color).toMatch(/^#[0-9a-f]{6}$/);
      },
      fillRect: (_x: number, _y: number, width: number, height: number) => {
        if (width === SCALE) filled += width * height;
      },
    };
    drawMap(ctx as unknown as CanvasRenderingContext2D, map);
    expect(filled).toBe(map.width * map.height * SCALE ** 2);
  }
});
