# CLI reference

The CLI lives in `packages/cli`. It has no dependencies and two commands.

```bash
npx rulerecall <command>
```

The package is [`rulerecall` on npm](https://www.npmjs.com/package/rulerecall). To run the code on `main` before a release, use
`npx --allow-git=all github:D0ingC0des/rulerecall <command>`; npm 12 refuses git packages without the flag.

## `init`

```
init [--datapack <id>] [--name <project>] [--dry-run]
```

| Option | Effect |
|---|---|
| `--datapack <id>` | Uses an existing datapack instead of creating one |
| `--name <project>` | Project name, used in the agent ids. Default: the folder name. Either way it becomes a lowercase slug |
| `--dry-run` | Prints the plan. Creates and writes nothing |

### Which datapack it uses

The first one found wins:

1. `--datapack`
2. the id already written in `CLAUDE.md` or `AGENTS.md` by an earlier run
3. the `MEKO_DATAPACK_ID` variable
4. a new datapack named `rulerecall-<project>-<6 random characters>`, which needs `MEKO_API_KEY`

The suffix is there because datapack names are unique across all of Meko. Creation is never retried: if an answer gets lost,
a second attempt could leave an extra datapack behind. If creation fails, no file is written.

### What it writes

| File | Content | If it already exists |
|---|---|---|
| `CLAUDE.md` | Protocol for Claude Code, agent id `claude_code:<project>` | The Meko section is appended, or skipped if present |
| `AGENTS.md` | Same protocol for Codex and others, agent id `codex:<project>` | Same |
| `context/STYLE_GUIDE.md` | Rules table with an example row | Kept, and nothing is added to `context/` |
| `context/adr/ADR-001-template.md` | Template for a decision | Written only together with a new style guide |
| `.mcp.json` | Meko server for Claude Code | The server is merged in, or skipped if present. Invalid JSON is skipped with a notice |
| `.codex/config.toml` | Meko server for Codex | The server is appended, or skipped if present |

The config files only name `MEKO_API_KEY`. The key itself is never written.

### The protocol

The section added to the agent files tells the agent to:

1. open a conversation, with a title;
2. search the team's context before reading or editing files, with one short question per topic in both Meko searches, and follow what comes back;
3. save architecture decisions with `memory_add` and add the ADR file;
4. save human corrections with `memory_add`;
5. run lint and tests, then record token usage.

## `upload`

Sends every `.md` file under `context/` to the datapack's knowledge base. Needs `MEKO_API_KEY`. The datapack id comes from
`MEKO_DATAPACK_ID` if set, otherwise from the agent files.

1. Rebuilds `context/FAQ.md` from the "Question" column of the style guide. **Do not edit that file by hand**: it is overwritten.
   Without that column, the file is left alone.
2. Uploads each file by SHA-256. Unchanged files are skipped.
3. Deletes older versions of the same file from the datapack, only after the new one is listed. Meko stores a changed file as
   a new document, so old rules would otherwise keep appearing in searches.

Good to know:

- Files are matched by name, not by folder. Give every file under `context/` a different name.
- Deleting a local file does not remove it from the datapack.

## Tests

`npm test` inside `packages/cli` covers planning, file merging, Meko's answer format, the FAQ generator and the rule that published
files import nothing outside the package.
