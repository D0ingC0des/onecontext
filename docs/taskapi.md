# TaskAPI

A small projects and tasks API, built with Hono, zod and Postgres. It exists so agents have real code to change and real rules to follow.

## Run it

```bash
cd apps/taskapi
pnpm dev          # http://localhost:8787
```

Without `DATABASE_URL` it keeps data in memory. With it, data goes to Postgres. `PORT` changes the port. There is no login:
this is a demo, so do not expose it.

```bash
curl -X POST localhost:8787/projects -H 'content-type: application/json' -d '{"name":"Launch"}'
curl 'localhost:8787/projects?limit=10'
```

Routes, shapes and error codes are in [API conventions](../context/API_CONVENTIONS.md). `GET /health` answers `{ "status": "ok" }`.

## Rules

| Id | Rule | Checked by |
|---|---|---|
| R01 | Errors are `{ code, message }` with the right status | lint `project/r01-error-format` |
| R02 | Every input is parsed with zod at the boundary | lint `project/r02-validate-input` |
| R03 | Soft delete only, never `DELETE FROM` | lint `project/r03-soft-delete` |
| R04 | UTC ISO 8601 timestamps, camelCase JSON, snake_case columns | tests |
| R05 | Cursor pagination, at most 50 per page | tests |
| R06 | Plural kebab-case routes, no verbs in paths | lint `project/r06-route-naming` |
| R07 | Strict TypeScript, no `any`, explicit return types | typescript-eslint |
| R08 | Every feature ships with tests | review agent and benchmark |

The reasons are in [`context/adr/`](../context/adr).

## Layout

| Path | Content |
|---|---|
| `src/app.ts` | Builds the app. The one place that turns failures into error answers |
| `src/routes/` | One router per resource, with its zod schemas |
| `src/types.ts` | The `Repo` interface |
| `src/memory-repo.ts`, `src/pg-repo.ts` | Its two implementations |
| `src/pagination.ts` | Cursors and the page limit |
| `eslint-rules/` | The project's own lint rules |
| `test/` | Tests of the API and of the lint rules |

New data access goes through `Repo`, in both implementations.
