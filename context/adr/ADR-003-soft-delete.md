# ADR-003: Soft delete only (R03)

**Status:** accepted

## Decision
Rows are never physically deleted. Deleting sets `deleted_at = now()`. Every read filters `deleted_at is null`.
Deleting a project also soft-deletes its tasks in the same transaction.

## Consequences
- Data can be audited and restored.
- `DELETE` endpoints return `204` and `404` when the row is missing or already deleted.
- Checked by lint rule `project/r03-soft-delete` (no `DELETE FROM` in SQL).
