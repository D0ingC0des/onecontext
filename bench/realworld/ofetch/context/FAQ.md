# ofetch team FAQ

Short answers to the questions agents ask before a change. Each answer names its rule and ADR; STYLE_GUIDE.md is the source.

## How do I add a new error kind?
F01 (ADR-F01): a class that extends FetchError, with a stable string `code` (e.g. "TIMEOUT"); callers branch on `code`, never on the message.

## Which requests are retried?
F02 (ADR-F02): only idempotent methods (GET, HEAD, OPTIONS, PUT, DELETE). POST and PATCH are never retried, even when `retry` is set.

## How do tests make requests?
F03 (ADR-F03): against the local h3 server in test/; no test reaches the internet.

## Where are public functions and types exported from?
F04 (ADR-F04): everything public is exported from src/index.ts; nothing is imported from deep paths.

## In which order do hooks run?
F05 (ADR-F05): instance hooks and call hooks both run: call hooks first, instance hooks last.

## How are boolean values sent in the query option?
F06 (ADR-F06): `true` as 1 and `false` as 0; never true/false spelled out, and false is never omitted.

## How does retry handle Retry-After?
F07 (ADR-F07): after a 429 or 503, only the seconds form is honoured, waiting at most 2 s; the HTTP-date form is ignored.
