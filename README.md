# profile-views

A private view counter for a GitHub profile (or any page), running on Cloudflare Workers + D1.

Unlike public badge counters, the count is never shown on the page: the README embeds an invisible 1×1 image, and the numbers are only readable through a key-protected stats endpoint.

## How it works

| Route | What it does |
| --- | --- |
| `GET /count.svg?id=profile` | Adds 1 to today's count for `id` and returns a transparent 1×1 SVG with no-cache headers. |
| `GET /stats?key=…&id=profile&days=30` | Returns the all-time total and per-day counts for the last `days` days (max 365). |

- Only ids listed in `ALLOWED_IDS` (`wrangler.jsonc`) are counted, so nobody can fill the database with junk.
- Counts are stored per day (UTC) in one D1 table: `views(id, day, count)`.
- GitHub fetches README images through its camo proxy; the no-cache headers make it hit the Worker on every view.

**Limitation:** camo hides who the viewer is, so the counter can't exclude your own visits. Check the stats URL instead of your profile.

## Setup

Requires [bun](https://bun.sh) and Node 24 (`nvm use`).

```sh
bun install
bunx wrangler login

# Create the database, then paste the printed database_id into wrangler.jsonc
bunx wrangler d1 create profile-views
bun run db:migrate

# Set the stats key (any long random string)
openssl rand -hex 24 | bunx wrangler secret put STATS_KEY

bun run deploy
```

Then add the pixel to your profile README:

```md
<img src="https://profile-views.<your-subdomain>.workers.dev/count.svg?id=profile" width="1" height="1" alt="">
```

And read your stats at `https://profile-views.<your-subdomain>.workers.dev/stats?key=<STATS_KEY>`.

## Development

```sh
bun run dev        # local Worker with a local D1
bun run test       # vitest, running inside the Workers runtime
bun run typecheck
```
