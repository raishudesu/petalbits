"use client";

import dynamic from "next/dynamic";
import { FarmLoader } from "./farm-loader";

// Browser only: Phaser needs a window.
export const GameLoader = dynamic(() => import("./game").then((m) => m.Game), {
  ssr: false,
  loading: FarmLoader,
});
