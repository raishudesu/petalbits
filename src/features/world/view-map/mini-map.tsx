import { useEffect, useRef } from "react";
import { type Place, playerPosition, toggleMap, useGame } from "@/shared/game/farm-store";
import type { TileMap } from "../tile-map";
import { drawWalker, WALKER } from "../walker";
import { drawMap, SCALE } from "./draw-map";

export type Region = { place: Place; name: string; map: TileMap; labels: { tile: string; text: string }[] };

const HEAD_HEIGHT = 15; // The part of the walker above the shoulders.

function RegionPicture({ region: { map, labels }, here }: { region: Region; here: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => drawMap(canvas.current!.getContext("2d")!, map), [map]);
  return (
    <div className={`relative first:[&>canvas]:rounded-bl-md last:[&>canvas]:rounded-br-md max-sm:[&>canvas]:rounded-b-md ${here ? "z-10" : "max-sm:hidden"}`}>
      <canvas ref={canvas} width={map.width * SCALE} height={map.height * SCALE} className="pixelated block" />
      {labels.map(({ tile, text }) => {
        const { x, y } = map.findTile(tile);
        return (
          <span key={tile} style={{ left: (x + 0.5) * SCALE, top: (y - 2) * SCALE }}
            className="absolute -translate-x-1/2 -translate-y-full rounded-sm bg-paper/90 px-0.5 font-pixel text-[9px] leading-3 whitespace-nowrap">
            {text}
          </span>
        );
      })}
      {here && <Pin />}
    </div>
  );
}

/** The player's own head. Its point stands where the player stands, on every frame. */
function Pin() {
  const { avatar } = useGame();
  const pin = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let stale = false;
    drawWalker(avatar).then((image) => {
      const ctx = stale ? null : head.current?.getContext("2d");
      ctx?.clearRect(0, 0, WALKER.frameWidth, HEAD_HEIGHT);
      ctx?.drawImage(image, 0, 0);
    }, console.error);
    return () => {
      stale = true;
    };
  }, [avatar]);

  useEffect(() => {
    let frame = 0;
    // Moves the element itself, because rendering React on every frame would slow the game down.
    const follow = () => {
      const { x, y } = playerPosition;
      pin.current!.style.transform = `translate(${Math.round(x * SCALE)}px, ${Math.round(y * SCALE)}px)`;
      frame = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div ref={pin} data-testid="you" className="absolute top-0 left-0 size-0">
      <div className="absolute bottom-0 left-0 grid -translate-x-1/2 justify-items-center">
        <canvas ref={head} width={WALKER.frameWidth} height={HEAD_HEIGHT} className="pixelated block" />
        <span className="-mt-px size-0 border-x-4 border-t-[6px] border-x-transparent border-t-ink" />
      </div>
    </div>
  );
}

/**
 * Always on screen until the player hides it. The places stand side by side from west to east. Phones show only the place
 * the player is in, because the whole map would cover the plots.
 */
export function MiniMap({ regions }: { regions: Region[] }) {
  const { place, mapHidden } = useGame();
  if (mapHidden) {
    return <button type="button" className="btn justify-self-start" onClick={toggleMap}>Show map</button>;
  }
  return (
    <section aria-label="Map" className="panel w-fit">
      <div className="flex items-center justify-between gap-2 py-1 pr-1 pl-2 font-pixel text-xs">
        <p><span className="max-sm:sr-only">You are here: </span>{regions.find((region) => region.place === place)!.name}</p>
        <button type="button" className="btn btn-quiet" onClick={toggleMap}>Hide</button>
      </div>
      <div className="flex border-t-2 border-ink" aria-hidden="true">
        {regions.map((region) => <RegionPicture key={region.place} region={region} here={region.place === place} />)}
      </div>
    </section>
  );
}
