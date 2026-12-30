# Antigravity 接入

[使用说明](../../docs/使用说明.md) · [面板指南](../../docs/分类树面板.md)

从源码根目录执行 `node scripts/install.mjs --target antigravity --lang zh-CN --verify`，升级时加 `--upgrade`。重启 App，在左侧插件列表或对话右侧「＋」中选择分支会话树。

- `SessionStart`、`PreInvocation`、`PreToolUse`、`Stop` 只记录工作区与会话状态，标准输出均为 `{}`。优先使用宿主的 `workspacePaths`。
- 顶部提示词只复制文本。历史同步需要对应项目的 Agent 终端提供环境变量。插件只调用本机 `ListConversations`。
- 复制标题后按 `Ctrl+K` 搜索，或要求在聊天中输出 `conversation://` 链接。面板不能保证直接切换主窗口。只查看旧对话且宿主未产生事件时，面板可能需要等下一条消息。
- 官方 Remote Control 需要已授权实例。插件不会自动启用它。

Install the Antigravity target and restart the App. Hooks record metadata without injecting content. Request a history sync from the agent terminal for the same project. Use title search or supported chat links for navigation.

[Hooks](https://antigravity.google/docs/hooks/) · [MCP Apps](https://antigravity.google/docs/mcp-apps/)
