# 更新记录 · Changelog

## 未发布 · 按 AI 平台隔离分类树

- Antigravity 保留 `.agent-session/`，其余平台使用 `.agent-session/hosts/<host>/`。各自维护索引、语言、刷新间隔、备注、锁、备份和忽略名单。共用顶层 Git 忽略规则。
- MCP、面板搜索、手动关联、历史同步和 Codex 跳转均使用当前运行宿主。旧共享树中的外平台会话原地保留并隐藏，不自动迁移。
- 新增五宿主隔离测试，覆盖同 ID、并发锁、跨宿主参数、跳转、备注和旧数据兼容。[存储目录说明](docs/configuration.md)

## 2.1.1 · BUG 修复与深度回归

- **修复后台 Stop / PreToolUse 抢占活跃工作区（P1）**：`rememberWorkspace` 新增 `ifEmpty` 选项，后台 `Stop` 与 Antigravity `PreToolUse` 在已有其他活跃工作区时不再覆盖 `workspace.json` 顶部 `root`，同时继续更新所属项目的 `tree.json` 与 `README.md`。
- **修复手动关联会话导致原会话意外变为文件夹（P1）**：严格区分 `folder`（分类容器）与 `session`（单条会话），选中已有 `session` 节点执行 `attach` 时在其所属父文件夹下新建同级 `session` 节点，绝不向普通 `session` 追加第二条会话，同时保留旧版多会话节点自动拆分兼容。
- **修复会话 ID 首尾空格导致重复收录及防复活失效（P1）**：新增统一 `normalizeSessionId()`（裁剪首尾空白、拒绝空值与控制字符、保留大小写与非 UUID 宿主格式），贯穿 `store.mjs`、Hooks 与历史同步全链路。
- **修复 Codex Worktree 历史会话同步遗漏（P2）**：在 `mode.mjs` 新增纯只读 `worktreePaths()`，分离原始目录、主工作区根与查询目录集合，从主仓库或任意 Worktree 发起同步均可分页拉全并按 `cwd` 归属严格过滤去重。
- **修复 Codex 重复安装时 `--lang` / `--workspace` 不生效（P2）**：升级 `scripts/install.mjs` 的 TOML 合并逻辑，兼容独立 `[mcp_servers.agent-session-tree.env]` 子表与内联 `env = { ... }`，新增 `--clear-workspace` 取消固定工作区，保留用户注释与其他 MCP Server，不可安全合并时输出候选文件。

## 2.1.0 · 本地开发中的 Codex 适配

- Codex 专用安装路径为 `~/.agent-session-tree/codex-runtime`。单独部署 MCP、四类原生 Hook 和个人 Skill。
- 新增按需同步工具 `session_tree_sync_codex` 和 `scripts/sync-codex.mjs`，使用本地 `thread/list` 按工作目录分页收录。
- 专用面板提供「同步历史」、工作区跟随与固定、已关联会话的 ↗ 跳转请求。
- 新增 Codex 事件、历史过滤、迟到的 Stop 和跳转授权测试。安装与真实目录历史查询已验证。原生事件须由用户审核，桌面面板与系统跳转的端到端验证仍待完成。

## 2.1.0 · 只读分类与面板

- 转为工作区会话分类器。移除自动创建 AI 对话、Hook 上下文注入、Git 写入及远端操作。
- 支持普通目录、已有工作树归并、多级文件夹、拖拽分类、归档、忽略后重新关联。
- 修复目录移动未迁移手工备注、旧分支路径被覆盖、多工作区选错、历史分页截断及静默刷新竞态。
- 增加中英文搜索、最近工作区、面板固定、剪贴板回退和可配置刷新间隔。
- 内置六条提示词。自定义项支持分类、收藏、编辑、排序、变量、JSON 导入导出和恢复。增加容量校验、目录锁、修订冲突检测。

## 2.0.0 · 历史版本

引入多宿主适配、MCP、Web 面板、中英文词典和跨平台安装器。旧版的分支创建及会话启动流程已经停用。

## 1.0.0 · 历史版本

初版提供 Antigravity 面板、Git 工作树和分级说明。旧工作区数据请按[迁移指南](docs/migration.md)核对，勿直接清理。
