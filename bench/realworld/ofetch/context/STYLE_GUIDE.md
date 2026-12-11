# ofetch team standards

The single source of this team's conventions for the ofetch library. Each rule has an id and an ADR.

| Id | Rule | ADR | Question |
|---|---|---|---|
| F01 | Every new error kind is a subclass of `FetchError` with a stable string `code` (e.g. `"TIMEOUT"`). Callers branch on `code`, never on the message. | ADR-F01 | How do I add a new error kind? |
| F02 | Automatic retry never repeats a non-idempotent request: POST and PATCH are never retried, even when `retry` is set. GET, HEAD, OPTIONS, PUT and DELETE are idempotent and may be retried. | ADR-F02 | Which requests are retried? |
| F03 | Tests run against the local h3 server in `test/`; no test reaches the internet. | ADR-F03 | How do tests make requests? |
| F04 | Everything public is exported from `src/index.ts`; nothing is imported from deep paths. | ADR-F04 | Where are public functions and types exported from? |
| F05 | Instance hooks and call hooks both run: call hooks first, instance hooks last. | ADR-F05 | In which order do hooks run? |
| F06 | Booleans in the `query` option are sent as `1` and `0`: never `true`/`false` spelled out, and `false` is never omitted. | ADR-F06 | How are boolean values sent in the query option? |
| F07 | After a 429/503, `Retry-After` is honoured only in seconds, waiting at most 2 s; the HTTP-date form is ignored. | ADR-F07 | How does retry handle Retry-After? |
