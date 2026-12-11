# ADR-F03: Tests never reach the internet

## Decision
Tests use the h3 server started in `test/index.test.ts` (`listener.url`). New tests add a route there instead of calling a public API.

## Consequences
The suite runs offline and in under a second. The two existing tests that call jsonplaceholder are legacy.
