# sequill-cli: changes for setting it up with any AI agent

The website will give users one prompt to paste into their AI agent (Claude Code, Codex, Cursor,
Gemini CLI, Windsurf and others). The agent installs sequill-cli, reads `sequill-cli guide`, and
uses it from then on. That already works with today's CLI. The changes below make it smoother
and are all in the [sequill-cli](https://github.com/adixoo/sequill-cli) repository.

## What the website's prompt relies on (already there, keep it stable)

- `scripts/install.ps1` and `scripts/install.sh` at
  `https://raw.githubusercontent.com/adixoo/sequill-cli/master/scripts/…`. The site links them
  by this path: renaming or moving them breaks the prompt and the install steps.
- `sequill-cli guide` prints the manual and exits 0, with no network and no server running.
- `sequill-cli install-skill` (Claude Code) and `install-skill --dir <skills folder>`.

## 1. `install-skill --agent <name>`

Today a user (or agent) must know each agent's skills folder to pass `--dir`. Add a named
target that picks the folder:

```sh
sequill-cli install-skill                    # unchanged: ~/.claude/skills
sequill-cli install-skill --agent codex
sequill-cli install-skill --agent all        # every known agent whose home folder exists
```

| `--agent` | Global skills folder                         | Notes                                                |
| --------- | -------------------------------------------- | ---------------------------------------------------- |
| `claude`  | `~/.claude/skills`                           | Today's default. Cursor also reads it.               |
| `codex`   | `$CODEX_HOME/skills`, else `~/.codex/skills` | Verify: some sources say `~/.agents/skills`.         |
| `gemini`  | `~/.gemini/skills`                           | Verify. Gemini CLI may also read `~/.agents/skills`. |
| `cursor`  | `~/.cursor/skills`                           | Verify. Cursor also loads `~/.claude/skills`.        |
| `agents`  | `~/.agents/skills`                           | The shared folder several agents read.               |

**Check every path against each agent's own docs before shipping.** Sources disagree, mainly
on Codex. Keep the table in one place in `main.rs` so a wrong path is a one-line fix.

Behaviour:

- `--agent` and `--dir` together is an error (exit 2).
- `--agent all` installs only where the agent's home folder (`~/.codex`, `~/.gemini`, …)
  already exists. It never creates a home folder for an agent the user doesn't have.
- Output stays one JSON value: `{"installed": [{"agent": "codex", "file": "…/SKILL.md"}],
"skipped": [{"agent": "gemini", "reason": "~/.gemini not found"}]}`.
- Re-running overwrites the `SKILL.md` it wrote, so it doubles as "update the skill".
- Add tests for the folder table (with a fake home folder), `all`, the skip rule, and the
  `--dir` conflict.

## 2. A next step after installing

At the end of `install.ps1` and `install.sh`, after the binary is on the PATH, print:

```
sequill-cli is installed. Next:
  sequill-cli ui                       open the web UI
  sequill-cli guide                    the manual for AI agents
  sequill-cli install-skill --agent all   teach your AI agents every command
```

An agent that runs the installer reads this and knows what to do next without the prompt
spelling it out.

## 3. `guide` says how to set itself up

Add a short "Set up" section near the top of `skills/sequill-cli/SKILL.md`:

- If your agent supports skills, run `sequill-cli install-skill --agent <you>`, so later
  sessions know sequill-cli without reading `guide` again.
- Otherwise, add one line to the project's `AGENTS.md` (or your agent's rules file):
  "Use `sequill-cli` for SQLite databases; run `sequill-cli guide` for its commands."

## 4. Optional: a Claude Code plugin

Publish the skill as a Claude Code plugin (a marketplace entry that installs `SKILL.md`), so
Claude Code users can add it from inside Claude Code. It still needs the binary installed by
the script. This one can wait.

## Not needed

- No MCP server in the CLI: the desktop app already has one, and agents use the CLI through
  their terminal.
- No changes to the JSON output or the commands themselves.

## Website follow-up once 1 and 2 ship

The prompt on the website can then end with `sequill-cli install-skill --agent all` instead of
asking the agent to pick its skills folder.
