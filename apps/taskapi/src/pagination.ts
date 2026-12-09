// R05: cursor pagination, limit capped at 50.
import { z } from 'zod';
import { ApiError } from './errors.js';

export const MAX_LIMIT = 50;

export const pageQuerySchema = z.object({
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(MAX_LIMIT).default(20),
});

export interface CursorKey {
  createdAt: string;
  id: string;
}

export function encodeCursor(key: CursorKey): string {
  return Buffer.from(`${key.createdAt}|${key.id}`, 'utf8').toString('base64url');
}

export function decodeCursor(cursor: string): CursorKey {
  const raw = Buffer.from(cursor, 'base64url').toString('utf8');
  const [createdAt, id] = raw.split('|');
  if (!createdAt || !id || Number.isNaN(Date.parse(createdAt))) {
    throw new ApiError(400, 'INVALID_CURSOR', 'cursor is not valid');
  }
  return { createdAt, id };
}
