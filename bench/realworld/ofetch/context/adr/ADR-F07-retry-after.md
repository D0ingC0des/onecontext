# ADR-F07: Retry-After is honoured in seconds only, capped at 2 s

## Context
Some upstreams answer 429/503 with `Retry-After: 60` or more, which froze user-facing requests for a minute. Others send an
HTTP date computed from a skewed clock, sometimes hours ahead.

## Decision
When ofetch retries after a 429 or 503, it honours `Retry-After` only in its delta-seconds form, and waits at most **2 seconds**
(`min(seconds, 2) * 1000` ms). The HTTP-date form is ignored: the retry follows the normal `retryDelay`.

## Consequences
Tests use a local server that answers 429 once and measure, on the server, the gap between the two requests.
