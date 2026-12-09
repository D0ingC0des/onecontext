# ADR-001: API error format (R01)

**Status:** accepted

## Context
Clients and agents had to handle several error shapes: raw strings, stack traces, framework defaults.

## Decision
Every API error is returned as JSON `{ "code": string, "message": string }` with the correct HTTP status.
Route handlers only throw `ApiError` (or a helper such as `notFound()` that returns one). A single `app.onError`
handler converts `ApiError`, `ZodError` and invalid JSON into that shape; anything else becomes `500 INTERNAL`.

## Consequences
- `code` is UPPER_SNAKE_CASE and stable; `message` is for humans and may change.
- Never return stack traces or database messages to the client.
- Checked by lint rule `project/r01-error-format`.
