/** Tile sheet column from the sides that continue the same terrain. */
export const joinMask = (up: boolean, right: boolean, down: boolean, left: boolean) =>
  (up ? 1 : 0) + (right ? 2 : 0) + (down ? 4 : 0) + (left ? 8 : 0);

/** A place drawn as text, one character per tile. Maps share these: , path  S start on a path  ~ water  f fence. */
export class TileMap {
  readonly width: number;
  readonly height: number;

  constructor(readonly rows: string[]) {
    this.width = rows[0].length;
    this.height = rows.length;
  }

  tileAt(x: number, y: number): string | undefined {
    return this.rows[y]?.[x];
  }

  findTile(kind: string) {
    const y = this.rows.findIndex((row) => row.includes(kind));
    return { x: this.rows[y].indexOf(kind), y };
  }

  /** Which neighbors continue the same path, water or fence. Things on a plaza stand on its path. */
  joins(x: number, y: number): number {
    const kind = (tile?: string) => (tile !== undefined && /[S\dOFl]/.test(tile) ? "," : tile);
    const own = kind(this.tileAt(x, y));
    // Terrain runs on past the edge of the map.
    const same = (nx: number, ny: number) =>
      this.tileAt(nx, ny) === undefined ? own !== "f" : kind(this.tileAt(nx, ny)) === own;
    return joinMask(same(x, y - 1), same(x + 1, y), same(x, y + 1), same(x - 1, y));
  }
}
