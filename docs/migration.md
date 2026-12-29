# v1 → v2

Close active sessions, inspect all worktrees, and back up the project data before upgrading. 首先关闭相关会话，检查工作树并备份项目数据。

```sh
node scripts/install.mjs --target antigravity --upgrade --verify
```

An existing installed runtime is moved to ~/.agent-session-tree/backups. On first access v2 copies the v1 index and existing README files to .agent-session/backups before writing. IDs and worktree locations are retained. Missing host fields default to Antigravity. Do not restore an old index over new work without reviewing changes.

升级会备份旧插件。首次读取 v1 时备份索引和已有说明，不移动代码与工作树。回退前请核对升级后新增节点，避免覆盖新数据。
