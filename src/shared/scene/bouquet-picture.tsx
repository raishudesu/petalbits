"use client";

import { useMemo } from "react";
import type { Avatar, Bouquet } from "./scene";
import { SceneCanvas } from "./scene-canvas";

/** A small picture of somebody holding a bouquet. Keeps its scene between renders, so it is drawn only once. */
export function BouquetPicture({ bouquet: { wrap, slots }, avatar }: { bouquet: Pick<Bouquet, "wrap" | "slots">; avatar: Avatar }) {
  const key = slots.join();
  const scene = useMemo(
    () => ({ background: "blush", avatar, bouquet: { version: 1 as const, wrap, slots: key.split(",").map((id) => id || null) } }),
    [avatar, wrap, key],
  );
  return <SceneCanvas scene={scene} className="w-[80px]" />;
}
