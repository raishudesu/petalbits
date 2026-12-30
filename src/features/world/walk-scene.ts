import * as Phaser from "phaser";
import { controls, enterPlace, getState, type Place, playerPosition, subscribe, toggleMap, type Weather } from "@/shared/game/farm-store";
import type { Avatar } from "@/shared/scene/scene";
import type { TileMap } from "./tile-map";
import { drawWalker, WALKER } from "./walker";

export const TILE = 16;
export const SHEET_COLUMNS = 16;
const SPEED = 80;
const FENCE_ROW = 4;
const TERRAIN_ROW: Record<string, number> = { ",": 1, S: 1, "~": 2 };
const GOAL_TIMEOUT = 6000;

/** An object and the part at its foot that blocks the player. */
export type Thing = { texture: string; width: number; height: number };

/** Things that stand in more than one place. */
export const NATURE: Record<string, Thing> = {
  T: { texture: "tree", width: 10, height: 6 },
  C: { texture: "cherry", width: 10, height: 6 },
  b: { texture: "bush", width: 16, height: 8 },
};

/** The road that leaves a map at one side. */
export type Exit = { side: "left" | "right"; to: Place };

/** A color over the map, and what falls. Snow colors only the ground and soil, and rain darkens everything except labels. */
const WEATHER_LOOKS: Record<Exclude<Weather, "sunny">, {
  color: number; alpha: number; depth: number; texture: string; falling: Phaser.Types.GameObjects.Particles.ParticleEmitterConfig;
}> = {
  rain: {
    color: 0x283860, alpha: 0.25, depth: 8_000, texture: "drop",
    falling: { speedX: -30, speedY: 220, lifespan: 400, frequency: 10, quantity: 16 },
  },
  snow: {
    color: 0xffffff, alpha: 0.6, depth: 0.4, texture: "__WHITE", // Phaser's own 4x4 white square.
    falling: { speedX: { min: -10, max: 6 }, speedY: { min: 14, max: 26 }, scale: [0.25, 0.5], lifespan: 4000, frequency: 16 },
  },
};

const menuOpen = () => document.querySelector("dialog[open]") !== null;

type Facing = "down" | "up" | "side";
const FACINGS: Facing[] = ["down", "up", "side"]; // Rows of the walker sheet.

/** Cuts a canvas texture into the frames of a walker. */
export function addWalkerTexture(scene: Phaser.Scene, key: string) {
  const { frameWidth, frameHeight, columns, rows } = WALKER;
  const texture = scene.textures.createCanvas(key, frameWidth * columns, frameHeight * rows)!;
  for (let i = 0; i < columns * rows; i++) {
    texture.add(i, 0, (i % columns) * frameWidth, Math.floor(i / columns) * frameHeight, frameWidth, frameHeight);
  }
  return texture;
}

/** A map the player walks around in. Each place adds what can be done there. */
export abstract class WalkScene extends Phaser.Scene {
  protected player!: Phaser.Physics.Arcade.Sprite;
  private walls!: Phaser.Physics.Arcade.StaticGroup;
  private keys!: Record<"up" | "down" | "left" | "right" | "w" | "a" | "s" | "d", Phaser.Input.Keyboard.Key>;
  protected facing: Facing = "down";
  private worn: Avatar | null = null;
  private pointerWalks = false;
  private weather: Weather = "sunny";
  private weatherObjects: Phaser.GameObjects.GameObject[] = [];
  private goal: { x: number; y: number; arrive: () => void; until: number } | null = null;

  constructor(
    private readonly place: Place,
    protected readonly map: TileMap,
    private readonly things: Record<string, Thing>,
    /** Tiles that things of this place stand on, besides grass. */
    private readonly pathUnder: string,
    private readonly exit: Exit,
  ) {
    super(place);
  }

  preload() {
    this.load.setPath("/world/");
    this.load.spritesheet("tiles", "tiles.png", { frameWidth: TILE });
    for (const { texture } of Object.values(this.things)) this.load.image(texture, `${texture}.png`);
  }

  /** The player pressed E. */
  protected abstract use(): void;
  /** The player tapped a point of the map. True when the tap was for a thing, so the player does not walk there. */
  protected abstract tap(x: number, y: number): boolean;
  /** The farm or the town changed. */
  protected abstract refresh(): void;

