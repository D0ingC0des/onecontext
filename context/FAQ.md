# TaskAPI team FAQ

Short answers to the questions agents ask before a change. Each answer names its rule and ADR; STYLE_GUIDE.md is the source.

## How must the API return errors?
R01 (ADR-001): every error is JSON `{ code, message }` with the right HTTP status; handlers throw only `ApiError`.

## How do we validate request input?
R02 (ADR-002): every input (body, params, query) is parsed with zod at the route boundary before use.

## How do we delete records?
R03 (ADR-003): soft delete only, setting `deleted_at`; never `DELETE FROM`. Deleted records behave as not found.

## How are dates stored and sent?
R04 (ADR-004): UTC ISO 8601 timestamps; camelCase JSON fields, snake_case columns.

## How do lists paginate?
R05 (ADR-005): cursor pagination returning `{ items, nextCursor }`, with limit at most 50.

## How do we name routes?
R06 (ADR-006): plural kebab-case paths, no verbs in paths; the HTTP method says the action.

## Which TypeScript rules apply?
R07 (ADR-007): strict TypeScript, no `any`, explicit return types.

## What tests does a feature need?
R08 (ADR-008): every feature has a happy-path test and an error-path test.
