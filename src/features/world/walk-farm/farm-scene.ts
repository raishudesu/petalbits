import * as Phaser from "phaser";
import { PLANTS } from "@/shared/game/catalog";
import { getState, serverNow, subscribe, tendPlot } from "@/shared/game/farm-store";
import { growthStage } from "@/shared/game/plot";
import type { Avatar } from "@/shared/scene/scene";
import { FARM, findTile, joinMask, joins, plotAt, plotTile, tileAt } from "./farm-map";
import { drawWalker, WALKER } from "./walker";

const TILE = 16;
const WIDTH = FARM[0].length * TILE;
const HEIGHT = FARM.length * TILE;
const SPEED = 80;
const SHEET_COLUMNS = 16;
const TERRAIN_ROW: Record<string, number> = { ",": 1, S: 1, "~": 2 };
const SOIL_ROW = 3;
const FENCE_ROW = 4;
const PLANT_ROWS = Object.keys(PLANTS); // Same order as plants.png.
const GOAL_TIMEOUT = 6000;

/** Objects and the part at their foot that blocks the player. */
const OBJECTS: Record<string, { texture: string; width: number; height: number }> = {
  H: { texture: "house", width: 64, height: 30 },
  T: { texture: "tree", width: 10, height: 6 },
  C: { texture: "cherry", width: 10, height: 6 },
  b: { texture: "bush", width: 16, height: 8 },
  m: { texture: "mailbox", width: 8, height: 6 },
  x: { texture: "crate", width: 18, height: 9 },
};

const menuOpen = () => document.querySelector("dialog[open]") !== null;

type Facing = "down" | "up" | "side";
const FACINGS: Facing[] = ["down", "up", "side"]; // Rows of the walker sheet.

function groundTile(x: number, y: number) {
  const row = TERRAIN_ROW[tileAt(x, y)!];
  if (row) return row * SHEET_COLUMNS + joins(x, y);
  // Mostly plain grass, with the same tufts and flowers on every visit.
  const roll = ((x * 73856093) ^ (y * 19349663)) >>> 0;
  return [1, 2, 1, 2, 3, 4, 5][roll % 29] ?? 0;
}

