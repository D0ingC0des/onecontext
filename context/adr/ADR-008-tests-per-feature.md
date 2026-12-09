# ADR-008: Every feature ships with tests (R08)

**Status:** accepted

## Decision
Every new endpoint or behaviour adds Vitest tests in `apps/taskapi/test/` covering at least the happy path and one
error path. Tests use `createApp(createMemoryRepo())` and `app.request()`; no network or database.

## Consequences
- CI runs `pnpm lint` and `pnpm test` on every pull request; a red build blocks the merge.
