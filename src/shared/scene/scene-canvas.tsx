"use client";

import { useEffect, useRef, useState } from "react";
import { CANVAS } from "./manifest";
import { renderScene } from "./render-scene";
import { describeScene, type Scene } from "./scene";

/** Size it with whole multiples of 160x200, such as w-[160px], or half, w-[80px], to keep pixels square. */
export function SceneCanvas({ scene, className = "" }: { scene: Scene; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let stale = false;
    renderScene(scene).then(
      (image) => {
        if (stale) return;
        ref.current?.getContext("2d")?.drawImage(image, 0, 0);
        setFailed(false);
      },
      () => !stale && setFailed(true),
    );
    return () => {
      stale = true;
    };
  }, [scene]);

  return (
    <div className={`relative ${className}`}>
      <canvas
        ref={ref}
        width={CANVAS.width}
        height={CANVAS.height}
        role="img"
        aria-label={describeScene(scene)}
        className="pixelated block h-auto w-full rounded-lg ring-2 ring-wood"
      />
      {failed && (
        <p role="alert" className="absolute inset-0 grid place-items-center p-4 text-center text-sm">
          The picture could not load. Check your connection and refresh.
        </p>
      )}
    </div>
  );
}
