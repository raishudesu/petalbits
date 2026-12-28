/**
 * The farm, one character per 16 pixel tile.
 * . grass   , path   ~ water   # one of the 24 plots   f fence   S where the player starts, on a path
 * Objects stand on the bottom center of their tile:
 * H house   T tree   C cherry tree   b bush   m mailbox   x shipping crate
 */
export const FARM = [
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
];

export const tileAt = (x: number, y: number) => FARM[y]?.[x];

export function findTile(kind: string) {
  const y = FARM.findIndex((row) => row.includes(kind));
  return { x: FARM[y].indexOf(kind), y };
}

const PLOT_ROWS = 3;

/** Plots are numbered down each column, so the first 6 form a neat bed. */
export function plotTile(number: number) {
  const first = findTile("#");
  return { x: first.x + Math.floor((number - 1) / PLOT_ROWS), y: first.y + ((number - 1) % PLOT_ROWS) };
}

export function plotAt(x: number, y: number): number | null {
  const first = findTile("#");
  return tileAt(x, y) === "#" ? (x - first.x) * PLOT_ROWS + (y - first.y) + 1 : null;
}

/** Tile sheet column from the sides that continue the same terrain. */
export const joinMask = (up: boolean, right: boolean, down: boolean, left: boolean) =>
  (up ? 1 : 0) + (right ? 2 : 0) + (down ? 4 : 0) + (left ? 8 : 0);

/** Which neighbors continue the same path, water or fence. */
export function joins(x: number, y: number): number {
  const kind = (tile?: string) => (tile === "S" ? "," : tile);
  const own = kind(tileAt(x, y));
  // Terrain runs on past the edge of the map.
  const same = (nx: number, ny: number) => (tileAt(nx, ny) === undefined ? own !== "f" : kind(tileAt(nx, ny)) === own);
  return joinMask(same(x, y - 1), same(x + 1, y), same(x, y + 1), same(x - 1, y));
}
