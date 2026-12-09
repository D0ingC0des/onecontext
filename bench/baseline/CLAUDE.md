# TaskAPI: notes for Claude Code

This file is maintained by the developer who uses Claude Code. It was written months ago and only covers what
this developer ran into.

- API errors: return JSON `{ code, message }` with the right HTTP status.
- Validate request bodies with zod.
- We use soft delete (`deleted_at`).
- Run `pnpm lint` and `pnpm test` before finishing.
