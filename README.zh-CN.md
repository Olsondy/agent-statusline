# agent-statusline

[English](README.md) | 简体中文

给 [Claude Code](https://docs.claude.com/en/docs/claude-code) 和 [Codex CLI](https://github.com/openai/codex) 用的两行状态栏，两边布局一致。窄终端也放得下，项目名不会被截掉。

```
my-project │ ⎇ main* │ Opus 5.5 (1M) · high
█░░░░░░░░░ 12% 47.4k │ ↑47.4k ↓779 │ $1.23 │ 5h 23% ↻3h2m  7d 45% ↻3d14h
```

- **第一行**：项目名、git 分支（`*` 表示有未提交改动）、模型与推理强度（effort）
- **第二行**：上下文占用、本次会话累计输入 / 输出 token、本次会话费用、5 小时 / 每周配额及重置倒计时

没有数据的项会自动隐藏，比如用 API key 时的配额。

## 目录

```
claude/statusline.js   Claude Code 的 statusLine 命令（从 stdin 读 JSON）
codex/statusline.js    Codex 状态栏 provider（stdio 上的 MCP 服务）
install.js             跨平台安装脚本，支持 macOS / Linux / Windows
AGENTS.md              给编程 agent 看的安装说明
docs/notes.md          各项数字的含义和设计取舍
```

## 安装

需要 Node.js 18+ 和 git；Codex 部分需要 Codex CLI 0.171+。

```sh
git clone https://github.com/Olsondy/agent-statusline.git
cd agent-statusline
node install.js            # 或 --claude / --codex
```

Codex 装完后需要重启，再执行 `/statusline` → **Choose a status line provider** → **Two-line statusline**。Claude Code 在下一条消息时自动生效。

也可以把仓库交给编程 agent，它会按 [AGENTS.md](AGENTS.md) 安装。
