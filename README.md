# agent-statusline

English | [简体中文](README.zh-CN.md)

A two-line status line for [Claude Code](https://docs.claude.com/en/docs/claude-code) and [Codex CLI](https://github.com/openai/codex), with the same layout in both. It fits narrow terminals, so the project name is never cut off.

```
my-project │ ⎇ main* │ Opus 5.5 (1M) · high
█░░░░░░░░░ 12% 47.4k │ ↑47.4k ↓779 │ $1.23 │ 5h 23% ↻3h2m  7d 45% ↻3d14h
```

- **Line 1**: project, git branch (`*` = uncommitted changes), model and reasoning effort
- **Line 2**: context window usage, session input / output tokens, session cost, 5-hour / weekly quota with reset countdown

Fields with no data (for example quota when using an API key) are hidden.

## Layout

```
claude/statusline.js   Claude Code statusLine command (reads JSON on stdin)
codex/statusline.js    Codex status line provider (MCP server over stdio)
install.js             Cross-platform installer for macOS / Linux / Windows
AGENTS.md              Install instructions for coding agents
docs/notes.md          What each number means and why it is built this way
```

## Install

Requires Node.js 18+ and git; Codex CLI 0.171+ for the Codex part.

```sh
git clone https://github.com/Olsondy/agent-statusline.git
cd agent-statusline
node install.js            # or --claude / --codex
```

Then in Codex: restart, run `/statusline` → **Choose a status line provider** → **Two-line statusline**. Claude Code picks it up on the next message.

Or hand the repo to a coding agent: it follows [AGENTS.md](AGENTS.md).
