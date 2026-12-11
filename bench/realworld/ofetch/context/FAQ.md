# Team FAQ

Generated from STYLE_GUIDE.md by the upload script; edit the guide, not this file.

## How do I add a new error kind?
F01 (ADR-F01): Every new error kind is a subclass of `FetchError` with a stable string `code` (e.g. `"TIMEOUT"`). Callers branch on `code`, never on the message.

## Which requests are retried?
F02 (ADR-F02): Automatic retry never repeats a non-idempotent request: POST and PATCH are never retried, even when `retry` is set. GET, HEAD, OPTIONS, PUT and DELETE are idempotent and may be retried.

## How do tests make requests?
F03 (ADR-F03): Tests run against the local h3 server in `test/`; no test reaches the internet.

## Where are public functions and types exported from?
F04 (ADR-F04): Everything public is exported from `src/index.ts`; nothing is imported from deep paths.

## In which order do hooks run?
F05 (ADR-F05): Instance hooks and call hooks both run: call hooks first, instance hooks last.

## How are boolean values sent in the query option?
F06 (ADR-F06): Booleans in the `query` option are sent as `1` and `0`: never `true`/`false` spelled out, and `false` is never omitted.

## How does retry handle Retry-After?
F07 (ADR-F07): After a 429/503, `Retry-After` is honoured only in seconds, waiting at most 2 s; the HTTP-date form is ignored.
