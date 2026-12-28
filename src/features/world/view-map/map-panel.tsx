import { useEffect, useRef, useState } from "react";
import { type Place, playerPosition, useGame } from "@/shared/game/farm-store";
import { Panel } from "@/shared/ui/panel";
import type { TileMap } from "../tile-map";
import { drawMap, SCALE } from "./draw-map";

export type Region = { place: Place; name: string; map: TileMap; labels: { tile: string; text: string }[] };

function RegionPicture({ region: { map, labels }, player }: { region: Region; player: { x: number; y: number } | null }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => drawMap(canvas.current!.getContext("2d")!, map), [map]);
  const at = (x: number, y: number) => ({ left: `${(x / map.width) * 100}%`, top: `${(y / map.height) * 100}%` });
  return (
    <div className="relative">
      <canvas ref={canvas} width={map.width * SCALE} height={map.height * SCALE} aria-hidden="true" className="pixelated block w-full" />
      {labels.map(({ tile, text }) => {
        const { x, y } = map.findTile(tile); // Above the building, so the marker in front of it stays visible.
        return (
          <span key={tile} style={at(x + 0.5, y - 2)} className="absolute -translate-x-1/2 -translate-y-full rounded-sm bg-paper/90 px-1 font-pixel text-[10px] leading-4 whitespace-nowrap">
            {text}
          </span>
        );
      })}
      {player && (
        <span data-testid="you" style={at(player.x, player.y)} aria-hidden="true"
          className="absolute size-3 -translate-1/2 rounded-full border-2 border-paper bg-rose outline-2 outline-ink motion-safe:animate-pulse" />
      )}
    </div>
  );
}

/** The places of the world from west to east. */
export function MapPanel({ regions, onClose }: { regions: Region[]; onClose: () => void }) {
  const { place } = useGame();
  const [player] = useState(() => ({ ...playerPosition })); // Nobody walks while a menu is open.
  return (
    <Panel title="Map" onClose={onClose}>
      <div className="grid gap-3">
        <ul className="grid grid-cols-2 overflow-hidden rounded-lg border-2 border-ink">
          {regions.map((region) => (
            <li key={region.place} aria-current={region.place === place ? "location" : undefined}>
              <h3 className="border-b-2 border-ink py-1 text-center font-pixel text-sm">{region.name}</h3>
              <RegionPicture region={region} player={region.place === place ? player : null} />
            </li>
          ))}
        </ul>
        <p className="flex items-center gap-2 text-sm">
          <span aria-hidden="true" className="size-3 shrink-0 rounded-full border-2 border-paper bg-rose outline-2 outline-ink" />
          You are here: {regions.find((region) => region.place === place)?.name}
        </p>
        <p className="text-sm text-muted">Follow the road to walk from one place to the other.</p>
      </div>
    </Panel>
  );
}
