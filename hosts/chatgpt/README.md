# ChatGPT MCP 接入 · Connection guide

本地 Codex 安装和 ChatGPT 云端连接各自配置。仅连接需要共享的可信工作区。

1. 在源码根目录执行 `node scripts/install.mjs --target chatgpt --lang zh-CN`。
2. 查看生成的 `~/.agent-session-tree/templates/generic/mcp.json`，设置 `SESSION_TREE_HOST=codex`、`SESSION_TREE_CLIENT=chatgpt`，将 `SESSION_TREE_WORKSPACE` 替换为一个可信目录的绝对路径。
3. 按[官方安全连接指南](https://developers.openai.com/plugins/deploy/connect-chatgpt)配置授权的 MCP 连接，再调用 `session_tree_list` 核对路径。

请勿公开本机 Web 面板、转发其访问令牌或把账户密钥放入提示词。ChatGPT 连接不提供专用的本机 Codex 历史同步接口。发给云端的工具结果可能包含文件夹名、会话标题、ID 和备注，请先检查共享范围。

Use the generated [stdio template](../generic/mcp.json) with a secure MCP connection and one pinned directory. Never publish the local panel. The ChatGPT client does not gain local Codex history access.
