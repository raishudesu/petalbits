# Petalbits

Read `docs/PLAN.md` for the product and the build order.

## Architecture: vertical slices

Every use case has its own directory, `src/features/<feature>/<use-case>/`, holding its UI, logic and tests.

- A slice never imports another slice. Pages in `src/app/` compose slices.
- Imports go one way: `app` to `features` to `shared`. ESLint enforces this.
- Move code to `shared` only when a second feature needs it.
- Phaser draws the world. React draws every menu.

## Game state

- The server decides everything. The browser only calls the public functions in `supabase/migrations/`; it
  has no access to player tables. A new action is a new function that locks the player first and returns `farm_state()`.
- `src/shared/game/farm-store.ts` calls those functions and holds the last answer for React and Phaser.
- Game numbers live twice: `src/shared/game/catalog.ts` and the migration tables. `pnpm test:db` fails when they differ.
- Change the database with a new migration, never by editing one that a hosted project already has.

## World art

- `world.py`, `plants.py` and `walkers.py` in `tools/sprites/` generate everything in `public/world/`. Never edit those PNGs by hand.
- One image pixel is one art pixel. Tiles are 16x16. The camera zooms by whole numbers only.
- The walking avatar is drawn from the layers in `public/world/walker/`, back to front: body, outfit, glasses, hair, hat. A new
  hair, outfit, hat or pair of glasses needs a large sprite and a walker layer with the same ID.
- `plants.png` and `seeds.png` follow the plant order of `catalog.ts`.
- Alpha is 0 or 255. Objects have a 1 pixel near-black outline, and light comes from the top left.
- Paths, water, soil and fences have 16 variants. The column is a bit mask of matching neighbors: up 1, right 2, down 4, left 8.
- The farm map is the text grid in `src/features/world/walk-farm/farm-map.ts`.
