# Team FAQ

Generated from STYLE_GUIDE.md by the upload script; edit the guide, not this file.

## How must the API return errors?
R01 (ADR-001): Errors are `{ code, message }` with the right status; handlers throw only `ApiError`

## How do we validate request input?
R02 (ADR-002): Every input parsed with zod at the boundary

## How do we delete records?
R03 (ADR-003): Soft delete only (`deleted_at`), never `DELETE FROM`

## How are dates stored and sent?
R04 (ADR-004): UTC ISO 8601 timestamps; camelCase JSON, snake_case columns

## How do lists paginate?
R05 (ADR-005): Cursor pagination `{ items, nextCursor }`, limit ≤ 50

## How do we name routes?
R06 (ADR-006): Plural kebab-case routes, no verbs in paths

## Which TypeScript rules apply?
R07 (ADR-007): Strict TS, no `any`, explicit return types

## What tests does a feature need?
R08 (ADR-008): Every feature has a happy-path and an error-path test
