"use client";

import dynamic from "next/dynamic";

// Browser only: Phaser needs a window.
export const GameLoader = dynamic(() => import("./game").then((m) => m.Game), {
  ssr: false,
  loading: () => <p className="p-6">Walking to the farm...</p>,
});
