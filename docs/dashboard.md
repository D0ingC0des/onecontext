# Dashboard

[rulerecall.vercel.app](https://rulerecall.vercel.app) shows the benchmark results and the shared memory timeline. It is a Vite and
React page with one server function, in `apps/dashboard`.

## Where the data comes from

| Data | Source | Updated |
|---|---|---|
| Benchmark results | Postgres, through `/api/summary` | On each visit, cached for 5 minutes |
| First paint | `src/snapshot.json`, written during the build | On each deploy |
| Memory timeline | `src/memory.json`, committed by a scheduled job | Checked every 6 hours |

The page is rendered during the build, so it opens with real numbers and search engines can read it. The browser then asks for newer
runs. If the database cannot be reached during the build, the committed snapshot is used.

## How numbers are combined

- **Rules followed** adds up every isolated agent and model.
- **Cost, tokens and quality** use only the primary model, `PRIMARY_MODEL` in `src/model.ts`.
- Runs recorded before isolation are labelled *pilot*.

## Work on it

```bash
cd apps/dashboard
pnpm dev                 # the page with the committed data, without /api
pnpm snapshot            # refresh results, needs DATABASE_URL
pnpm memory:snapshot     # refresh the timeline, needs MEKO_API_KEY and MEKO_DATAPACK_ID
pnpm build
pnpm test
```

`MEKO_DATAPACK_ID` takes several ids here, separated by commas. The snapshot scripts are TypeScript run directly by Node, so use a
version that supports it, such as 24.

## Deployment

Vercel builds from `apps/dashboard` and deploys `main`. It needs `DATABASE_URL`. The Meko key is not sent to Vercel: the timeline job
runs on GitHub.

When a headline result changes, also update the description in `index.html` and the image `public/og.png`. They are not generated.

Two traps in `/api/summary`:

- Run its queries one after another. Parallel queries on one connection hang behind Supabase's pooler.
- Open one connection per request. A shared one makes visitors wait for each other.

## Protecting `/api/summary`

- **Rate limit:** 60 requests per minute per IP on `/api/`, then `429`. It is a rule in the Vercel Firewall ("API rate limit"), not code,
  so a copy of this project needs its own rule.
- **Cache:** the CDN keeps the answer for 5 minutes. Any query string is refused with `400`, because each one would skip the cache and
  open a database connection.
- **Methods:** only `GET` and `HEAD`; others get `405`.
- **Logs:** one line per call that reaches the function, with route, status, time and error code. IPs, keys and database messages stay out.
- **No pagination:** the route returns totals and at most the 200 latest runs.
