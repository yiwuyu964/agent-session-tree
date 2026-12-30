# 升级与恢复 · Migration

[使用说明](使用说明.md) · [配置路径](configuration.md)

## 从旧版迁移到 2.1

1. 关闭待升级的插件面板，退出相关客户端，防止 Windows 锁定运行目录。备份项目中的 `.agent-session` 和插件数据目录的 `prompts.json`。旧版目录可能包含有未提交代码的工作树，绝不要把它当缓存清空。
2. 在源码根目录预览安装。以下以 Codex 为例，升级 Antigravity 时将目标改成 `antigravity`。两者独立执行。
3. 确认预览路径与目标一致后执行升级。若出现配置冲突，核对候选文件后再手动合并。不要用空配置覆盖原文件。

```powershell
node scripts/install.mjs --target codex --lang zh-CN --upgrade --dry-run
if ($LASTEXITCODE -ne 0) { throw '预览失败' }
node scripts/install.mjs --target codex --lang zh-CN --upgrade --verify
if ($LASTEXITCODE -ne 0) { throw '升级失败' }
```

`--verify` 使用临时工作区和模拟服务，需本机回环访问。安装器会将旧运行目录移入 `~/.agent-session-tree/backups/`。配置文件的备份通常保存在原文件旁，后缀包含 `.bak-` 和时间戳。

## 升级后检查

- Codex：运行 `codex mcp get agent-session-tree`。检查路径，再用 `/hooks` 审核新定义。旧客户端可能仍缓存上一个进程的工具列表，请重启。
- Antigravity：运行 `& "$HOME\.gemini\bin\agy.exe" plugin validate "$HOME\.gemini\config\plugins\agent-session-tree" --strict`，重启后核对项目、标题和备注。
- 打开已有项目时，v1 索引及说明文件会在首次迁移时备份到 `.agent-session/backups/`。保留既有分支元数据。多会话节点可拆分成分类目录和独立会话。请核对一条已分类、一条已归档的会话及其备注。

## 恢复

恢复运行程序、配置和分类索引是三件不同的事。先停止写入，保存当前副本，再选择对应备份。恢复旧索引前，核对升级后新收录的会话和节点路径。若旧版移动留下两份备注，请人工比对后再合并。提示词恢复见[面板指南](分类树面板.md)。

## English summary

Close the target client, back up workspace metadata and prompts, then preview and upgrade each host separately. Review Codex hooks after an update. Preserve historical worktrees and compare newer metadata before restoring any old index. Never discard the entire data directory.
