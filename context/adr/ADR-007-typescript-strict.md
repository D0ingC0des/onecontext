# ADR-007: Strict TypeScript, no any (R07)

**Status:** accepted

## Decision
`strict` and `noUncheckedIndexedAccess` are on. `any` is forbidden; use `unknown` and narrow. Exported functions
and route handlers declare their return type (`Promise<Response>`).

## Consequences
- Checked by `@typescript-eslint/no-explicit-any` and `explicit-function-return-type`.
