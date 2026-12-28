import type { TileMap } from "../tile-map";

/** Map pixels per tile. */
export const SCALE = 3;

const COLORS: Record<string, string> = {
  g: "#88cc58", ",": "#ecd09c", "~": "#74bcf0", "#": "#985c34", f: "#a86028",
  o: "#1c1420", G: "#2c7038", L: "#4ca040", p: "#ffb0cc", P: "#e878a4", K: "#783818",
  r: "#e84860", b: "#5088d8", c: "#fff0d0", y: "#ffd820", W: "#ffffff", s: "#c8c8dc",
};
const HOUSE = (roof: string) => `
  ..ooooooo..
  .o${roof.repeat(7)}o.
  o${roof.repeat(9)}o
  o${roof.repeat(9)}o
  ooooooooooo
  .occcccccO.
  .ocbcKcbcO.
  .occcKcccO.
  .ooooooooo.`.replaceAll("O", "o");
const STALL = `
  ooooooooo
  orWrWrWro
  orWrWrWro
  ooooooooo
  .oKKKKKo.
  .ooooooo.`;
const TREE = (light: string, dark: string) => `
  .${light}${light}${light}.
  ${light}${light}${light}${light}${dark}
  ${light}${light}${light}${dark}${dark}
  .${dark}${dark}${dark}.
  ..K..`;

/** Pictures of what stands on a tile, drawn from the bottom center like in the world. */
const ICONS: Record<string, string> = {
  T: TREE("L", "G"), C: TREE("p", "P"), b: ".LL.\nLLLG\n.GG.",
  H: HOUSE("r"), P: HOUSE("b"), O: STALL.replaceAll("r", "y"),
  F: ".sssss.\nsbbWbbs\nsbWWWbs\nsbbWbbs\n.sssss.", l: "y\no\no", m: "pp\noo\no.", x: "KKK\nKKK",
  ...Object.fromEntries(["1", "2", "3", "4", "5", "6", "7", "8"].map((spot) => [spot, STALL])),
};

/** Draws a whole place from the same text grid the player walks on, so the map is always right. */
export function drawMap(ctx: CanvasRenderingContext2D, map: TileMap) {
  const dot = (color: string, x: number, y: number, size = 1) => {
    ctx.fillStyle = COLORS[color];
    ctx.fillRect(x, y, size, size);
  };
  map.rows.forEach((row, y) => [...row].forEach((tile, x) => {
    // Things in the middle of a path or plaza stand on it.
    const ground = tile in ICONS || tile === "S" ? (map.tileAt(x, y + 1) === "," ? "," : "g") : tile === "." ? "g" : tile;
    dot(ground, x * SCALE, y * SCALE, SCALE);
  }));
  map.rows.forEach((row, y) => [...row].forEach((tile, x) => {
    const icon = ICONS[tile]?.trim().split(/\s+/);
    icon?.forEach((line, j) => [...line].forEach((color, i) => {
      if (color !== ".") dot(color, x * SCALE + 1 - Math.floor(line.length / 2) + i, (y + 1) * SCALE - icon.length + j);
    }));
  }));
}