export class FarmScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite;
  private keys!: Record<"up" | "down" | "left" | "right" | "w" | "a" | "s" | "d", Phaser.Input.Keyboard.Key>;
  private facing: Facing = "down";
  private plots = new Map<number, { soil: Phaser.GameObjects.Image; plant: Phaser.GameObjects.Image; sparkle: Phaser.GameObjects.Image }>();
  private worn: Avatar | null = null;
  private marker!: Phaser.GameObjects.Rectangle;
  /** A tapped plot: walk there, then tend it. */
  private goal: { plot: number; until: number } | null = null;

  constructor() {
    super("farm");
  }

  preload() {
    this.load.setPath("/world/");
    this.load.spritesheet("tiles", "tiles.png", { frameWidth: TILE });
    this.load.spritesheet("plants", "plants.png", { frameWidth: 16, frameHeight: 24 });
    for (const { texture } of Object.values(OBJECTS)) this.load.image(texture, `${texture}.png`);
  }

  create() {
    const map = this.make.tilemap({
      data: FARM.map((row, y) => [...row].map((_, x) => groundTile(x, y))), tileWidth: TILE, tileHeight: TILE,
    });
    map.createLayer(0, map.addTilesetImage("tiles")!, 0, 0)!.setDepth(-1);

    // Everything that stands up is sorted by its foot, so the player can walk behind it.
    const walls = this.physics.add.staticGroup();
    const block = (centerX: number, bottom: number, width: number, height: number) =>
      walls.add(this.add.zone(centerX, bottom - height / 2, width, height));
    FARM.forEach((row, y) => [...row].forEach((tile, x) => {
      const centerX = (x + 0.5) * TILE;
      const bottom = (y + 1) * TILE;
      if (tile === "~") block(centerX, bottom, TILE, TILE);
      if (tile === "f") {
        const sides = joins(x, y);
        this.add.image(centerX, bottom, "tiles", FENCE_ROW * SHEET_COLUMNS + sides).setOrigin(0.5, 1).setDepth(bottom);
        block(centerX, bottom - 2, sides & 10 ? TILE : 6, sides & 5 ? TILE : 8);
      }
      const object = OBJECTS[tile];
      if (object) {
        this.add.image(centerX, bottom, object.texture).setOrigin(0.5, 1).setDepth(bottom);
        block(centerX, bottom, object.width, object.height);
      }
    }));

    const { frameWidth, frameHeight, columns, rows } = WALKER;
    const walker = this.textures.createCanvas("walker", frameWidth * columns, frameHeight * rows)!;
    for (let i = 0; i < columns * rows; i++) {
      walker.add(i, 0, (i % columns) * frameWidth, Math.floor(i / columns) * frameHeight, frameWidth, frameHeight);
    }
    void this.dressPlayer();
    FACINGS.forEach((facing, row) => this.anims.create({
      key: facing,
      frames: this.anims.generateFrameNumbers("walker", { frames: [1, 0, 2, 0].map((step) => row * 3 + step) }),
      frameRate: 8,
      repeat: -1,
    }));

    const start = findTile("S");
    this.player = this.physics.add.sprite((start.x + 0.5) * TILE, (start.y + 1) * TILE, "walker", 0).setOrigin(0.5, 1);
    this.player.body!.setSize(10, 6).setOffset(3, 18);
    this.player.setCollideWorldBounds(true);
    this.physics.world.setBounds(0, 0, WIDTH, HEIGHT);
    this.physics.add.collider(this.player, walls);

    this.keys = this.input.keyboard!.addKeys(
      { up: "UP", down: "DOWN", left: "LEFT", right: "RIGHT", w: "W", a: "A", s: "S", d: "D" },
      false, // Menus need these keys for typing.
    ) as typeof this.keys;
    this.input.keyboard!.on("keydown-E", (event: KeyboardEvent) => {
      const plot = this.plotUnderPlayer();
      if (plot && !event.repeat && !menuOpen()) void tendPlot(plot);
    });
    this.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      const { x, y } = this.pointerPosition(pointer);
      const plot = plotAt(Math.floor(x / TILE), Math.floor(y / TILE));
      this.goal = plot && this.plots.has(plot) ? { plot, until: this.time.now + GOAL_TIMEOUT } : null;
    });

    const sparkle = this.make.graphics({}, false).fillStyle(0xffffff).fillRect(2, 0, 1, 5).fillRect(0, 2, 5, 1);
    sparkle.generateTexture("sparkle", 5, 5).destroy();
    this.marker = this.add.rectangle(0, 0, TILE, TILE).setOrigin(0).setStrokeStyle(1, 0xffffff).setDepth(0.5);
    this.drawPlots();
    this.time.addEvent({ delay: 500, loop: true, callback: this.drawPlots, callbackScope: this });
    const unsubscribe = subscribe(() => {
      this.drawPlots();
      void this.dressPlayer();
    });

    this.cameras.main.setBounds(0, 0, WIDTH, HEIGHT).startFollow(this.player, true);
    this.scale.on("resize", this.fitCamera, this);
    // Destroying the game ends a scene without a shutdown event.
    for (const end of ["shutdown", "destroy"]) {
      this.events.once(end, () => {
        this.scale.off("resize", this.fitCamera, this);
        unsubscribe();
      });
    }
    this.fitCamera();
  }

  /** Whole-number zoom keeps pixels square. The map always fills the screen. */
  private fitCamera() {
    const { width, height } = this.scale;
    this.cameras.main.setZoom(Math.max(2, Math.round(width / 400), Math.ceil(width / WIDTH), Math.ceil(height / HEIGHT)));
  }

  /** Draws the avatar on the walking sprite when its look changed. */
  private async dressPlayer() {
    const { avatar } = getState();
    if (avatar === this.worn) return;
    this.worn = avatar;
    const image = await drawWalker(avatar).catch((error) => console.error(error));
    // The look may have changed again, or the game may have closed, while the pictures loaded.
    if (!image) return void (this.worn = null);
    if (avatar !== this.worn || !this.sys.isActive()) return;
    const walker = this.textures.get("walker") as Phaser.Textures.CanvasTexture;
    walker.clear().draw(0, 0, image);
  }

  /** Shows the player's plots as they are right now. */
  private drawPlots() {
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
        };
        this.plots.set(plot.number, drawn);
      }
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

  private plotUnderPlayer(): number | null {
    const plot = plotAt(Math.floor(this.player.x / TILE), Math.floor((this.player.y - 3) / TILE));
    return plot && this.plots.has(plot) ? plot : null;
  }

  private pointerPosition(pointer: Phaser.Input.Pointer) {
    return pointer.positionToCamera(this.cameras.main) as Phaser.Math.Vector2;
  }

  /** Keys win, then a tapped plot. Otherwise walk toward the pointer while it is held down on the game. */
  private direction() {
    if (menuOpen()) return new Phaser.Math.Vector2();
    const { up, down, left, right, w, a, s, d } = this.keys;
    const held = (...keys: Phaser.Input.Keyboard.Key[]) => Number(keys.some((key) => key.isDown));
    const way = new Phaser.Math.Vector2(held(right, d) - held(left, a), held(down, s) - held(up, w));
    const pointer = this.input.activePointer;
    const reach = Math.max(4, (SPEED * this.game.loop.delta) / 1000); // One step, so slow devices do not overshoot.
    if (way.lengthSq() > 0 || (this.goal && this.time.now > this.goal.until)) this.goal = null;
    if (this.goal) {
      const tile = plotTile(this.goal.plot);
      way.set((tile.x + 0.5) * TILE - this.player.x, (tile.y + 0.5) * TILE + 3 - this.player.y);
      if (way.length() < reach) {
        void tendPlot(this.goal.plot);
        this.goal = null;
        way.reset();
      }
    } else if (way.lengthSq() === 0 && pointer.isDown && pointer.downElement === this.game.canvas) {
      const target = this.pointerPosition(pointer);
      way.set(target.x - this.player.x, target.y - this.player.y);
      if (way.length() < reach) way.reset();
    }
    return way.normalize();
  }

  update() {
    const way = this.direction();
    this.player.setVelocity(way.x * SPEED, way.y * SPEED).setDepth(this.player.y);
    if (way.lengthSq() === 0) {
      this.player.anims.stop();
      this.player.setFrame(FACINGS.indexOf(this.facing) * 3);
    } else {
      this.facing = Math.abs(way.x) >= Math.abs(way.y) ? "side" : way.y < 0 ? "up" : "down";
      this.player.setFlipX(this.facing === "side" && way.x < 0).anims.play(this.facing, true);
    }
    const plot = this.plotUnderPlayer();
    this.marker.setVisible(plot !== null);
    if (plot) this.marker.setPosition(plotTile(plot).x * TILE, plotTile(plot).y * TILE);
    // Lets the browser tests see where the player stands.
    this.game.canvas.dataset.player = `${Math.round(this.player.x)},${Math.round(this.player.y)}`;
  }
}
