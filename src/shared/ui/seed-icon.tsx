import { type PlantId, PLANTS } from "../game/catalog";

const ORDER = Object.keys(PLANTS); // Same order as seeds.png.

/** Decorative seed packet. The control around it carries the name. */
export function SeedIcon({ plant }: { plant: PlantId }) {
  return (
    <span aria-hidden="true" className="pixelated block size-[32px] shrink-0"
      style={{
        backgroundImage: "url(/world/seeds.png)",
        backgroundSize: `${ORDER.length * 32}px 32px`,
        backgroundPosition: `-${ORDER.indexOf(plant) * 32}px 0`,
      }} />
  );
}
