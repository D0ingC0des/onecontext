# RuleRecall: project status and working notes

Last updated: 2026-12-18. Public documentation is in `docs/`; this file holds working notes. The video is on YouTube and the HackerEarth submission is published (still editable); next: January runs, then update the submission if the numbers change.

## Where things are
- **Repo:** pnpm monorepo, with `apps/taskapi` (demo API with rules R01–R08), `apps/dashboard` (benchmark page), `packages/meko-client`, `packages/review-agent` and `packages/bench`.
- **Dashboard:** https://rulerecall.vercel.app. The Vercel project root is `apps/dashboard`.
- **Data:** Supabase schema `onecontext`, read through the restricted role `onecontext_app` (env `DATABASE_URL`, pooler in transaction mode).
- **Meko:** datapack `rulerecall-taskapi`. The free plan's quota is lifetime (1000 context searches), so spend searches only on real work.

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
- `/api/` is rate limited by a Vercel Firewall rule (60/min per IP), and `api/_guard.ts` refuses query strings and other methods. TaskAPI has no rate limit on purpose: it is the measured surface, so do not change it before the January runs.
- **SEO:** canonical, OG/Twitter tags, JSON-LD (WebPage, SoftwareSourceCode, author Organization and Person), favicon, `og.png`, robots and sitemap.
- **Theme:** the light/dark toggle is stored in `localStorage.theme`. An inline script in `<head>` applies it before the first paint. Without a stored choice, the page follows the system setting.
- **Accent:** `--accent` is the Meko orange. Small text uses `--accent-text` (#c2410c in light mode, for contrast).

## Dashboard version
- The footer shows `v1.N`: the `1` is fixed and `N` is the total of deployments, previews included. GitHub records none for this repo, so count them in Vercel (project `onecontext-dashboard`).
- Change it only in `apps/dashboard/package.json`; `src/consts/app-version.ts` reads it. Update it at the end of each work session. Set the number the deploy will have once merged: each push to a PR adds one, and the merge adds another.
- The npm package `rulerecall` has its own semver version and does not follow this rule.

## CI
- `ci.yml`: lint and test.
- `review.yml`:
  - runs **only for `apps/taskapi/**`** (PR #14) and for `packages/review-agent/**`, so a reviewer change is tested by itself;
  - fails the check on a broken rule (`REVIEW_FAIL_ON_VIOLATION=1`) or a job error, and skips forks (no secrets). `main` has no branch protection, so GitHub does not lock the merge button;
  - asks for structured outputs (`output_config.format`). A forced `tool_choice` returns 400 on Sonnet 5.5, and that is what kept the job red.
- **Why the path filter:** reviews on dashboard and docs PRs ran Meko searches that could not match anything. They dragged the datapack's context-quality metrics down to 5% high, 70% mid and 25% low, and spent lifetime quota.
- **Deploys:** after a merge, check production. Once, Vercel did not start the production deploy (PR #11) and it had to be triggered by hand.

## Benchmark
- **Isolated results (2026-12-11):** see `bench/realworld/ofetch/RESULTS.md`. On ofetch, hidden team-rule checks pass 10/10 with Meko
  and 2/10 without, on Sonnet 5.5 and Haiku 5.5 (15/15 and 3/15 with Codex); cost per task on Claude is about 1.4× to 2.8× higher with Meko. On T04 both modes have 0 violations.
- **Dashboard headline:** rules followed, added up across every agent (15/15 vs 3/15; `rulesAcrossAgents`). Cost, tokens and quality stay on `claude-sonnet-5-5` (`PRIMARY_MODEL` in `apps/dashboard/src/model.ts`), with cost next to it.
  Tokens are fresh input + output; prompt-cache reads are in `cache_read_tokens`.
- **The T04 pilot (−56% tokens) was contaminated** by the operator's config and is shown only as *pilot*.
- **Running the bench:** needs `ANTHROPIC_API_KEY` (isolated `--bare`), `MEKO_API_KEY`, `DATABASE_URL`; model via `BENCH_CLAUDE_MODEL`.
  `pnpm bench --tasks T04` (taskapi, saves to the DB) and `pnpm realworld` then `pnpm import:realworld` (ofetch, valid runs only).
- **Run guards:** a run is invalid if a skill loads, the operator's memory is mentioned, a file write is denied, or a Meko call fails.
- **Bench traps:** clones live in `BENCH_TMP` (not `os.tmpdir()`, which gives an 8.3 path Claude Code will not write to); Meko answers
  500 to `conversation_create` without `title`; Codex runs with a fresh `CODEX_HOME` (login + Meko only) and `windows.sandbox="unelevated"` (otherwise
  workspace-write is read-only on Windows); an empty patch invalidates a run. `pnpm realworld --agent codex` runs Codex on ofetch.
- **Full run:** scheduled for 2027-01-13/14, with 10 tasks × 2 modes × 2 agents.

## Open items
- **Anthropic credits:** bought 2026-12-11 (about $5); another top-up is planned for January, before the full run.
- **Review agent R08:** fixed in PR #18 with a deterministic check (a route added without a change in `apps/taskapi/test`), so it no longer depends on the model.
- **Video:** narrated version assembled 2026-12-18: `hackatoons/rulerecall-video/video-final.mp4` (3:15, 1080p, outside the repo). The voice was recorded per scene in `voz/`
  (scene 4 in four parts; scene 6 re-recorded the same day). `fonte/monta.py` speeds up or slows down each scene to match its narration, so captions follow the voice; rerun it after re-recording a line.
  Drafts without voice and older versions were deleted; only `cenas/` and the final video remain. A 720p review copy (4.3 MB) is in the Drive folder "Claude ↔ Muse";
  the full file is too large for the Drive connector. Scene 8 shows the ADR-001 memory being approved (promoted 2026-12-14 20:39 UTC).
  Reviewed and approved by William and Muse on 2026-12-18 (William keeps his name on scene 8). Published on YouTube: https://youtu.be/kCBIDmeSOQI
  (link added to the README and the dashboard hero). The YouTube title and description are in the Pi archive, `artefatos` id 55.
- **Measure the double search:** since PR #54 each question runs `context_search` and `knowledgebase_search`. Its extra cost is not measured yet; measure it in the January run.
- **Submission: PUBLISHED on HackerEarth 2026-12-18 15:49 BRT** (Challenge 1: One Memory, Every Coding Agent; official deadline 2027-01-17 23:59 PT). It stays editable ("Edit Submission").
  Sent: title, description, theme, video, demo (dashboard), repository, an 8-slide presentation PDF (v2, after Muse's review) and a source zip (`git archive` of `main` after PR #56),
  plus run instructions from the README. G2 review left empty. Files are outside the repo in `hackatoons/rulerecall-submissao` (deck source `fonte/deck.html`, PDF via `fonte/pdf.cjs`).
  Still open: if the January runs change the numbers, edit the description, PDF and zip; add the People's choice voting link to the dashboard when it exists; decide unlisted vs public for the video.

## Approved memories (2026-12-14)
- `context_search` never returns promoted memories (distance ~1.02 in Meko; the cause is a guess, likely the embedding). The portal's own search missed it too. The protocol and the
  review agent now also call `knowledgebase_search`. It must be in place before the January runs, because it changes the measured protocol.
- Existing repositories keep the old protocol: `init` skips a file that already has the Meko section.

## CLI (PRs #20–#22)
- `npx rulerecall init` creates the datapack (or takes `--datapack <id>`) and writes CLAUDE.md, AGENTS.md, `context/`, `.mcp.json` and `.codex/config.toml` (key from the environment). It never overwrites anything.
- `upload` runs `packages/cli/src/upload.mjs` (`scripts/upload-context.mjs` only imports it) from the caller's directory and finds the datapack id in the agent files.
- npm 12 refuses git packages by default (EALLOWGIT), so running from GitHub needs `--allow-git=all`. From npm it does not.
- **On npm since 2026-12-14:** `rulerecall` 0.1.0, then 0.1.1 the same day (double search), from `packages/cli`, under the account `inovatechwebia`.
- **Names:** OneContext until 2026-12-14, then OneRecall for a few hours, now RuleRecall. `onecontext` on npm and one-context.com belong to another product for Claude and Codex, and OneRecall® is a drug-recall product by Inmar. The Meko datapacks were renamed too. The DB schema and role, agent ids (`*:onecontext`) and the review comment marker keep the first name on purpose: stored data depends on them.
- **To publish a new version:** raise it in `packages/cli/package.json`, then `npm publish` there, in an interactive terminal (npm requires two-factor confirmation). Right after a publish the tarball can answer 404 for about 5 minutes (CDN cache): wait before treating it as a failure.
- Datapack creation uses the MCP tool `datapack_create` over plain fetch (`packages/cli/src/meko.mjs`). Meko requires a `conversation_id` but accepts a fresh UUID. Datapack names are unique across all of Meko, hence the random suffix. Never retried. Each real run creates a datapack: delete it after testing.
- Codex ignores `.codex/config.toml` until the user trusts the folder.
- The package has zero dependencies and uses `node:test`. It does not show up in pnpm-lock, and `--frozen-lockfile` passes.

## Memory timeline
- `.github/workflows/memory-snapshot.yml` refreshes `apps/dashboard/src/memory.json` from both datapacks every 6 h and commits on change (which redeploys).

## Windows notes
- The `pnpm`/`claude` `.cmd` shims break on non-ASCII paths. Run pnpm's JS entry (`node .../pnpm/bin/pnpm.cjs`) or `claude.exe` directly.
- Headless Edge cannot render narrower than about 500 px, so check mobile layouts on a real device.
