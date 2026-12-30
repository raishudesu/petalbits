"use client";

import { useEffect, useState } from "react";
import { AccountPanel } from "@/features/account/keep-farm/account-panel";
import { TipCard } from "@/features/farm/follow-tips/tip-card";
import { SeedBar } from "@/features/farm/pick-seed/seed-bar";
import { RemovePlantPanel } from "@/features/farm/remove-plant/remove-plant-panel";
import { ProgressCard } from "@/features/farm/show-progress/progress-card";
import { MailboxPanel } from "@/features/gifts/open-gift/mailbox-panel";
import { SendGiftPanel } from "@/features/gifts/send-gift/send-gift-panel";
import { StallOwnerPanel } from "@/features/market/run-stall/stall-owner-panel";
import { StallPanel } from "@/features/market/visit-stall/stall-panel";
import { ShopPanel } from "@/features/shop/trade/shop-panel";
import { TouchControls } from "@/features/world/touch-controls/touch-controls";
import { MiniMap, type Region } from "@/features/world/view-map/mini-map";
import { TOWN } from "@/features/world/visit-town/town-map";
import { FARM } from "@/features/world/walk-farm/farm-map";
import { nextWeather, openFarm, openPanel, toggleSound, useGame } from "@/shared/game/farm-store";
import { DEFAULT_BOUQUET } from "@/shared/scene/scene";
import { AvatarPanel } from "./avatar-panel";
import { BouquetPanel } from "./bouquet-panel";
import { FarmLoader } from "./farm-loader";
import { World } from "./world";

const REGIONS: Region[] = [
  { place: "farm", name: "Your farm", map: FARM, labels: [{ tile: "H", text: "Home" }] },
  { place: "town", name: "Town", map: TOWN, labels: [{ tile: "P", text: "Shop" }, { tile: "O", text: "Your stall" }] },
];

let opened = false;

export function Game() {
  const { farm, failed, muted, notice, panel, weather } = useGame();
  // Lives here, so closing the panel keeps an unfinished bouquet.
  const [draft, setDraft] = useState(DEFAULT_BOUQUET);
  const close = () => openPanel(null);

  useEffect(() => {
    if (opened) return; // React runs effects twice in development. Two calls would make two guests.
    opened = true;
    void openFarm();
  }, []);

  if (failed) {
    return (
      <div className="grid justify-items-start gap-3 p-6">
        <p>Your farm did not open. Check your connection and try again.</p>
        <button type="button" className="btn" onClick={openFarm}>Try again</button>
      </div>
    );
  }
  if (!farm) return <FarmLoader />;

  return (
    <>
      <World />
      <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-3 *:pointer-events-none [&_button]:pointer-events-auto [&_ul]:pointer-events-auto">
        <div className="flex items-start justify-between gap-2">
          <div className="grid gap-2">
            <ProgressCard />
            {/* Phones: on the left, beside the mailbox. Wider screens: over the trees, so the house stays visible. */}
            <div className="sm:absolute sm:top-14 sm:right-3"><MiniMap regions={REGIONS} /></div>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className="btn" onClick={() => openPanel("shop")}>Shop</button>
            <button type="button" className="btn" onClick={() => openPanel("bouquet")}>Bouquet</button>
            <button type="button" className="btn" onClick={() => openPanel("avatar")}>Look</button>
            <button type="button" className="btn" onClick={() => openPanel("account")}>Account</button>
            <button type="button" className="btn btn-quiet" onClick={nextWeather}>Weather: {weather}</button>
            <button type="button" className="btn btn-quiet" onClick={toggleSound}>{muted ? "Sound on" : "Mute"}</button>
          </div>
        </div>
        <div className="grid justify-items-center gap-2">
          <TouchControls />
          <p role="status">
            {notice && <span key={notice.key} className="notice">{notice.text}</span>}
          </p>
          <TipCard />
          <SeedBar onShop={() => openPanel("shop")} />
        </div>
      </div>
      {panel === "shop" && <ShopPanel onClose={close} />}
      {panel === "bouquet" && <BouquetPanel draft={draft} onDraft={setDraft} onClose={close} />}
      {panel === "avatar" && <AvatarPanel onClose={close} />}
      {panel === "my-stall" && <StallOwnerPanel onClose={close} />}
      {panel === "mailbox" && <MailboxPanel onClose={close} />}
      {typeof panel === "object" && panel && ("stall" in panel
        ? <StallPanel name={panel.stall} onClose={close} />
        : "gift" in panel
          ? <SendGiftPanel bouquetId={panel.gift} onClose={close} />
          : <RemovePlantPanel plot={panel.removePlant} onClose={close} />)}
      {panel === "account" && <AccountPanel onClose={close} />}
    </>
  );
}
