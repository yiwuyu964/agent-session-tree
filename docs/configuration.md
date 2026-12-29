# Configuration · 配置

- SESSION_TREE_HOST: antigravity, claude, codex, deepseek-harness, generic. Explicit setting overrides detection. 用于指定当前宿主。
- SESSION_TREE_WORKSPACE: absolute local repository path. Binds MCP to a single repository. 未设置时优先使用客户端 roots 或启动目录。Antigravity 面板允许手动选择可信仓库。
- SESSION_TREE_LANG: zh-CN or en-US. Workspace preference precedes browser storage, environment and browser/system locale. 工作区配置保存在 .agent-session/config.json。
- SESSION_TREE_AUTO_START=1 opts into supported CLI launches. SESSION_TREE_DISABLE_CLI=1 blocks CLI fallback. Antigravity defaults to automatic creation. CLI may use account quota. 自动执行会实际使用模型额度。
- SESSION_TREE_CLI_CMD: DeepSeek executable path. SESSION_TREE_CLI_ARGS: JSON string array, e.g. `["--prompt"]`. The final argument is the handoff prompt. No shell interpolation. 请勿把凭证放进命令参数。
- SESSION_TREE_WEB_PORT: defaults to a random loopback port. POST /mcp accepts Bearer authentication using the ephemeral URL fragment. Keep it private. 仅在本机使用，切勿转发面板端口。
- Antigravity RPC uses ANTIGRAVITY_LS_ADDRESS, ANTIGRAVITY_PROJECT_ID and ANTIGRAVITY_CSRF_TOKEN. Hooks can use ANTIGRAVITY_CONVERSATION_ID. 不要将这些值写入仓库。
- Event bridge: `node hooks/bridge.mjs generic` reads JSON on stdin. Example: `{"event":"SessionStart","cwd":"/work/repo","session_id":"demo"}`. PostToolUse also reads tool_name, command, exit_code. Stop refreshes documents. Environment fallback uses SESSION_TREE_EVENT, SESSION_TREE_CWD, SESSION_TREE_SESSION_ID, SESSION_TREE_TOOL, SESSION_TREE_COMMAND and SESSION_TREE_EXIT_CODE. DeepSeek can invoke `node hosts/deepseek-harness/hook.mjs`. 事件需由宿主主动转发。
- Use `--config-only` to configure a permanent checkout with dependencies already installed. `--dry-run` previews changes. Generated templates live in ~/.agent-session-tree/templates. Replace {{WORKSPACE}} when no workspace was supplied. Conflict candidates use .session-tree-* suffixes. 先检查候选文件再手动合并。
- [DeepSeek MCP client](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/mcp/mcp-client/README.md) accepts plugin entries. Add the generated array items to the deployed profile. 按版本接入，安装器不会改写未知部署配置。
