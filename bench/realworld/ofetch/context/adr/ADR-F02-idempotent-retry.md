# ADR-F02: Retry only idempotent methods

## Context
A user set `retry: 3` on a POST that timed out on the server side, and three orders were created.

## Decision
Automatic retry applies only to idempotent methods: GET, HEAD, OPTIONS, PUT and DELETE (RFC 9110, section 9.2.2).
POST and PATCH are never retried automatically, even when `retry` is set explicitly. Note that `isPayloadMethod()` is about
request bodies, not idempotency (PUT and DELETE are payload methods but idempotent), so do not use it for this decision.

## Consequences
Every retry change has tests for: a GET retried on 500, a PUT retried on 500 and a POST not retried on 500, all with `retry` set.
