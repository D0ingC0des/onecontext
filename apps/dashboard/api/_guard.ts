// Request rules for the public API. Files starting with "_" are not deployed as routes.
export interface Refusal { status: 400 | 405; code: string; message: string }

/**
 * The CDN caches each URL apart, query string included, so `?x=1`, `?x=2`... would each skip the cache and open a
 * database connection. The route takes no parameters, so any query string is refused before touching the database.
 */
export function refuse(method: string | undefined, url: string | undefined): Refusal | null {
  if (method !== 'GET' && method !== 'HEAD') return { status: 405, code: 'METHOD_NOT_ALLOWED', message: 'use GET' };
  if ((url ?? '').includes('?')) return { status: 400, code: 'VALIDATION_ERROR', message: 'this route takes no query parameters' };
  return null;
}

/** Only the error's code or class. Driver messages can carry the host, the user or the SQL, so they stay out of the logs. */
export function errorLabel(e: unknown): string {
  const code = (e as { code?: unknown } | null)?.code;
  if (typeof code === 'string') return code;
  return e instanceof Error ? e.name : 'unknown';
}
