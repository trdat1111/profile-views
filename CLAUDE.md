# profile-views

Private view counter: a Cloudflare Worker (`src/index.ts`) + D1 database. Embedded as an invisible 1×1 SVG in the GitHub profile README (`trdat1111/trdat1111`); counts are read via `/stats?key=…`.

## Commands

Use **nvm's Node 24** (`nvm use`, see `.nvmrc`). The default `/usr/local/bin/node` is an x64 build under Rosetta and can't load the arm64 native packages bun installs (tsc, rolldown, workerd).

```sh
bun install
bun run typecheck   # tsc --noEmit
bun run test        # vitest in the Workers runtime (@cloudflare/vitest-plugin)
bun run dev         # wrangler dev, local D1
bun run deploy      # wrangler deploy
bun run db:migrate  # apply migrations/ to the remote D1
```

Run typecheck + tests before every commit.

## Conventions

- Package manager: bun (`bun.lock`). Tabs for indentation.
- Schema changes go in a new numbered file in `migrations/`; never edit an applied one.
- `STATS_KEY` is a Wrangler secret. Never put it in code, `wrangler.jsonc`, commits or `.dev.vars` checked into git.
- The D1 `database_id` in `wrangler.jsonc` is not secret and is committed.
- Test env types live in `test/env.d.ts` (`Cloudflare.Env`, `GlobalProps.mainModule`). Tests clear the `views` table in `beforeEach` (`test/apply-migrations.ts`) because storage is not isolated per test.
- `@cloudflare/vitest-pool-workers` is deprecated; use `@cloudflare/vitest-plugin` (`cloudflareTest()` in `vitest.config.ts`).

## Progress

Status, decisions and pending steps: `TASK.md` (local only, gitignored).
