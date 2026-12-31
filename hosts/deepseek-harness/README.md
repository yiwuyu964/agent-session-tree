# DeepSeek Harness (DSH) 接入指南

本仓库已内置 DeepSeek Harness 的完整支持：
1. **MCP 工具服务**：`server/index.mjs`（通过 `SESSION_TREE_HOST=deepseek-harness` 与其他宿主隔离）。
2. **DSH 原生右侧栏面板**：`hosts/deepseek-harness/panel/`（Cordis 插件 `@local/session-tree-panel`）。

## 数据隔离

- DSH 会话树独立保存在目标项目的 `.agent-session/hosts/deepseek-harness/tree.json`，不会与 Antigravity 或 Codex 互相覆盖。
- DSH 的工作区跟随缓存独立保存在 `~/.agent-session-tree/dsh-data/`。

## 安装步骤

### 1. 构建并安装运行目录

在仓库根目录执行：

```powershell
node scripts/install.mjs --target deepseek-harness --lang zh-CN
```

该命令会：
- 将完整运行目录（含 `hosts/deepseek-harness/panel/`）部署到 `~/.agent-session-tree/runtime`。
- 在 `~/.agent-session-tree/templates/deepseek-harness/mcp.json` 生成可直接粘贴的 MCP 配置。

### 2. 在 DSH 中启用原生右侧栏面板

在 DSH 桌面端的插件管理中安装本地插件目录：

- 推荐路径：`~/.agent-session-tree/runtime/hosts/deepseek-harness/panel`
- 或直接使用源码路径：`<仓库路径>/hosts/deepseek-harness/panel`

安装并启用后，重启 DSH 即可在右侧栏看到「分支会话树」标签页。

### 3. 配置 MCP 服务（供 Agent 调用）

将 `~/.agent-session-tree/templates/deepseek-harness/mcp.json` 中的条目合并到你的 DSH profile 配置（如 `~/.dsh/profiles/desktop/cordis.patch.yml`），重启 DSH 后即可同时在面板和对话中使用。

## 面板功能说明

- **一键切换会话**：点击会话行右侧 `↗` 或底部「打开会话」，通过 DSH 公开的 `uiWorkspace.openSession` 切换对话。
- **本地分类管理**：多级文件夹、拖拽归类、搜索、归档/恢复、提示词管理（仅复制不自动发送）、定时自动刷新。
- **重命名实际会话**（可选）：在 `•••` 菜单中提供独立入口，通过 DSH 公开的 `sessionController.rename` 修改实际会话标题，界面会明确提示该操作会改动宿主会话标题，且默认不修改树内自定义名称。
