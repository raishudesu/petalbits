import { TileMap } from "../tile-map";

/**
 * The farm, one character per 16 pixel tile.
 * . grass   , path   ~ water   # one of the 24 plots   f fence   S where the player starts, on a path
 * Objects stand on the bottom center of their tile:
 * H house   T tree   C cherry tree   b bush   m mailbox   x shipping crate
 */
export const FARM = new TileMap([
  "........................................",
  "T.T.T.T.T.T.T.T.T.T.T.T.T.T.T.T.T.T.T.T.",
  ".T.T.T.T.T.T.T.T.T.T.T.T.T.T.T.T.T.T.T.T",
  "........................................",
  "T...............fffffffffffff..b.......T",
  "................f...........f......b....",
  "T...............f.########..f....T.....T",
  ".........H......f.########..f...........",
  "T.....bb.,..m...f.########..f.......T..T",
  ".........S....x.f...........f...T.......",
  "T........,......fffff,,ffffff..........T",
  "...T.....,...........,,.................",
  "T........,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,",
  ".........,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,",
  "T...T.......................,,.........T",
  "............................,,..........",
  "T.........................b.,,......C..T",
  "....b...~~~~~.....C.........,,..C.......",
  "T.....~~~~~~~~..........C...,,.........T",
  "......~~~~~~~~..............,,..........",
  "T.....~~~~~~~~..............,,.b..C....T",
  "......~~~~~~~~..............,,..........",
  "T.....~~~~~~~~..............,,.......C.T",
  "........~~~~~...........T...............",
  "T....b........b.....C...........C..b...T",
  "........................................",
  "T......................................T",
  "T.T.T.T.T.T.T.T.T.T.T.T.T.T.T.T.T.T.T.T.",
]);

const PLOT_ROWS = 3;

/** Plots are numbered down each column, so the first 6 form a neat bed. */
export function plotTile(number: number) {
  const first = FARM.findTile("#");
  return { x: first.x + Math.floor((number - 1) / PLOT_ROWS), y: first.y + ((number - 1) % PLOT_ROWS) };
}

export function plotAt(x: number, y: number): number | null {
  const first = FARM.findTile("#");
  return FARM.tileAt(x, y) === "#" ? (x - first.x) * PLOT_ROWS + (y - first.y) + 1 : null;
}
