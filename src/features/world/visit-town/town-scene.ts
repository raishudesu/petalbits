import * as Phaser from "phaser";
import { getState, loadTown, openPanel, type Stall } from "@/shared/game/farm-store";
import type { Avatar } from "@/shared/scene/scene";
import { addWalkerTexture, NATURE, TILE, WalkScene } from "../walk-scene";
import { drawWalker } from "../walker";
import { OWN_SPOT, STALL_SPOTS, TOWN } from "./town-map";

const AWNINGS = ["stall-rose", "stall-blue", "stall-green", "stall-gold"];
const REACH = 30;

type Spot = { x: number; y: number };
/** Something to open: the box that reacts to taps, and the point at its front that E measures from. */
type Door = { box: Phaser.Geom.Rectangle; front: Spot; open: () => void };

export class TownScene extends WalkScene {
  private doors: Door[] = [];
  /** The stalls on screen. Undefined before the first drawing. */
  private stalls: Stall[] | null | undefined;
  private drawn: Phaser.GameObjects.GameObject[] = [];
  private ownLabel!: Phaser.GameObjects.Text;
  private hint!: Phaser.GameObjects.Text;

  constructor() {
    super("town", TOWN, {
      ...NATURE,
      P: { texture: "shop", width: 64, height: 30 },
      F: { texture: "fountain", width: 44, height: 22 },
      l: { texture: "lamp", width: 6, height: 5 },
    }, "OFl12345678", { side: "left", to: "farm" });
  }

  preload() {
    super.preload();
    for (const awning of AWNINGS) this.load.image(awning, `${awning}.png`);
  }

  create(data: { arriving?: boolean }) {
    super.create(data);
    this.stalls = undefined;
    this.drawn = [];
    this.doors = [];
    const shop = TOWN.findTile("P");
    this.addDoor(shop, 80, 84, () => openPanel("shop"));
    this.hint = this.label(0, 0, "E").setBackgroundColor("#1c1420").setColor("#ffffff").setPadding(3, 1).setDepth(10_000).setVisible(false);

    this.add.image((OWN_SPOT.x + 0.5) * TILE, (OWN_SPOT.y + 1) * TILE, "stall-gold").setOrigin(0.5, 1).setDepth((OWN_SPOT.y + 1) * TILE);
    this.ownLabel = this.label((OWN_SPOT.x + 0.5) * TILE, (OWN_SPOT.y + 1) * TILE - 47, "Your stall");
    this.addDoor(OWN_SPOT, 44, 46, () => openPanel("my-stall"));
    for (const spot of [OWN_SPOT, ...STALL_SPOTS]) this.block((spot.x + 0.5) * TILE, (spot.y + 1) * TILE, 42, 20);
    void loadTown();
    this.refresh();
  }

  private addDoor({ x, y }: Spot, width: number, height: number, open: () => void) {
    const bottom = (y + 1) * TILE;
    const centerX = (x + 0.5) * TILE;
    this.doors.push({ box: new Phaser.Geom.Rectangle(centerX - width / 2, bottom - height, width, height), front: { x: centerX, y: bottom }, open });
  }

  private label(x: number, y: number, text: string) {
    const font = getComputedStyle(document.documentElement).getPropertyValue("--font-geist-pixel") || "monospace";
    return this.add.text(x, y, text, { fontFamily: font, fontSize: "8px", color: "#1c1420", backgroundColor: "#ffffff", padding: { x: 3, y: 1 } })
      .setOrigin(0.5, 1).setResolution(6).setDepth(9_000);
  }

  protected use() {
    this.nearestDoor()?.open();
  }

  protected tap(x: number, y: number) {
    const door = this.doors.find(({ box }) => box.contains(x, y));
    door?.open();
    return door !== undefined;
  }

  private nearestDoor(): Door | undefined {
    const away = ({ front }: Door) => Phaser.Math.Distance.Between(front.x, front.y + 6, this.player.x, this.player.y);
    return this.doors.filter((door) => away(door) < REACH).sort((a, b) => away(a) - away(b))[0];
  }

  /** Draws the stalls again when other ones opened. */
  protected refresh() {
    const { town, farm } = getState();
    this.ownLabel.setText(farm?.stallCoins ? `Your stall: ${farm.stallCoins} coins` : "Your stall");
    if (town === this.stalls) return;
    this.stalls = town;
    this.drawn.forEach((object) => object.destroy());
    this.drawn = [];
    this.doors.length = 2; // The shop and the player's own stall stay.
    STALL_SPOTS.forEach((spot, i) => {
      const x = (spot.x + 0.5) * TILE;
      const bottom = (spot.y + 1) * TILE;
      const stall = town?.[i];
      const stand = this.add.image(x, bottom, AWNINGS[i % AWNINGS.length]).setOrigin(0.5, 1).setDepth(bottom);
      this.drawn.push(stand);
      // Free places look like closed stands.
      if (!stall) return void stand.setTint(0xb8b8c8);
      this.drawn.push(this.label(x, bottom - 47, stall.name));
      this.addDoor(spot, 44, 46, () => openPanel({ stall: stall.name }));
      void this.addKeeper(stall.avatar, i, x, bottom);
    });
  }

  private async addKeeper(avatar: Avatar, place: number, x: number, bottom: number) {
    const stalls = this.stalls;
    const image = await drawWalker(avatar).catch((error) => console.error(error));
    if (!image || stalls !== this.stalls || !this.sys.isActive()) return;
    const key = `keeper-${place}`;
    const texture = this.textures.exists(key) ? (this.textures.get(key) as Phaser.Textures.CanvasTexture) : addWalkerTexture(this, key);
    texture.clear().draw(0, 0, image);
    this.drawn.push(this.add.image(x, bottom - 8, key, 0).setOrigin(0.5, 1).setDepth(bottom - 0.5));
  }

  update() {
    super.update();
    const door = this.nearestDoor();
    this.hint.setVisible(door !== undefined).setPosition(this.player.x, this.player.y - 25);
  }
}
