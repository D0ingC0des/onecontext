# Troubleshooting

## Setting up

| Symptom | Cause | Fix |
|---|---|---|
| `EALLOWGIT` from npm | npm 12 refuses git packages by default | Use `npx rulerecall`, or add `--allow-git=all` to run from GitHub |
| `Set MEKO_API_KEY` | The key is not in this terminal | Export it and try again |
| `Meko refused the API key (401)` | Wrong or expired key | Create a new one in Meko Cloud |
| `init` did not create a datapack | `--datapack`, an existing agent file or `MEKO_DATAPACK_ID` already gave an id | Unset the variable, or remove the Meko section from the agent files |
| `.mcp.json` skipped as not valid JSON | The file has a syntax error or comments | Fix it and run `init` again |
| `No datapack found here` on `upload` | Wrong folder, or `init` has not run | Go to the repository root |

## Agents

| Symptom | Cause | Fix |
|---|---|---|
| Codex does not list `meko` | The folder is not trusted | Open Codex there and trust it, then run `codex mcp list` |
| Claude Code does not list `meko` | The project server was not approved | Run `/mcp` inside Claude Code |
| Meko answers 401 in the agent | The agent started without the key | Export the key, then restart the agent |
| The agent ignores a rule | It did not search, or the search missed the rule | Check that it called `context_search`, then see [Writing standards](writing-standards.md) |
| The agent ignores an approved learning | The agent files come from `rulerecall` 0.1.0, which only used `context_search` | Delete the Meko section from `CLAUDE.md` and `AGENTS.md`, then run `init --datapack <id>` with 0.1.1 or later |
| The agent follows an old rule | The change was not uploaded | Run `upload` |
| A strange "decision" keeps coming back | An old memory describes a discarded attempt | Delete that memory in Meko |

## Upload

| Symptom | Cause | Fix |
|---|---|---|
| `current version not listed yet, old ones kept` | Meko is still processing the file | Run `upload` again in a minute |
| Two files replace each other | Same name in different folders | Rename one of them |
| A deleted rule file still appears | `upload` does not remove documents without a local file | Delete the document in Meko |
| Every file uploads again | Line endings changed | Force LF for `context/**` in `.gitattributes` |

## Benchmark on Windows

| Symptom | Cause | Fix |
|---|---|---|
| Empty patch from Claude Code | It refuses short 8.3 paths such as `USURIO~2` | Set `BENCH_TMP` to a plain path |
| Empty patch from Codex | Its sandbox was read-only | Use the runner, which sets `windows.sandbox="unelevated"` |
| `pnpm` fails when paths have accents | The `.cmd` shortcut breaks | Run pnpm's `bin/pnpm.mjs` with Node |
| `Isolated mode (--bare) needs ANTHROPIC_API_KEY` | Isolated runs do not use your subscription | Export an API key |
