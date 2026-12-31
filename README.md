[简体中文](README.zh-CN.md) · [User guide](docs/usage.md) · [Configuration](docs/configuration.md) · [Changelog](CHANGELOG.md)

# Agent Session Tree 2.1

Organize existing AI conversations in nested folders per workspace. Search indexed titles, IDs, descriptions and notes. Drag a chat into a folder and keep that placement when the chat resumes. Git is optional.

**Read-only toward the host and Git.** The organizer writes its own local index, notes and preferences. It never creates a conversation, injects a message or changes Git state. Choosing a prompt copies text without sending it.

## Install

Requires Node.js 18+ and npm. Clone this single repository (which includes all host adapters and the DSH native sidebar panel), then run the command for your client. Preview with `--dry-run`. For an existing installation, see [upgrading](docs/migration.md).

```sh
git clone https://github.com/yiwuyu964/agent-session-tree.git
cd agent-session-tree
```

| Client | Command | Next step |
| --- | --- | --- |
| Codex desktop / CLI | `node scripts/install.mjs --target codex --lang en-US --verify` | Review the four definitions in `/hooks`, then restart the client |
| Antigravity | `node scripts/install.mjs --target antigravity --lang en-US --verify` | Restart the App and open Plugins or the side pane |
| Claude Code / Desktop | `node scripts/install.mjs --target claude --workspace "/absolute/project" --lang en-US` | Check merged project and desktop settings |
| DeepSeek Harness | `node scripts/install.mjs --target deepseek-harness --lang en-US` | See the [DSH guide](hosts/deepseek-harness/README.md) for the native sidebar panel & MCP setup |
| Cursor / Windsurf | `node scripts/install.mjs --target generic --lang en-US` | Merge the matching MCP template |
| ChatGPT | `node scripts/install.mjs --target chatgpt --lang en-US` | Configure a [secure connection](hosts/chatgpt/README.md) separately |

Use the dedicated `codex` target for native Codex hooks. The `all` target uses the shared template workflow.

## First session

1. Ask the agent to open the session tree. Request a history sync for the current workspace if needed. Refresh only rereads the local index.
2. Create a folder and drag an existing conversation into it. Use **Move to folder** for keyboard navigation.
3. In the Codex panel, use ↗ to request a local chat. In Antigravity, copy a title and search for it with Ctrl+K.

## Local panel from source

```sh
npm --prefix server ci --ignore-scripts
node server/build.mjs
node server/web.mjs --workspace "/absolute/project"
```

Open the private loopback URL locally. Never share the URL or forward its port. Stop the server with Ctrl+C.

See the [Codex guide](hosts/codex/README.md), [architecture](docs/architecture.md) and [user guide](docs/usage.md). Run `node scripts/doctor.mjs` and `node server/test.mjs` to check a development checkout. Tests use temporary workspaces and loopback servers.
