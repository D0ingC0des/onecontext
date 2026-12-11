# ADR-F04: One public entry point

## Decision
Everything public (functions, classes, types) is exported from `src/index.ts`. Consumers and tests import from there.

## Consequences
A new class or type that is not re-exported from `src/index.ts` is not part of the API.
