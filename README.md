<img src="src/app/icon.png" alt="Petalbits logo" width="96" height="96">

# Petalbits

A cozy pixel-art game about growing flowers and making bouquets. It is single player and works offline. Plan: `docs/PLAN.md`.

## Play

```sh
docker compose up -d --build     # http://localhost:3030
```

Building needs the internet for packages and fonts. Playing does not. The game starts again with Docker until you run
`docker compose down`, which does not touch your farm. `PORT=4000 docker compose up -d` uses another port.

## Your farm

The farm is saved in the browser, in the localStorage of `http://localhost:3030`.

- Clearing the site data in the browser deletes the farm. The only other copies are the files you export.
- Another browser, port or address, also `http://127.0.0.1:3030`, has its own farm.
- **Move farm** in the game exports the farm to a file. Import that file in the other browser to play on there.

## Development

```sh
pnpm install
pnpm dev     # http://localhost:3000
```

| Command | What it checks |
|---|---|
| `pnpm lint` | Code style and the slice import rules |
| `pnpm typecheck` | Types |
| `pnpm test` | Game logic |
| `pnpm test:e2e` | The game in Chrome, at desktop and phone size. Builds and starts the Docker container on port 3030 first |

After changing world art, run its script in `tools/sprites/` (needs Pillow).
