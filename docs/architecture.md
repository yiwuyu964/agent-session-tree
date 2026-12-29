# Architecture · 架构

MCP stdio and authenticated loopback HTTP share lib/tools.mjs and lib/core.mjs. Hooks normalize events through lib/adapters before calling the same store. store.mjs serializes operations by repository and delegates Git inspection and Markdown rendering. shared/i18n provides request-local dictionaries. The browser bundle uses ui/transport.mjs for both MCP Apps and loopback access.

会话由宿主和 ID 共同标识。不同平台共用项目索引和 Git 目录，不同步私有聊天历史。节点目录按短 ID 保存，工作树使用完整 ID。
