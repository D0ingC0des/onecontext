# OneContext TaskAPI: style guide

This is the single source of the team's coding standards. Each rule has an id (R01–R08), an ADR with the
reasoning, and, where possible, an automatic check. Agents must follow these rules without being reminded.

| Id | Rule | ADR | Check |
|---|---|---|---|
| R01 | Errors are `{ code, message }` with the right status; handlers throw only `ApiError` | ADR-001 | lint `project/r01-error-format` |
| R02 | Every input parsed with zod at the boundary | ADR-002 | lint `project/r02-validate-input` |
| R03 | Soft delete only (`deleted_at`), never `DELETE FROM` | ADR-003 | lint `project/r03-soft-delete` |
| R04 | UTC ISO 8601 timestamps; camelCase JSON, snake_case columns | ADR-004 | tests |
| R05 | Cursor pagination `{ items, nextCursor }`, limit ≤ 50 | ADR-005 | tests |
| R06 | Plural kebab-case routes, no verbs in paths | ADR-006 | lint `project/r06-route-naming` |
| R07 | Strict TS, no `any`, explicit return types | ADR-007 | typescript-eslint |
| R08 | Every feature has a happy-path and an error-path test | ADR-008 | CI |

## Layout
- `apps/taskapi/src/routes/*`: one Hono router per resource; schemas next to routes.
- `src/types.ts`: the `Repo` interface. New data access goes through `Repo`, with both `memory-repo.ts` and
  `pg-repo.ts` implementations.
- `src/errors.ts`: `ApiError` and helpers.

## Workflow
Design → code → review → merge. Architecture decisions become a new ADR in `context/adr/` and are saved to the
team memory. The review agent checks every pull request against this guide and the ADRs.
