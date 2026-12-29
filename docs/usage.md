# User guide

[中文](使用说明.md) · [Installation](../README.md)

1. Choose an existing local Git repository with an initial commit. For Claude Code or Codex, install with the repository's absolute path as `--workspace`. Restart your client. Antigravity also provides sidebar and auxiliary pane entries. For a browser, use the loopback Web command in the README.
2. Call `session_tree_list` or open the tree. Select the workspace and create a folder named Account. Use its ID as the parent for a new branch, e.g. `feature/login` based on `main`. Worktrees start from committed files only. Selecting a node does not switch your editor or terminal.
3. Choose a target host. Antigravity can submit a real prompt and consume model quota. Other hosts default to a handoff. Open the shown path, verify it with `git branch --show-current`, and paste the handoff into the new session. Link the ID using **Link session**. Session histories stay in the original clients.
4. Use **中文 / EN** to change workspace language. The automatic sections are rewritten. Only edit text below the first standalone `<!-- session-tree:notes -->` marker. Refresh after editing or committing if your client has no Stop hook.
5. Archive finished tasks. Restore them when needed. Remove only unlinks a leaf node. It keeps files, worktrees and conversations. Never clean the hidden data directory.
6. If a session is pending, check the host before retrying. CLI session lists may differ from desktop lists. For an unavailable worktree, inspect `git worktree list`. If access is denied, check trusted roots, configured workspace, path and client permissions.

For a client without hooks, call `session_tree_refresh` after each turn. For a client without local MCP support, see [ChatGPT](../hosts/chatgpt/README.md). See [configuration](configuration.md) for CLI and event bridge options.
