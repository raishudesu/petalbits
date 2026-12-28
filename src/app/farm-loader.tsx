import { findSprite } from "@/shared/scene/manifest";
import { SpriteImage } from "@/shared/scene/sprite-image";

export function FarmLoader() {
  return (
    <div role="status" className="grid h-dvh place-content-center justify-items-center gap-4 font-pixel">
      <div className="motion-safe:animate-[spin_2s_linear_infinite]"><SpriteImage sprite={findSprite("flower", "lily")!} scale={4} /></div>
      <p>Walking to the farm...</p>
    </div>
  );
}
