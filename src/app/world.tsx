"use client";

import * as Phaser from "phaser";
import { useEffect, useRef } from "react";
import { TownScene } from "@/features/world/visit-town/town-scene";
import { FarmScene } from "@/features/world/walk-farm/farm-scene";

export function World() {
  const parent = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const game = new Phaser.Game({
      parent: parent.current!,
      backgroundColor: "#88cc58",
      pixelArt: true,
      banner: false,
      audio: { noAudio: true },
      scale: { mode: Phaser.Scale.RESIZE },
      physics: { default: "arcade" },
      scene: [FarmScene, TownScene],
    });
    return () => game.destroy(true);
  }, []);

  return <div ref={parent} role="img" aria-label="Your farm and the town, seen from above" className="h-dvh w-full touch-none overflow-hidden" />;
}
