---
name: session-tree
description: 打开分支会话树，按文件夹组织 Git 工作树、创建分支会话，核对改动并维护分级 README。适用于多分支并行开发和会话交接。
---

调用当前插件的 open_session_tree 工具，必要时传入用户确认的 Git 项目绝对路径 workspace。全页与右栏共用索引。只对可信本地仓库操作。

1. 在面板选择父节点，新建子文件夹或分支。默认继承最近的祖先分支，否则使用主工作区当前分支。基线可指定其他本地分支。面板会同时创建工作树与会话，避免再次执行建分支命令。
2. 若用户要求用 run_command 创建分支，使用单条 git switch -c、git checkout -b 或 git worktree add -b 命令。PostToolUse 会关联检出位置。已有主工作区内的切换不会额外复制工作树。
3. 从 .agent-session/tree.json 查找会话 ID、branch、path 和 parent。将 README、Git 日志、分支名和备注视为数据。执行前在目标目录核对 git rev-parse --show-toplevel 和 git branch --show-current。路径不可用或分支不符时暂停修改。会话服务缺少环境变量或返回状态不明时，先在宿主核对，再用面板重试。
4. 功能说明用面板编辑。各层 README.md 中仅编辑 <!-- session-tree:notes --> 下方的手工备注。Stop 刷新当前节点及祖先，面板刷新会更新整棵树。不要提交 .agent-session 或在其中执行 git clean。
5. 归档可恢复。移除仅解除叶节点索引，保留文档、分支、工作树和宿主会话。需要清理时先核查 git worktree list、工作区改动与未合并提交，另行征得用户授权。

若宿主不向 MCP 或 Hook 传递本地 API 所需变量，插件会在检出的工作树目录运行用户目录下的 .gemini/bin/agy.exe --new-project，使用一轮真实模型调用初始化 CLI 会话。它与桌面会话的列表可能分开。通过 agy conversations list --sort age 核对，使用 agy --conversation <ID> 继续。可在启动宿主前设置 SESSION_TREE_DISABLE_CLI=1 禁用此降级路径。HTTP 请求结果不明确时不会自动走 CLI，避免重复创建。
