# ADR-006: Route naming (R06)

**Status:** accepted

## Decision
Routes are plural, kebab-case resource nouns: `/projects`, `/projects/:id/tasks`, `/due-tasks`.
No verbs in paths (`/getTasks`, `/tasks/create` are wrong); the HTTP method is the verb.
Partial updates use `PATCH`. Database columns are snake_case.

## Consequences
- Checked by lint rule `project/r06-route-naming`.
