[简体中文](README.zh-CN.md) · [User guide](docs/usage.md) · [Capabilities](功能.md) · [Changelog](CHANGELOG.md)

# Agent Session Tree 2.0

Organize AI sessions by task in any trusted local folder. Node.js 18+ and npm are required. New workspaces start in local mode, sharing the same files. Git is optional unless you use Git mode or run the full verification suite (`--verify`).

## Install

Run from the extracted project directory. Replace the path with your repository. Preview changes before running without `--dry-run`.

```sh
node scripts/install.mjs --target claude --lang en-US --workspace "/absolute/path/to/repo" --dry-run
node scripts/install.mjs --target claude --lang en-US --workspace "/absolute/path/to/repo" --verify
```

Use `antigravity`, `claude`, `codex`, `chatgpt`, `deepseek-harness`, `generic` or `all`. Without a workspace, non-Antigravity clients receive templates under `~/.agent-session-tree/templates`. Substitute remaining placeholders before use. A configured workspace pins the server to one repository. Use `--upgrade` to back up and replace an existing runtime. Review candidate files if a setting conflicts.

## Try it

Restart the client and call `session_tree_list`. Create a folder and link sessions. Enable Git explicitly before creating a worktree. In a client without MCP Apps, run the local panel from a checkout with dependencies installed.

```sh
npm --prefix server ci --ignore-scripts
npm run build
npm run web -- --workspace "/absolute/path/to/repo"
```

Keep the printed URL private. The server listens only on loopback. Never publish the token or the repository. Keep `.agent-session/` intact because it can contain uncommitted worktrees.

## Development

Run `npm test` for mock and local integration tests and `npm run doctor` to check prerequisites. See [configuration](docs/configuration.md), [architecture](docs/architecture.md) and [v1 migration](docs/migration.md). External clients, OS integrations and native account APIs require separate acceptance testing.
