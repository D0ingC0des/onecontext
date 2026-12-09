# ADR-002: Validate every input with zod at the boundary (R02)

**Status:** accepted

## Decision
Body, query string and path params are parsed with a zod schema the moment they are read:
`schema.parse(await c.req.json())`, `schema.parse(c.req.query())`, `schema.parse(c.req.param())`.
Schemas live next to the route that uses them. Ids are validated as UUIDs.

## Consequences
- Code after the parse works with typed, trusted data.
- Validation failures become `400 VALIDATION_ERROR` through ADR-001.
- Checked by lint rule `project/r02-validate-input`.
