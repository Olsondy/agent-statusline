# 说明与设计取舍

## 各项数字的含义

| 显示 | 含义 | 来源字段 |
| --- | --- | --- |
| `12% 47.4k` | 当前上下文窗口占用：最近一次请求发给模型的全部内容（含缓存），占窗口上限的比例。会话越长越大，compact 后回落 | Claude: `context_window.used_percentage` / `current_usage`；Codex: `usage.context` |
| `↑47.4k ↓779` | 本次会话累计输入 / 输出 token，只增不减 | Claude: `context_window.total_input_tokens` / `total_output_tokens`；Codex: `usage.total` |
| `$1.23` | 本次会话费用 | Claude: `cost.total_cost_usd`；Codex: `usage.cost.total_cost_usd` |
| `5h 23% ↻3h2m` / `7d 45% ↻3d14h` | 订阅套餐的 5 小时 / 每周配额用量和重置倒计时 | Claude: `rate_limits`；Codex: `account.rate_limits[].primary_limit` / `secondary_limit` |

上下文是现在桌上摊着多少资料，`↑↓` 是这次会话的累计流水。

对应的内置命令：

- `/cost`：本次会话的累计用量，按模型分 input / output / cache read / cache write。里面出现的 Haiku 用量来自 Claude Code 的后台小任务（生成会话标题、命令安全判断、WebFetch 摘要、`Explore` 子 agent 等），不是对话被路由给了 Haiku。
- `/context`：上下文由哪些部分组成，对应 `12% 47.4k`。
- `/usage`：订阅配额，对应 5h / 7d。

## 配额只在订阅账号下出现

5h / 7d 是 Claude 订阅、ChatGPT 订阅登录时才有的套餐配额。用 API key 是按 token 计费，没有这类数据；经第三方网关转发时，也要看网关会不会把配额数据传过来。没有数据时这一项自动隐藏。费用则相反：订阅账号下通常没有。

## 为什么是两行

单行状态栏在 1440 宽的屏幕上会超过 100 个字符，加上分屏，行尾的项目名会被截掉。拆成两行以后，每行大约 60 个字符：第一行放"账"（模型、费用、配额），第二行放"活"（项目、分支、上下文、token）。

## 两边的实现方式不同

- **Claude Code**：在 `settings.json` 的 `statusLine` 里配一个命令。Claude Code 每次刷新时把会话 JSON 传到 stdin，命令输出的文本就是状态栏，`\n` 直接换行。
- **Codex**：内置的 `tui.status_line` 只能从固定字段里挑，排成一行。要自定义布局，得用实验功能 Custom status line（`[features] tui_extensions_statusline`）：状态栏由一个 MCP 服务提供，Codex 通过 `resources/read` 把会话快照传给它，它返回一棵 UI 树，用 `col` 叠出两行。git 分支不在快照里，由脚本自己调用 `git` 查。这是 Codex 自带的 `create-statusline` skill 里写的官方做法。

## 现成的开源替代

- Claude Code 生态比较成熟：[ccstatusline](https://github.com/sirmalloc/ccstatusline)、[claude-powerline](https://www.npmjs.com/package/@owloops/claude-powerline) 等，支持主题、Powerline 样式和交互式配置。
- Codex 的 MCP provider 生态还很早期，没有找到成型的开源 provider。

本仓库选择自己维护：没有依赖，两边布局一致，想改什么直接改脚本。
