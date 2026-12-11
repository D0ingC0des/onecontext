# ADR-F01: New error kinds extend FetchError with a stable code

## Context
Users had to match error messages (for example "timeout" or "aborted") to tell failures apart, and every wording change broke them.

## Decision
Every new kind of failure is a class that extends `FetchError`, sets `name` to the class name and carries a `code` string
that never changes once released (e.g. `class FetchTimeoutError extends FetchError { code = "TIMEOUT" }`).
Never throw a plain `Error`, and never reuse an existing error with a different message. The class is exported from `src/index.ts`.

## Consequences
`err instanceof FetchError` keeps working for everyone, and `err.code === "TIMEOUT"` is the supported way to branch.
