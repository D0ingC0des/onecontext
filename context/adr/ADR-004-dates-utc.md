# ADR-004: Dates in UTC, ISO 8601 on the wire (R04)

**Status:** accepted

## Decision
Timestamps are stored as `timestamptz` and returned as ISO 8601 strings in UTC (ending in `Z`), via
`Date.prototype.toISOString()`. Calendar dates without time (for example `dueDate`) use `date` and `YYYY-MM-DD`.
JSON fields are camelCase (`createdAt`, `dueDate`); database columns are snake_case.

## Consequences
- No local time zones in the API. Clients convert for display.
