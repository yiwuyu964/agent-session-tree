# 架构与数据流 · Architecture

## 数据如何进入会话树

1. 原生事件进入 [Antigravity 和通用桥接](../hooks/shared.mjs) 或 [Codex Hook](../hooks/codex.mjs)。只提取所需的宿主、目录、会话 ID 和短标题。Hook 标准输出是 `{}`。
2. [工作区解析](../server/lib/workspace.mjs) 处理固定路径、MCP roots、可信缓存和启动目录。[工作树解析](../server/lib/mode.mjs) 通过本地指针和反向记录确认关联，不创建检出目录。
3. [索引存储](../server/lib/store.mjs) 以宿主和会话 ID 去重，保留用户归类和手动名称，跳过 dismissed 记录。旧节点含多条会话时可拆成文件夹和子项。
4. [Markdown 生成器](../server/lib/markdown.mjs) 只重建自动区域。移动节点时同步移动物理说明目录；发生目标冲突则拒绝覆盖。
5. [工具注册](../server/lib/tools.mjs) 区分公共 MCP 工具和面板入口。[本地 Web](../server/web.mjs) 与 MCP App 共享 [panelAction](../server/lib/panel.mjs) 与 [UI](../ui/app.mjs)。

## 宿主差异

Antigravity 优先采用项目 workspacePaths。多 roots 时结合最近工作区选择。Codex 使用用户 Hooks、独立缓存和专用面板；迟到的 Stop 更新会话状态，不抢回活动目录。专用面板按当前目录和近期可信记录校验路径。普通本地面板只允许启动时的目录。

[Antigravity 历史读取](../server/lib/history.mjs) 使用本机 ListConversations。[Codex 历史读取](../server/lib/codex-history.mjs) 显式调用官方 app-server 的 thread/list。两者都只做元数据收录，不向会话发消息。

## 并发与安全

- 目录锁串行化索引写入。新内容先写临时文件，再原子替换。锁忙时等待或报错，不强行删除其他进程的锁。
- [提示词存储](../server/lib/prompts.mjs) 独立加锁，以修订号检测过期编辑，保存上一版备份。
- Web 服务限制回环地址，校验 Host、Origin 和访问令牌。跳转前检查宿主、ID 格式及当前索引中的实际关联。
- 可见面板定时读取本地树；版本检查丢弃过期响应。搜索和提示词属于面板操作。支持客户端的 app-only 声明不能替代路径和访问控制。
- [构建脚本](../server/build.mjs) 将模板、样式、字典与前端脚本打包成单文件。修改后执行 `node server/build.mjs`，再运行 `node server/test.mjs`。

## English summary

Each workspace has a separate store for each host. Antigravity keeps the original index, and the other hosts use independent subdirectories, locks and backups. MCP Apps and authenticated loopback HTTP share panel actions, but the server selects the host, not the form. See [storage paths](configuration.md). No write operations against host conversations or Git are part of the organizer.
