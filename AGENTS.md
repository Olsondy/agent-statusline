# AGENTS.md

Instructions for a coding agent asked to install or update this status line on a machine.

## Install

1. Prerequisites: `node` (>= 18) and `git` on PATH. For the Codex part, `codex` CLI (>= 0.171, needs the experimental custom status line) on PATH.
2. From the repo root run:

   ```sh
   node install.js            # Claude Code + Codex
   node install.js --claude   # Claude Code only
   node install.js --codex    # Codex only
   ```

   Use `--claude` alone if `codex` is not installed. The script is idempotent and safe to re-run.
3. The script must end with `[install] done` and both self-test lines (`2 lines OK` / `2 rows OK`). Any `ERROR:` line means it stopped; report it, do not edit config by hand to work around it.
4. Tell the user the two manual steps that only they can do inside the apps:
   - Claude Code: nothing, the status line appears on the next message.
   - Codex: restart Codex, run `/statusline` → "Choose a status line provider" → "Two-line statusline".

## What the installer changes

| Target | Change |
| --- | --- |
| `~/.claude/statusline.js` | copied from `claude/statusline.js` |
| `~/.claude/settings.json` | `statusLine` set to run that script with the current `node`; other keys kept |
| `~/.codex/statusline.js` | copied from `codex/statusline.js` |
| `~/.codex/config.toml` | MCP server `two-line-statusline` (re)registered via `codex mcp add`; `[features] tui_extensions_statusline = true` |

Each config file is backed up as `<file>.bak-<timestamp>` before it is written. `~` is `%USERPROFILE%` on Windows.

The absolute path of the `node` that runs the installer is written into both configs, so run it with the node the user normally uses (on macOS with `n`/`nvm`, check `which node`).

## Rules

- Do not change the layout or fields while installing; the scripts in this repo are the source of truth. Layout changes go into `claude/statusline.js` / `codex/statusline.js` here first, then re-run the installer.
- Do not set `tui.status_line_provider` by hand; the user picks the provider in `/statusline`.
- Do not remove an existing `tui.status_line` (built-in items); it is the fallback when the provider is not selected.
- Windows: run from PowerShell or cmd with the Windows `node.exe`, not from WSL.

## Uninstall

- Claude Code: remove the `statusLine` key from `~/.claude/settings.json` (or restore a backup).
- Codex: `codex mcp remove two-line-statusline`, set `tui_extensions_statusline = false`, and choose a built-in status line in `/statusline`.

Background on the data shown and on design choices: [docs/notes.md](docs/notes.md).
