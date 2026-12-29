---
name: session-tree
description: Purely read-only workspace session organizer with hierarchical folders and quick conversation switching. 纯只读的工作区会话分类树，支持多级文件夹整理与快速调出对应会话。
---
# Agent Session Tree · 分支会话树

本插件为**纯只读会话分类器**，不改动任何 AI 对话内容、不代建分支、不修改 Git 状态：

1. **只做分类与跳转**：使用 `open_session_tree` 打开面板。插件自动跟随当前工作区，自动收录工作区内的会话。
2. **批量同步工作区历史会话（纯只读）**：当用户要求“同步当前工作区的所有历史会话”时，在当前 Agent 终端运行已安装插件下的 `node "%USERPROFILE%\.gemini\config\plugins\agent-session-tree\scripts\sync-sessions.mjs" --workspace "<当前工作区绝对路径>"`。脚本通过本机只读 `ListConversations` 接口将同项目全部历史会话收进树里（不改动任何 AI 对话，不挪动已归类到文件夹的会话）。
3. **多级文件夹整理**：使用 `session_tree_create_folder` 创建分类文件夹（支持多层嵌套），使用 `session_tree_move` 将会话或子文件夹归类到目标文件夹下。
4. **在聊天中输出可点击的分支树链接**：当用户要求“列出分支树链接”或“在聊天里列出本工作区会话”时，调用 `session_tree_list` 读取树结构，并在回复中按文件夹缩进输出可点击的 `[会话标题](conversation://<id>)` 链接，方便用户一键切换。
5. **不代建分支与会话**：如需新建对话或 Git 分支，由用户在工作区 / 宿主中自行创建，插件仅被动收录与分类。
5. **维护说明与备注**：使用 `session_tree_update` 编辑名称和说明；各层 `README.md` 仅手写编辑 `<!-- session-tree:notes -->` 下方备注，禁止提交或清理 `.agent-session/`。

This plugin is a **purely read-only session organizer**. It never injects prompts into AI conversations, never creates Git branches or worktrees, and never spawns sessions automatically:

1. Use `open_session_tree` to open the panel. The tree follows the active workspace and automatically collects conversations belonging to it.
2. Organize conversations with nested folders using `session_tree_create_folder` and `session_tree_move`.
3. Select a session in the tree to jump to it in the host (or copy its link/ID if direct opening is unavailable).
4. Keep manual notes below `<!-- session-tree:notes -->` in `.agent-session/` and never commit or `git clean` `.agent-session/`.
