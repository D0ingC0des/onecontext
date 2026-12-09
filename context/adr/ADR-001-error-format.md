# ADR-001: API error format

**Status:** accepted

## Decision
Every API error is returned as JSON `{ "code": string, "message": string }` with the correct HTTP status.
Handlers never throw raw errors to the client.

## Why
Clients (and agents) can handle errors in one way, and logs stay consistent.
