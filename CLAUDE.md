# OneContext: instructions for Claude Code

## Team memory (Meko)

This project's coding standards, architecture decisions and learnings live in ONE shared Meko datapack, used by
every coding agent on the team. Do not copy rules into this file; read them from Meko.

- Datapack id: `d6065d5f-c144-41a4-aef2-62a1b6f9e641` (onecontext-taskapi)
- Your agent_id: `claude_code:onecontext`

### Protocol
1. **Start:** `conversation_create` (agent_id above, datapack id above). Reuse its id for every call.
2. **Before writing code:** `context_search` with the task in one sentence. Follow every rule (R01–R08) and ADR
   it returns. If the task touches errors, input, deletes, dates, lists, routes, types or tests, search for that
   topic specifically.
3. **When you make an architecture decision** (new convention, new pattern, a choice between options):
   `memory_add` one sentence, starting with the rule or ADR id if there is one. Add the ADR file in
   `context/adr/` too.
4. **When a human corrects you:** `memory_add` the correction, so no other agent repeats the mistake.
5. **Before finishing:** run `pnpm lint` and `pnpm test`; then `track_token_usage` for this conversation.
