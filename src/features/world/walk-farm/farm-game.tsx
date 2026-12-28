"use client";

import * as Phaser from "phaser";
import { useEffect, useRef } from "react";
import { FarmScene } from "./farm-scene";

export function FarmGame() {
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
      scene: FarmScene,
    });
    return () => game.destroy(true);
  }, []);

  return <div ref={parent} role="img" aria-label="Your farm, seen from above" className="h-dvh w-full touch-none overflow-hidden" />;
}
