# Petalbits

Read `docs/PLAN.md` for the product and the build order.

## Architecture: vertical slices

Every use case has its own directory, `src/features/<feature>/<use-case>/`, holding its UI, logic and tests.

- A slice never imports another slice. Pages in `src/app/` compose slices.
- Imports go one way: `app` to `features` to `shared`. ESLint enforces this.
- Move code to `shared` only when a second feature needs it.
- Phaser draws the world. React draws every menu.

## Game state

- There is no server. `next build` writes a static site to `out/`, and nginx serves it in Docker. Nothing may need a Next.js
  server or another host at run time.
- The save is one JSON string in localStorage, under `petalbits-save`. Players have no other copy, so a change to its shape
  must still read older saves.
- `src/shared/game/farm-store.ts` holds the farm for React and Phaser. Every action reads the save fresh from localStorage,
  applies a pure rule, writes it, then updates the store. Two open tabs then never overwrite each other's progress.
- Game numbers live once, in `src/shared/game/`: `catalog.ts` for plants, `wardrobe.ts` for clothes and wraps.
- The sellers in town are NPCs. Their names come from the word lists in `src/shared/game/names.ts`.

## World art

- `world.py`, `plants.py` and `walkers.py` in `tools/sprites/` generate everything in `public/world/`. Never edit those PNGs by hand.
- Menus use rem and shrink with the root font size. Pixel art in menus uses px sizes that are whole multiples of the picture.
- Menu colors are the tokens in `src/app/globals.css`. Yellow `.btn` is the main action, `.btn-quiet` a side action, `.btn-earn` gets coins.
- One image pixel is one art pixel. Tiles are 16x16. The camera zooms by whole numbers only.
- The walking avatar is drawn from the layers in `public/world/walker/`, back to front: body, outfit, glasses, hair, hat. A new
  hair, outfit, hat or pair of glasses needs a large sprite and a walker layer with the same ID.
- `plants.png` and `seeds.png` follow the plant order of `catalog.ts`.
- Alpha is 0 or 255. Objects have a 1 pixel near-black outline, and light comes from the top left.
- Paths, water, soil and fences have 16 variants. The column is a bit mask of matching neighbors: up 1, right 2, down 4, left 8.
- Places are text grids: `src/features/world/walk-farm/farm-map.ts` and `src/features/world/visit-town/town-map.ts`.
- `src/features/world/walk-scene.ts` holds walking, camera and collision. Each place extends it with what can be done there.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
