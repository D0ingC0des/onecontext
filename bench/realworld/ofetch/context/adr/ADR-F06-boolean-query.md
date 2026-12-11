# ADR-F06: Booleans in the query string are 1 and 0

## Context
Our backends parse query flags as integers, and long URLs with `true`/`false` repeated were hitting log and proxy limits.
Some callers also dropped `false` flags, so the server could not tell "false" from "not sent".

## Decision
In the `query` option, `true` is serialized as `1` and `false` as `0`. Never `true`/`false` spelled out, and `false` is
never omitted.

## Consequences
Tests for query serialization check the raw query string the server receives, e.g. `active=1&archived=0`.
