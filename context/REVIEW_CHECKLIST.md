# Team standards for a change to TaskAPI: review checklist

Use this checklist for any change to apps/taskapi (routes, repo, errors, input validation, deletes, dates,
pagination, route naming, TypeScript types, tests). One line per rule; the ADR has the reasoning.

- **Error format (R01, ADR-001):** errors are JSON `{ code, message }` with the correct HTTP status. Handlers throw only `ApiError` or `notFound()`, never a raw `Error`.
- **Input validation (R02, ADR-002):** body, query and params are parsed with a zod schema when read: `schema.parse(await c.req.json())`. Ids are UUIDs.
- **Deletes (R03, ADR-003):** soft delete only, `deleted_at = now()`. No `DELETE FROM`. Reads filter `deleted_at is null`. Deleting a project soft-deletes its tasks.
- **Dates (R04, ADR-004):** timestamps are UTC ISO 8601 (`toISOString()`, ending in Z); dates are `YYYY-MM-DD`. JSON camelCase, columns snake_case.
- **Pagination (R05, ADR-005):** lists use `?cursor=&limit=` and return `{ items, nextCursor }`; limit default 20, max 50; no offset.
- **Route naming (R06, ADR-006):** plural kebab-case nouns (`/projects/:id/tasks`, `/due-tasks`); no verbs in paths; the HTTP method is the verb; partial updates use PATCH.
- **TypeScript (R07, ADR-007):** strict, no `any`, explicit return types on handlers (`Promise<Response>`).
- **Tests (R08, ADR-008):** every new endpoint or behaviour adds a Vitest happy-path test and an error-path test in apps/taskapi/test.
- **Data access:** routes never call SQL directly; they go through the `Repo` interface, implemented in both `memory-repo.ts` and `pg-repo.ts`.
