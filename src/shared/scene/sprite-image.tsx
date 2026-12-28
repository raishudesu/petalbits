import { type Sprite, spriteUrl } from "./manifest";

/** Decorative sprite. The control around it carries the name. */
export function SpriteImage({ sprite, scale = 2 }: { sprite: Sprite; scale?: number }) {
  return (
    // Next's image optimizer would blur pixel art.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={spriteUrl(sprite.files.main)}
      alt=""
      width={sprite.width * scale}
      height={sprite.height * scale}
      className="pixelated"
      draggable={false}
    />
  );
}