  create({ arriving }: { arriving?: boolean }) {
    this.goal = null;
    this.worn = null;
    this.weather = "sunny"; // The last visit's weather is gone with its scene.
    this.weatherObjects = [];
    enterPlace(this.place); // Before subscribing, because the place is not ready to refresh yet.
    this.drawMap();

    if (!this.textures.exists("walker")) {
      addWalkerTexture(this, "walker");
      FACINGS.forEach((facing, row) => this.anims.create({
        key: facing,
        frames: this.anims.generateFrameNumbers("walker", { frames: [1, 0, 2, 0].map((step) => row * 3 + step) }),
        frameRate: 8,
        repeat: -1,
      }));
    }
    if (!this.textures.exists("drop")) {
      const drop = this.make.graphics({}, false).fillStyle(0x5088d8).fillRect(0, 0, 1, 3).fillStyle(0xc8ecff).fillRect(0, 0, 1, 1);
      drop.generateTexture("drop", 1, 3).destroy();
    }
    void this.dressPlayer();
    this.drawWeather();

    const width = this.map.width * TILE;
    const height = this.map.height * TILE;
    const start = this.map.findTile("S");
    const spawn = arriving
      ? { x: this.exit.side === "left" ? 24 : width - 24, y: this.exitRow() * TILE }
      : { x: (start.x + 0.5) * TILE, y: (start.y + 1) * TILE };
    this.player = this.physics.add.sprite(spawn.x, spawn.y, "walker", 0).setOrigin(0.5, 1);
    this.player.body!.setSize(10, 6).setOffset(3, 18);
    this.player.setCollideWorldBounds(true);
    this.physics.world.setBounds(0, 0, width, height);
    this.physics.add.collider(this.player, this.walls);

    this.keys = this.input.keyboard!.addKeys(
      { up: "UP", down: "DOWN", left: "LEFT", right: "RIGHT", w: "W", a: "A", s: "S", d: "D" },
      false, // Menus need these keys for typing.
    ) as typeof this.keys;
    controls.use = () => {
      if (!menuOpen()) this.use();
    };
    this.input.keyboard!.on("keydown-E", (event: KeyboardEvent) => {
      if (!event.repeat) controls.use();
    });
    this.input.keyboard!.on("keydown-M", () => {
      if (!menuOpen()) toggleMap();
    });
    this.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      const { x, y } = this.pointerPosition(pointer);
      this.goal = null;
      this.pointerWalks = !this.tap(x, y);
    });

    const unsubscribe = subscribe(() => {
      this.refresh();
      void this.dressPlayer();
      this.drawWeather();
    });
    this.cameras.main.setBounds(0, 0, width, height).startFollow(this.player, true);
    this.scale.on("resize", this.fitCamera, this);
    // Leaving a place shuts its scene down. Closing the game only destroys it.
    const end = () => {
      this.events.off("shutdown", end).off("destroy", end);
      this.scale.off("resize", this.fitCamera, this);
      unsubscribe();
    };
    this.events.once("shutdown", end).once("destroy", end);
    this.fitCamera();
    this.game.canvas.dataset.place = this.place;
  }

  private drawMap() {
    const { rows } = this.map;
    const ground = this.make.tilemap({
      data: rows.map((row, y) => [...row].map((_, x) => this.groundTile(x, y))), tileWidth: TILE, tileHeight: TILE,
    });
    ground.createLayer(0, ground.addTilesetImage("tiles")!, 0, 0)!.setDepth(-1);

    // Everything that stands up is sorted by its foot, so the player can walk behind it.
    this.walls = this.physics.add.staticGroup();
    rows.forEach((row, y) => [...row].forEach((tile, x) => {
      const centerX = (x + 0.5) * TILE;
      const bottom = (y + 1) * TILE;
      if (tile === "~") this.block(centerX, bottom, TILE, TILE);
      if (tile === "f") {
        const sides = this.map.joins(x, y);
        this.add.image(centerX, bottom, "tiles", FENCE_ROW * SHEET_COLUMNS + sides).setOrigin(0.5, 1).setDepth(bottom);
        this.block(centerX, bottom - 2, sides & 10 ? TILE : 6, sides & 5 ? TILE : 8);
      }
      const thing = this.things[tile];
      if (thing) {
        this.add.image(centerX, bottom, thing.texture).setOrigin(0.5, 1).setDepth(bottom);
        this.block(centerX, bottom, thing.width, thing.height);
      }
    }));
  }

  /** Covers the whole map, which is small, so the weather does not depend on the camera. */
  private drawWeather() {
    const { weather } = getState();
    if (weather === this.weather) return;
    this.weather = weather;
    this.weatherObjects.forEach((object) => object.destroy());
    this.weatherObjects = [];
    if (weather === "sunny") return;
    const { color, alpha, depth, texture, falling } = WEATHER_LOOKS[weather];
    const width = this.map.width * TILE;
    const height = this.map.height * TILE;
    this.weatherObjects = [
      this.add.rectangle(0, 0, width, height, color, alpha).setOrigin(0).setDepth(depth),
      this.add.particles(0, 0, texture, {
        ...falling, x: { min: 0, max: width }, y: { min: -40, max: height }, advance: 4000, // Already falling at the start.
      }).setDepth(8_001),
    ];
  }

  private groundTile(x: number, y: number) {
    const tile = this.map.tileAt(x, y)!;
    const row = this.pathUnder.includes(tile) ? TERRAIN_ROW[","] : TERRAIN_ROW[tile];
    if (row) return row * SHEET_COLUMNS + this.map.joins(x, y);
    // Mostly plain grass, with the same tufts and flowers on every visit.
    const roll = ((x * 73856093) ^ (y * 19349663)) >>> 0;
    return [1, 2, 1, 2, 3, 4, 5][roll % 29] ?? 0;
  }

  /** Text in the world, such as the name on a stall. */
  protected label(x: number, y: number, text: string) {
    const font = getComputedStyle(document.documentElement).getPropertyValue("--font-geist-pixel") || "monospace";
    return this.add.text(x, y, text, { fontFamily: font, fontSize: "8px", color: "#1c1420", backgroundColor: "#ffffff", padding: { x: 3, y: 1 } })
      .setOrigin(0.5, 1).setResolution(6).setDepth(9_000);
  }

  protected block(centerX: number, bottom: number, width: number, height: number) {
    this.walls.add(this.add.zone(centerX, bottom - height / 2, width, height));
  }

  /** Shows as much as possible. Whole-number zoom keeps pixels square, and the map always fills the screen. */
  private fitCamera() {
    const { width, height } = this.scale;
    this.cameras.main.setZoom(Math.max(
      2, Math.ceil(width / (this.map.width * TILE)), Math.ceil(height / (this.map.height * TILE)),
    ));
  }

  /** Draws the avatar on the walking sprite when its look changed. */
  private async dressPlayer() {
    const { avatar } = getState();
    if (avatar === this.worn) return;
    this.worn = avatar;
    const image = await drawWalker(avatar).catch((error) => console.error(error));
    if (!image) return void (this.worn = null);
    // The look may have changed again, or the game may have closed, while the pictures loaded.
    if (avatar !== this.worn || !this.sys.isActive()) return;
    (this.textures.get("walker") as Phaser.Textures.CanvasTexture).clear().draw(0, 0, image);
  }

  private pointerPosition(pointer: Phaser.Input.Pointer) {
    return pointer.positionToCamera(this.cameras.main) as Phaser.Math.Vector2;
  }

  protected walkTo(x: number, y: number, arrive: () => void) {
    this.goal = { x, y, arrive, until: this.time.now + GOAL_TIMEOUT };
  }

  /** Keys win, then a tapped goal. Otherwise walk toward the pointer while it is held down on the game. */
  private direction() {
    if (menuOpen()) return new Phaser.Math.Vector2();
    const { up, down, left, right, w, a, s, d } = this.keys;
    const held = (...keys: Phaser.Input.Keyboard.Key[]) => Number(keys.some((key) => key.isDown));
    const way = new Phaser.Math.Vector2(held(right, d) - held(left, a) + controls.x, held(down, s) - held(up, w) + controls.y);
    const pointer = this.input.activePointer;
    const reach = Math.max(4, (SPEED * this.game.loop.delta) / 1000); // One step, so slow devices do not overshoot.
    if (way.lengthSq() > 0 || (this.goal && this.time.now > this.goal.until)) this.goal = null;
    if (this.goal) {
      way.set(this.goal.x - this.player.x, this.goal.y - this.player.y);
      if (way.length() < reach) {
        const { arrive } = this.goal;
        this.goal = null;
        way.reset();
        arrive();
      }
    } else if (way.lengthSq() === 0 && this.pointerWalks && pointer.isDown && pointer.downElement === this.game.canvas) {
      const target = this.pointerPosition(pointer);
      way.set(target.x - this.player.x, target.y - this.player.y);
      if (way.length() < reach) way.reset();
    }
    return way.normalize();
  }

  /** The lower row of the road, which is 2 tiles wide. */
  private exitRow() {
    const x = this.exit.side === "left" ? 0 : this.map.width - 1;
    return this.map.rows.findIndex((row) => row[x] === ",") + 1;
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
    playerPosition.x = this.player.x / TILE;
    playerPosition.y = this.player.y / TILE;
    // Lets the browser tests see where the player stands.
    this.game.canvas.dataset.player = `${Math.round(this.player.x)},${Math.round(this.player.y)}`;

    const { side, to } = this.exit;
    const atEdge = side === "left" ? this.player.x < 8 : this.player.x > this.map.width * TILE - 8;
    const onRoad = Math.abs(this.player.y - 3 - this.exitRow() * TILE) < TILE;
    if (atEdge && onRoad) this.scene.start(to, { arriving: true });
  }
}
