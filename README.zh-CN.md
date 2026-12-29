[English](README.md) · [使用说明](docs/使用说明.md) · [功能清单](功能.md) · [更新记录](CHANGELOG.md)

# 分支会话树 2.0

按任务组织多个 AI 平台的会话。每条新建分支拥有独立 Git 工作树，分级 README 汇总分支关系、提交、改动和交接备注。需要 Node.js 18+、npm、Git 和至少有一次提交的可信本地仓库。

## 安装

解压后进入包含 plugin.json 的目录。以下示例先预览 Antigravity 配置，再执行安装和隔离验证。已有 v1 时请先阅读[升级指南](docs/migration.md)。

```powershell
node scripts/install.mjs --target antigravity --lang zh-CN --dry-run
node scripts/install.mjs --target antigravity --lang zh-CN --verify
```

可选目标为 antigravity、claude、codex、chatgpt、deepseek-harness、generic 或 all。Claude 和 Codex 指定 `--workspace "D:/Projects/MyApp"` 才会合并宿主配置。未指定时，其他客户端的模板放在 `~/.agent-session-tree/templates`，需替换占位符。已有运行目录时须显式添加 `--upgrade`。配置冲突时检查候选文件。

## 快速上手

重启宿主，打开分支会话树或调用 `session_tree_list`。无面板的客户端可以从源码目录启动本地 Web 界面。

```powershell
npm.cmd --prefix server ci --ignore-scripts
npm.cmd run build
npm.cmd run web -- --workspace "D:/Projects/MyApp"
```

访问终端打印的本机链接，切勿分享其中的访问令牌。不要清空 `.agent-session/`，其中可能有未提交的代码。

开发验证可运行 `npm run doctor` 和 `npm test`。详见[配置](docs/configuration.md)和[架构](docs/architecture.md)。
