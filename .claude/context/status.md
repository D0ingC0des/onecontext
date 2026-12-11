# OneContext: project status and working notes

Last updated: 2026-12-11 (PRs #18–#22). Next: real-repo check, Pi /todos #193 (repo candidates asked to Muse).

## Where things are
- **Repo:** pnpm monorepo, with `apps/taskapi` (demo API with rules R01–R08), `apps/dashboard` (benchmark page), `packages/meko-client`, `packages/review-agent` and `packages/bench`.
- **Dashboard:** https://onecontext-dashboard.vercel.app. The Vercel project root is `apps/dashboard`.
- **Data:** Supabase schema `onecontext`, read through the restricted role `onecontext_app` (env `DATABASE_URL`, pooler in transaction mode).
- **Meko:** datapack `onecontext-taskapi`. The free plan's quota is lifetime (1000 context searches), so spend searches only on real work.

## Dashboard architecture (PRs #7–#13)
- `pnpm build` runs these steps in order:
  1. `scripts/snapshot.ts` writes `src/snapshot.json` from the database. With no `DATABASE_URL`, or on a 30 s timeout, it keeps the committed file.
  2. Type check.
  3. Client build.
  4. SSR build.
  5. `scripts/prerender.mjs` injects the rendered page into `dist/index.html`.
- The client hydrates from the same snapshot, then refreshes from `/api/summary`.
- `/api/summary` opens one connection per request and runs its queries one after another. Two traps:
  - `Promise.all` on a single connection hangs behind the pooler.
  - A module-level connection shared by concurrent requests queues them.
- **SEO:** canonical, OG/Twitter tags, JSON-LD (WebPage, SoftwareSourceCode, author Organization and Person), favicon, `og.png`, robots and sitemap.
- **Theme:** the light/dark toggle is stored in `localStorage.theme`. An inline script in `<head>` applies it before the first paint. Without a stored choice, the page follows the system setting.
- **Accent:** `--accent` is the Meko orange. Small text uses `--accent-text` (#c2410c in light mode, for contrast).

## CI
- `ci.yml`: lint and test.
- `review.yml`:
  - runs **only for `apps/taskapi/**`** (PR #14);
  - still uses `continue-on-error` until the Anthropic account has credits.
- **Why the path filter:** reviews on dashboard and docs PRs ran Meko searches that could not match anything. They dragged the datapack's context-quality metrics down to 5% high, 70% mid and 25% low, and spent lifetime quota.
- **Deploys:** after a merge, check production. Once, Vercel did not start the production deploy (PR #11) and it had to be triggered by hand.

## Benchmark
- **Pilot:** task T04 with Claude, 690,287 tokens without Meko against 302,637 with Meko (−56%), 0 violations, tests passing.
- **Full run:** scheduled for 2027-01-13/14, with 10 tasks × 2 modes × 2 agents.

## Open items
- **Anthropic credits:** buy them, then remove `continue-on-error` from `review.yml`.
- **Review agent R08:** fixed in PR #18 with a deterministic check (a route added without a change in `apps/taskapi/test`), so it no longer depends on the model.
- **Video and presentation:** 2027-01-14 to 01-16. Keep the pending Meko memory unpromoted, so it can be promoted live in the video.
- **Submission:** by 2027-01-16, then add the video and People's choice voting links to the dashboard.

## CLI (PRs #20–#22)
- `npx --allow-git=all github:D0ingC0des/onecontext init --datapack <id>` writes CLAUDE.md, AGENTS.md, `context/` and `.mcp.json` (with `${MEKO_API_KEY}` from the environment). It never overwrites anything.
- `upload` runs `scripts/upload-context.mjs` from the caller's directory.
- npm 12 refuses git packages by default (EALLOWGIT), hence `--allow-git=all`. The flag goes away once the CLI is published to npm (William's decision).
- Still open in #194: creating the datapack from the command. The REST endpoint is not documented in the repo, and each test creates a real datapack.
- The package has zero dependencies and uses `node:test`. It does not show up in pnpm-lock, and `--frozen-lockfile` passes.

## Windows notes
- The `pnpm`/`claude` `.cmd` shims break on non-ASCII paths. Run pnpm's JS entry (`node .../pnpm/bin/pnpm.cjs`) or `claude.exe` directly.
- Headless Edge cannot render narrower than about 500 px, so check mobile layouts on a real device.
