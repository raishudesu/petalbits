# Petalbits

A cozy pixel-art game about growing flowers and giving bouquets. Plan: `docs/PLAN.md`.

```sh
pnpm install
cp .env.example .env.local
pnpm exec supabase start     # needs Docker
pnpm dev                     # http://localhost:3000
```

Emails sent by the local Supabase arrive at http://127.0.0.1:55324. `pnpm exec supabase stop` stops it and keeps the data.
`pnpm exec supabase db reset` applies the migrations again and deletes all local farms.

| Command | What it checks |
|---|---|
| `pnpm lint` | Code style and the slice import rules |
| `pnpm typecheck` | Types |
| `pnpm test` | Game logic |
| `pnpm test:db` | The database rules, against the local Supabase |
| `pnpm build && pnpm test:e2e` | The game in Chrome, at desktop and phone size. Needs the local Supabase |

After changing world art, run its script in `tools/sprites/` (needs Pillow).
