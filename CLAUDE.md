# RuleRecall: instructions for Claude Code

## Team memory (Meko)

This project's coding standards, architecture decisions and learnings live in ONE shared Meko datapack, used by
every coding agent on the team. Do not copy rules into this file; read them from Meko.

- Datapack id: `d6065d5f-c144-41a4-aef2-62a1b6f9e641` (rulerecall-taskapi)
- Your agent_id: `claude_code:onecontext`

### Protocol
1. **Start:** `conversation_create` with agent_id, datapack_id and a short `title` for the task (required: Meko answers 500 without it). Reuse its id for every call.
2. **Before reading or editing any file (required, never skip):** search the team's context with `context_search`,
   **one short question per topic** the task touches (for example "How must the API return errors?", "How are dates
   sent?"), not one long query listing everything: a short, focused question finds the matching rule with a much
   higher score. Start with the task's main topic, then one question for each of errors, input, deletes, dates, lists,
   routes, types or tests that the task touches.
   In the same turn, ask each question with `knowledgebase_search` too (agent_id, datapack_id): it is the search that finds
   learnings a person approved (`source: memory` in the result). Follow every rule, ADR and approved learning they return.
   Then list the rule ids that apply to this task and apply each one; a change that breaks a returned rule is wrong
   even if the tests pass.
3. **When you make an architecture decision** (new convention, new pattern, a choice between options):
   `memory_add` one sentence, starting with the rule or ADR id if there is one. Add the ADR file in
   `context/adr/` too.
4. **When a human corrects you:** `memory_add` the correction, so no other agent repeats the mistake.
5. **Before finishing:** run `pnpm lint` and `pnpm test`; then `track_token_usage` for this conversation.
