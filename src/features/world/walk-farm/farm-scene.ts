import * as Phaser from "phaser";
import { PLANTS } from "@/shared/game/catalog";
import { getState, openPanel, serverNow, tendPlot } from "@/shared/game/farm-store";
import { growthStage } from "@/shared/game/plot";
import { joinMask } from "../tile-map";
import { NATURE, SHEET_COLUMNS, TILE, WalkScene } from "../walk-scene";
import { FARM, plotAt, plotTile } from "./farm-map";

const mailboxTile = FARM.findTile("m");
const MAILBOX = { x: (mailboxTile.x + 0.5) * TILE, y: (mailboxTile.y + 1) * TILE };
const MAILBOX_REACH = 28;
const SOIL_ROW = 3;
const PLANT_ROWS = Object.keys(PLANTS); // Same order as plants.png.

export class FarmScene extends WalkScene {
  private plots = new Map<number, {
    soil: Phaser.GameObjects.Image; plant: Phaser.GameObjects.Image; sparkle: Phaser.GameObjects.Image; watered: boolean;
  }>();
  private can: Phaser.GameObjects.Image | null = null;
  private marker!: Phaser.GameObjects.Rectangle;
  private mailLabel!: Phaser.GameObjects.Text;

  constructor() {
    super("farm", FARM, {
      ...NATURE,
      H: { texture: "house", width: 64, height: 30 },
      m: { texture: "mailbox", width: 8, height: 6 },
      x: { texture: "crate", width: 18, height: 9 },
    }, "", { side: "right", to: "town" });
  }

  preload() {
    super.preload();
    this.load.spritesheet("watering-can", "watering-can.png", { frameWidth: 16 });
    this.load.spritesheet("plants", "plants.png", { frameWidth: 16, frameHeight: 24 });
  }

  create(data: { arriving?: boolean }) {
    super.create(data);
    if (!this.textures.exists("sparkle")) {
      const sparkle = this.make.graphics({}, false).fillStyle(0xffffff).fillRect(2, 0, 1, 5).fillRect(0, 2, 5, 1);
      sparkle.generateTexture("sparkle", 5, 5).destroy();
      const drop = this.make.graphics({}, false).fillStyle(0x5088d8).fillRect(0, 0, 1, 3).fillStyle(0xc8ecff).fillRect(0, 0, 1, 1);
      drop.generateTexture("drop", 1, 3).destroy();
    }
    this.plots.clear(); // Left over from the last visit.
    this.can = null;
    this.marker = this.add.rectangle(0, 0, TILE, TILE).setOrigin(0).setStrokeStyle(1, 0xffffff).setDepth(0.5);
    this.mailLabel = this.label(MAILBOX.x, MAILBOX.y - 24, "");
    this.refresh();
    this.time.addEvent({ delay: 500, loop: true, callback: this.refresh, callbackScope: this });
  }

  protected use() {
    const plot = this.plotUnderPlayer();
    if (plot) void tendPlot(plot);
    else if (this.nearMailbox()) openPanel("mailbox");
  }

  private nearMailbox = () =>
    Phaser.Math.Distance.Between(MAILBOX.x, MAILBOX.y, this.player.x, this.player.y) < MAILBOX_REACH;

  protected tap(x: number, y: number) {
    if (Math.abs(x - MAILBOX.x) < 12 && y < MAILBOX.y + 4 && y > MAILBOX.y - 36) {
      openPanel("mailbox");
      return true;
    }
    const plot = plotAt(Math.floor(x / TILE), Math.floor(y / TILE));
    if (!plot || !this.plots.has(plot)) return false;
    const tile = plotTile(plot);
    this.walkTo((tile.x + 0.5) * TILE, (tile.y + 0.5) * TILE + 3, () => void tendPlot(plot));
    return true;
  }

  /** Shows the player's plots as they are right now. */
  protected refresh() {
    const plots = getState().farm?.plots ?? [];
    const owned = new Set(plots.map((plot) => plot.number));
    const now = serverNow();
    for (const plot of plots) {
      const { x, y } = plotTile(plot.number);
      const centerX = (x + 0.5) * TILE;
      const bottom = (y + 1) * TILE;
      let drawn = this.plots.get(plot.number);
      if (!drawn) {
        drawn = {
          soil: this.add.image(centerX, bottom, "tiles").setOrigin(0.5, 1).setDepth(0),
          plant: this.add.image(centerX, bottom, "plants").setOrigin(0.5, 1).setDepth(bottom),
          sparkle: this.add.image(centerX + 5, bottom - 21, "sparkle").setDepth(bottom + 0.1),
          watered: plot.watered,
        };
        this.plots.set(plot.number, drawn);
      }
      if (plot.watered && !drawn.watered) this.pour(centerX, bottom);
      drawn.watered = plot.watered;
      const joined = (nx: number, ny: number) => owned.has(plotAt(nx, ny) ?? 0);
      const mask = joinMask(joined(x, y - 1), joined(x + 1, y), joined(x, y + 1), joined(x - 1, y));
      drawn.soil.setFrame(SOIL_ROW * SHEET_COLUMNS + mask).setTint(plot.watered ? 0xb0a0c0 : 0xffffff);
      const stage = plot.plant === null ? null : growthStage(plot, now);
      drawn.plant.setVisible(stage !== null);
      if (plot.plant !== null) drawn.plant.setFrame(PLANT_ROWS.indexOf(plot.plant) * 4 + stage!);
      // Ready plants twinkle, one after the other.
      drawn.sparkle.setVisible(stage === 3 && Math.floor(now / 500 + plot.number) % 3 !== 0);
    }
  }

  /** Tilts the can over a plant and lets the water fall. */
  private pour(centerX: number, bottom: number) {
    this.can?.destroy();
    this.facing = "down"; // Toward the plant.
    const can = this.add.image(centerX - 1, bottom - 22, "watering-can", 0).setOrigin(0).setDepth(bottom + 1);
    this.can = can;
    this.time.delayedCall(120, () => {
      if (can.active) can.setFrame(1);
      const water = this.add.particles(centerX, bottom - 13, "drop", {
        x: { min: -3, max: 2 }, speedX: { min: -14, max: 4 }, speedY: 20, gravityY: 160, lifespan: 330, frequency: 25, duration: 650,
      }).setDepth(bottom + 0.9);
      water.once("complete", () => water.destroy());
    });
    this.time.delayedCall(900, () => can.destroy());
  }

  private plotUnderPlayer(): number | null {
    const plot = plotAt(Math.floor(this.player.x / TILE), Math.floor((this.player.y - 3) / TILE));
    return plot && this.plots.has(plot) ? plot : null;
  }

  update() {
    super.update();
    // Walking off puts the can away, so watering a whole field never makes the player wait.
    if (this.player.body!.velocity.lengthSq() > 0) this.can?.destroy();
    const gifts = getState().farm?.mail.length;
    this.mailLabel.setText(gifts ? `${gifts} ${gifts === 1 ? "gift" : "gifts"}` : "Mailbox").setVisible(Boolean(gifts) || this.nearMailbox());
    const plot = this.plotUnderPlayer();
    this.marker.setVisible(plot !== null);
    if (plot) this.marker.setPosition(plotTile(plot).x * TILE, plotTile(plot).y * TILE);
  }
}
