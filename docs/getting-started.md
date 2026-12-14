# Getting started

Connect a repository to one shared memory. You need:

- Node 20.18.1 or later;
- a free [Meko Cloud](https://mekodata.ai) account and an API key;
- Claude Code, Codex or both.

## 1. Export your key

```bash
export MEKO_API_KEY=mko_tkn_...          # macOS, Linux, Git Bash
```

```powershell
$env:MEKO_API_KEY = "mko_tkn_..."        # PowerShell, this window only
```

Both agents read the key from the environment each time they start, so set it permanently in your shell profile or user variables.

## 2. Run `init` in your repository

```bash
npx rulerecall init
```

It creates a datapack and writes the files that connect your agents. Run it with `--dry-run` first to see the plan.

## 3. Write your standards

Edit `context/STYLE_GUIDE.md`: one rule per row, with the question an agent would ask. Delete the example row, and replace
`context/adr/ADR-001-template.md` with your first real decision. See [Writing standards](writing-standards.md).

## 4. Upload them

```bash
npx rulerecall upload
```

Run it again whenever `context/` changes. Meko takes a short while to process new documents.

## 5. Open your agent

- **Claude Code** asks once to approve the `meko` server from `.mcp.json`.
- **Codex** asks once to trust the folder. Until then it ignores `.codex/config.toml`.

Ask for a change that touches one of your rules. The agent should search the datapack before editing and name the rule it applied.

## 6. Commit

Commit `CLAUDE.md`, `AGENTS.md`, `.mcp.json`, `.codex/config.toml` and `context/`. None of them contains your key. Teammates
need their own Meko key with access to the datapack, which you share from Meko.

Something off? See [Troubleshooting](troubleshooting.md).
