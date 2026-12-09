# ADR-005: Cursor pagination, max 50 (R05)

**Status:** accepted

## Decision
List endpoints accept `?cursor=&limit=` and return `{ items, nextCursor }`. `limit` defaults to 20 and is capped
at 50 (above that: `400`). The cursor is an opaque base64url of `(createdAt, id)`; ordering is `created_at, id`.
Offset pagination is not used. A malformed cursor returns `400 INVALID_CURSOR`.

## Consequences
- Stable pages under concurrent inserts.
- `nextCursor` is `null` on the last page.
