# ADR-F05: Call hooks run first, instance hooks run last

## Context
Instances created with `ofetch.create()` carry team-wide hooks (logging, metrics, auth refresh). When a call passed its own
hooks, the instance hooks were silently dropped, and requests went out without auth refresh or logs.

## Decision
When both the instance and the call define a hook (`onRequest`, `onRequestError`, `onResponse`, `onResponseError`), both run.
The call's hooks run **first** and the instance's hooks run **last**, so cross-cutting hooks observe the final state after the
call has adjusted the request. This applies to single hooks and to arrays of hooks.

## Consequences
Tests for any hook change check both that both sets ran and the order `["call", "instance"]`.
