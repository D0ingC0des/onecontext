# TaskAPI: API conventions

## Resources
| Method | Path | Success | Errors |
|---|---|---|---|
| GET | /projects?cursor&limit | 200 `{ items: Project[], nextCursor }` | 400 |
| POST | /projects `{ name }` | 201 Project | 400 |
| GET | /projects/:id | 200 Project | 400, 404 |
| DELETE | /projects/:id | 204 (soft delete, cascades to tasks) | 400, 404 |
| GET | /projects/:id/tasks?cursor&limit | 200 `{ items: Task[], nextCursor }` | 400, 404 |
| POST | /projects/:id/tasks `{ title, dueDate? }` | 201 Task | 400, 422 |
| GET | /tasks/:id | 200 Task | 400, 404 |
| PATCH | /tasks/:id `{ title?, status?, dueDate? }` | 200 Task | 400, 404 |
| DELETE | /tasks/:id | 204 (soft delete) | 400, 404 |

## Shapes
- Project: `{ id, name, createdAt }`
- Task: `{ id, projectId, title, status: 'todo'|'doing'|'done', dueDate: 'YYYY-MM-DD'|null, createdAt, updatedAt }`
- Error: `{ code, message }`

## Error codes
`VALIDATION_ERROR` (400), `INVALID_JSON` (400), `INVALID_CURSOR` (400), `NOT_FOUND` (404),
`ROUTE_NOT_FOUND` (404), `PROJECT_NOT_FOUND` (422), `INTERNAL` (500).
