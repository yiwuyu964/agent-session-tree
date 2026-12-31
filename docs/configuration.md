# 配置参考 · Configuration

[中文使用说明](使用说明.md) · [English](usage.md) · [Codex](../hosts/codex/README.md)

## 安装选项

从仓库根目录运行 `node scripts/install.mjs --help`。Windows 也可用 `.\install.ps1 -Target codex -Lang zh-CN -DryRun`，macOS 和 Linux 可用 `sh install.sh --target codex --lang en-US --dry-run`。

| 参数 | 作用 |
| --- | --- |
| `--target` | antigravity（默认）、codex、claude、deepseek-harness、generic、chatgpt、all |
| `--lang` | zh-CN 或 en-US，设置安装体验及生成配置的默认语言 |
| `--workspace` | 本地绝对路径。Claude 由此合并项目配置；Codex MCP 配置可由此固定或更新绑定目录 |
| `--clear-workspace` | 仅用于 Codex 重复安装时显式取消已固定的 `SESSION_TREE_WORKSPACE`，恢复自动跟随 |
| `--dry-run` | 仅预览，不写入 |
| `--upgrade` | 允许替换已有运行目录，升级时备份旧副本 |
| `--config-only` | 跳过运行副本安装。涉及模板和配置写入，须保留被引用的源码目录与依赖 |
| `--verify` | 在部署阶段运行临时工作区和模拟服务测试，需要回环访问权限 |

**注意**：`--target all` 使用通用运行目录和模板流程。Codex 专用运行目录、用户级 Hooks 和个人 Skill 要通过 `--target codex` 安装。单独升级 Codex 不会替换 Antigravity 或 DSH 的运行目录。

## 运行时配置

| 变量 | 用途 |
| --- | --- |
| `SESSION_TREE_HOST` | antigravity、claude、codex、deepseek-harness、generic。显式设置优先于自动识别 |
| `SESSION_TREE_CLIENT` | 进一步区分宿主，例如 chatgpt 不开放 Codex 本机历史同步工具 |
| `SESSION_TREE_WORKSPACE` | 将指定服务固定到可信本地目录。需要自动切换时通常留空 |
| `SESSION_TREE_LANG` | zh-CN / en-US。工作区显式偏好优先，浏览器可用时还会记住本地选择 |
| `SESSION_TREE_DATA` | 插件数据目录绝对路径。覆盖默认位置时，应让 MCP、Hook 与面板使用一致的目录 |
| `SESSION_TREE_WEB_PORT` | Web 服务端口。默认随机，仅监听 127.0.0.1 |
| `SESSION_TREE_CODEX_EXE` | 可选的 Codex 可执行文件路径，供只读历史接口使用 |

Antigravity MCP 通过 `${PLUGIN_DATA}` 指定持久数据目录。桌面与 CLI 可以有不同的数据目录。历史脚本从 Agent 终端读取 `ANTIGRAVITY_LS_ADDRESS`、`ANTIGRAVITY_CSRF_TOKEN`、`ANTIGRAVITY_PROJECT_ID`，不要把值写进仓库或对话。

## 数据落点

同一工作区按运行宿主分开存储。下表路径均相对于工作区根目录。已验证的 Git 工作树沿用主工作区根，再按宿主分开。

| 运行宿主 | 分类目录 |
| --- | --- |
| Antigravity | `.agent-session/`（保留原位置） |
| DeepSeek Harness | `.agent-session/hosts/deepseek-harness/` |
| Codex | `.agent-session/hosts/codex/` |
| Claude | `.agent-session/hosts/claude/` |
| Generic | `.agent-session/hosts/generic/` |

每个分类目录有自己的索引、配置、分级说明、临时锁 `.lock` 和按需创建的备份目录 `backups/`。顶层 `.agent-session/.gitignore` 使用 `*` 覆盖整个目录，包括 hosts 子树。忽略规则不会取消已跟踪文件的跟踪状态。

平台由服务配置或客户端识别决定。手动关联只需当前平台的会话 ID；旧客户端传入的其他平台名不会切换存储位置。相同 ID 可在不同平台独立归类、移除和恢复。

**升级提示**：不扫描、复制或搬迁旧共享树。未标明宿主的旧根目录记录按 Antigravity 处理。明确标为其他平台的旧会话仍保存在原索引和原目录中，Antigravity 列表和搜索会隐藏这些会话。其他平台首次打开可能是空树，可使用该平台的同步或手动关联。旧手工备注原地保留，不随历史同步复制。不要删除旧索引。

| 文件 | 保存什么 |
| --- | --- |
| `<分类目录>/tree.json` | 节点、父子关系、关联 ID、会话状态和 dismissed 忽略名单 |
| `<分类目录>/config.json` | 本平台在此工作区的语言与 refreshInterval |
| `<分类目录>/README.md` | 本平台的工作区概览及手工备注 |
| `<分类目录>/<短 ID>/README.md` | 各级节点说明。文件夹嵌套会形成多级路径 |
| `<插件数据目录>/workspace.json` | 活跃目录、更新时间、最多 12 个最近目录 |
| `<插件数据目录>/prompts.json` | 同一数据目录共享的自定义提示词 |
| `<插件数据目录>/prompts.json.bak` | 修改前的上一份提示词 |

Codex 默认数据目录为 `~/.agent-session-tree/codex-data`，DeepSeek Harness 默认数据目录为 `~/.agent-session-tree/dsh-data`，Antigravity App 常见目录为 `~/.gemini/antigravity/plugin_data/agent-session-tree`。分类数据可能包含本机路径、标题或用户输入的简短摘要，请勿将其提交到项目仓库。

## 其他宿主

- Claude Code 读取 [MCP 模板](../hosts/claude/.mcp.json) 和 [Hook 配置](../hosts/claude/.claude/settings.json)。Claude Desktop 使用[桌面配置](../hosts/claude/claude_desktop_config.json)。是否自动收录取决于实际转发的事件。
- DeepSeek Harness 提供原生右侧栏插件 [hosts/deepseek-harness/panel/](../hosts/deepseek-harness/panel/) 与 [MCP 模板](../hosts/deepseek-harness/mcp.json)，完整安装步骤见 [DSH 接入指南](../hosts/deepseek-harness/README.md)。也可参考[官方客户端配置](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/mcp/mcp-client/README.md)或转发事件到 `node hosts/deepseek-harness/hook.mjs`。
- [Cursor](../hosts/generic/cursor.json)、[Windsurf](../hosts/generic/windsurf.json) 和[通用 MCP](../hosts/generic/mcp.json) 使用生成目录 `~/.agent-session-tree/templates/generic` 中的对应配置。替换剩余占位符，保留原有服务器。
- 通用桥接入口为 `node hooks/bridge.mjs generic`。从标准输入读取事件 JSON，例如 `{"event":"SessionStart","cwd":"/work/demo","session_id":"example"}`。Hook 的标准输出仅为 `{}`。
- [ChatGPT](../hosts/chatgpt/README.md) 需要单独配置授权连接。不要将面板 URL、片段或访问端口发布到公网。

## English summary

Use a trusted absolute local path. Explicit workspace settings override automatic selection. Keep the same data directory for related processes. Configure Codex separately to install its user hooks. Generic clients consume generated templates under `~/.agent-session-tree/templates`. Protect the local index, prompts and loopback URL. The host and Git remain read-only.
