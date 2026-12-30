# Codex 使用指南 · Codex integration

[中文使用说明](../../docs/使用说明.md) · [English guide](../../docs/usage.md) · [Hook 模板](hooks.json) · [Skill](SKILL.md)

## 已安装的用户从这里开始

1. 在 PowerShell 执行 `codex mcp get agent-session-tree`。检查 `enabled: true`，以及入口是否指向 `codex-runtime/server/index.mjs`。如果仍指向旧的 `runtime/server/index.mjs`，先按下文升级。
2. 在 Codex CLI 的交互界面输入 `/hooks`。按[官方 Hook 说明](https://developers.openai.com/codex/hooks/)，逐项审阅再决定是否信任。只审核确认来自本插件的命令，四条命令应指向同一个 `codex-runtime/hooks/codex.mjs`。更改定义后可能需要重新审核。
3. 重启 Codex。进入目标项目，发一条正常消息，再说「在右侧打开当前工作区的会话树」。如果只有旧会话，明确要求「同步当前工作区的 Codex 历史会话」。
4. 核对树中的项目和会话标题。选中节点看详情，点击 ↗ 或「打开会话」请求跳转。第一次打开自定义协议时，系统可能需要用户确认。

**MCP 已启用和 Hook 已获信任是两个独立状态。** 即使 Hook 尚未获信任，也可以单独使用历史同步和分类工具。

## 首次安装或升级

从源码根目录执行。已有独立运行目录时，在命令末尾加 `--upgrade`。安装其他平台不能替代 Codex 专用安装。

```powershell
node scripts/install.mjs --target codex --lang zh-CN --dry-run
if ($LASTEXITCODE -ne 0) { throw '预览失败' }
node scripts/install.mjs --target codex --lang zh-CN --verify
if ($LASTEXITCODE -ne 0) { throw '安装失败' }
codex mcp get agent-session-tree
```

| 默认位置 | 用途 |
| --- | --- |
| `~/.agent-session-tree/codex-runtime/` | 独立运行副本，与 Antigravity 插件目录和其他宿主的通用运行目录分离 |
| `~/.agent-session-tree/codex-data/` | Codex 工作区缓存与自定义提示词 |
| `~/.codex/config.toml` | MCP 程序路径和默认语言 |
| `~/.codex/hooks.json` | 用户级原生 Hook 定义 |
| `~/.agents/skills/session-tree/SKILL.md` | 让 Agent 了解面板、历史同步和链接的使用方法 |

若设置了 `CODEX_HOME`，配置文件和 Hooks 使用该目录。不要用另一个项目的绝对路径替代当前工作区。要在项目间切换，通常无需设置 `SESSION_TREE_WORKSPACE`。

## 四个事件分别做什么

| 事件 | 插件行为 |
| --- | --- |
| SessionStart | 记录工作区和真实会话 ID，暂时没有标题时使用占位名 |
| UserPromptSubmit | 更新工作区，首条用户输入可补充默认标题，保留手动名称 |
| PreToolUse | 只更新工作区缓存，不采用工具参数中的临时目录 |
| Stop | 标记本轮结束。较晚到达的旧项目 Stop 不会抢回活动工作区 |

Hook 只向标准输出写入 `{}`。不向模型添加系统提示，不启动新的 AI 对话。单纯浏览老对话可能不产生任何事件。

## 同步与面板命令

下面两条命令用途不同，按需分别执行。将示例路径替换成当前对话实际使用的项目目录。

```powershell
$runtime = Join-Path $HOME '.agent-session-tree\codex-runtime'
$project = 'D:\Projects\MyApp'
node "$runtime\scripts\sync-codex.mjs" --workspace $project
if ($LASTEXITCODE -ne 0) { throw '历史同步失败' }
```

脚本按需启动 Codex 官方本地接口进程，分页调用 `thread/list`。`count` 是匹配到的会话数，`nodes` 是树中总节点数，包含文件夹和其他宿主记录。它不创建线程，不读取私有数据库，不发起模型轮次。

```powershell
$runtime = Join-Path $HOME '.agent-session-tree\codex-runtime'
$project = 'D:\Projects\MyApp'
node "$runtime\server\web.mjs" --workspace $project --codex-panel
```

命令会打印临时本地链接。可在支持的 Codex 内置浏览器里打开，或在本机浏览器打开。该命令本身不会自动创建右侧标签页。不要将链接粘贴到聊天、截图或日志中。按 `Ctrl+C` 停止服务。

## 常见问题

- **同步按钮不见了**：普通 Web 面板没有专用按钮。检查是否用 `--codex-panel` 启动，或直接调用专用同步工具。
- **找不到 Codex 程序**：执行 `Get-Command codex.exe`。必要时在启动服务前设置 `SESSION_TREE_CODEX_EXE` 为可信的本机可执行文件绝对路径。
- **会话没有自动出现**：检查 `/hooks`。即使事件已启用，未信任的定义仍会被跳过。只浏览历史对话时可主动同步。
- **点击后没有切换**：确认此节点关联了有效的 Codex 本地 UUID。插件通过 `codex://threads/<id>` 请求系统打开，最终显示由客户端决定。可改用复制 ID 或让 Agent 打开已知会话。
- **切错目录**：检查是否固定面板、MCP 是否固定了工作区，以及当前宿主是否提供 roots。专用面板和 MCP 只使用获准的本地路径。

## English quick reference

Install with `node scripts/install.mjs --target codex --lang en-US --verify`. Review the four definitions under `/hooks` before relying on automatic collection. Use `codex mcp get agent-session-tree` to verify the isolated runtime. Ask for the right panel or start `server/web.mjs` with `--codex-panel --workspace <absolute-directory>`. Sync only on request using `session_tree_sync_codex`. The history reader uses [Codex app-server](https://developers.openai.com/codex/app-server/) metadata for the selected directory. Keep local panel URLs private.
