[English](README.md) · [使用说明](docs/使用说明.md) · [功能清单](功能.md) · [更新记录](CHANGELOG.md)

# 分支会话树 · Agent Session Tree 2.1

把同一工作区里分散的 AI 对话整理成多级文件夹。普通目录和 Git 项目都能用。按标题、ID、说明或手工备注搜索，拖动会话归类，下一次继续对话时保留原来的位置。

**只读范围**：插件不新建、改写或删除宿主对话，不向模型注入提示，不执行 Git 写操作。分类、归档和备注会写入本地 `.agent-session/`。选择提示词只复制文本，是否发送由你决定。

## 安装

需要 Node.js 18+ 和 npm。先拉取本仓库（包含所有宿主适配器及 DSH 原生右侧栏插件），再按所用客户端执行对应安装命令。已有运行目录时先看[升级指南](docs/migration.md)，用 `--dry-run` 可预览改动。

```powershell
git clone https://github.com/yiwuyu964/agent-session-tree.git
cd agent-session-tree
```

| 平台 | 安装命令 | 安装后 |
| --- | --- | --- |
| Codex 桌面端 / CLI | `node scripts/install.mjs --target codex --lang zh-CN --verify` | 在 Codex CLI 的 `/hooks` 审核四项定义，重启客户端 |
| Antigravity | `node scripts/install.mjs --target antigravity --lang zh-CN --verify` | 重启 App，打开左侧插件或对话右侧「＋」 |
| Claude Code / Desktop | `node scripts/install.mjs --target claude --workspace "D:/Projects/MyApp" --lang zh-CN` | 替换为可信项目路径，检查配置合并结果 |
| DeepSeek Harness | `node scripts/install.mjs --target deepseek-harness --lang zh-CN` | 见 [DSH 接入指南](hosts/deepseek-harness/README.md)（含原生右侧栏面板与 MCP 配置） |
| Cursor / Windsurf | `node scripts/install.mjs --target generic --lang zh-CN` | 按[配置说明](docs/configuration.md)合并客户端模板 |
| ChatGPT | `node scripts/install.mjs --target chatgpt --lang zh-CN` | 还需配置[安全连接](hosts/chatgpt/README.md) |

安装 Codex 原生 Hooks 请明确使用 `--target codex`。`--target all` 走通用配置流程，不会完成这一步。

## 第一次使用

1. 在目标项目对话中说「打开会话树」。首次使用可以再说「只读同步当前项目的历史会话，保留已有分类」。
2. 选中项目根节点，新建文件夹「需求」「开发」「排错」。把会话拖到对应文件夹，或用「移动到文件夹」。
3. 在 Codex 专用面板点击会话右侧的 ↗ 请求跳转。在 Antigravity 可复制标题后按 `Ctrl+K` 搜索。

**刷新只重新读取本地分类树。** 未收录的旧会话需要历史同步，具体条件见[各平台使用说明](docs/使用说明.md)。

## 从源码打开本地面板

在 Windows PowerShell 中运行以下命令。把最后一行的目录换成自己的项目。macOS 和 Linux 可将 `npm.cmd` 换成 `npm`。

```powershell
npm.cmd --prefix server ci --ignore-scripts
if ($LASTEXITCODE -ne 0) { throw 'Install failed' }
node server/build.mjs
if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
node server/web.mjs --workspace "D:/Projects/MyApp"
```

在本机打开终端显示的链接。链接含访问令牌，请勿分享。按 `Ctrl+C` 关闭服务。

## 资料

- [面板、搜索与提示词](docs/分类树面板.md) · [Codex 专用指南](hosts/codex/README.md)
- [配置与数据目录](docs/configuration.md) · [架构](docs/architecture.md) · [历史测试报告](docs/只读分类树测试报告.md)
- 开发检查：`node scripts/doctor.mjs`、`node server/build.mjs`、`node server/test.mjs`。测试使用临时目录和本机回环服务。
