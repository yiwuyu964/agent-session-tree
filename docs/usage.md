# Using Agent Session Tree 2.1

[简体中文](使用说明.md) · [Installation](../README.md) · [Configuration](configuration.md)

## Open and populate a workspace

Open a trusted local directory. Each host has an independent tree. Antigravity keeps the original `.agent-session/` location. Other clients use `.agent-session/hosts/<host>/`. Existing records are not migrated. Sync or link existing chats in the relevant client to populate a new tree. Classifying or unlinking a node does not move, rename or delete a host conversation.

- **Codex**: Review the four command hooks in the CLI with `/hooks`. Restart, ask for the right panel, then select **Sync history** or request `session_tree_sync_codex`. It lists non-archived local chats with the matching working directory. A separate checkout or nested directory may need a separate sync. See the [Codex guide](../hosts/codex/README.md).
- **Antigravity**: Open Plugins or the side pane. Ask the agent to run `scripts/sync-sessions.mjs --workspace <absolute-path>` with Node in the terminal for that same project. Do not share the credentials from the environment.
- **DeepSeek Harness (DSH)**: Install the native right-sidebar plugin at `hosts/deepseek-harness/panel/` and merge the generated MCP template into your DSH profile. DSH stores its own tree under `.agent-session/hosts/deepseek-harness/` and workspace state under `~/.agent-session-tree/dsh-data/`. See the [DSH guide](../hosts/deepseek-harness/README.md).
- **Other clients**: Use the MCP tools or the local Web panel. Automatic collection requires host event forwarding. Link an existing chat using its actual host and ID.

Refresh reloads the existing local index. Use history sync to discover older chats. A sync count includes previously indexed items.

## Organize conversations

Select the root to create a top-level folder. Select a folder to create a nested category. Drag chats or folders to the desired folder, or use **Move to folder**. Drop on the root to move out. Moving into a descendant or another chat is blocked. Search matches local titles, IDs, descriptions, summaries and manual notes, not full conversation bodies.

Selecting a node displays details. In the dedicated Codex panel use ↗ to request a jump to a linked local chat. In the DSH native sidebar panel, hover a session and click ↗ (or **Open session**) to switch directly via `uiWorkspace.openSession`; the `•••` menu also offers an explicit **Rename actual session** action (via `sessionController.rename`) with a warning that it modifies the host conversation title. In Antigravity, copy the title and use Ctrl+K. A conversation link only works in compatible host surfaces.

Archive and restore affect local labels. Removing a leaf keeps the original conversation and records its ID in the dismissal list. To bring it back, explicitly link the same host and ID. The new record does not automatically adopt old notes.

## Follow, refresh and prompts

Pin a supported panel to stay on one workspace. Unpin to resume following reported events. Visible panels check for workspace changes about every 2.5 seconds. Switching chats without producing an event may not update the tree. Automatic content refresh is separate: off, 5, 10, 30 or 60 seconds. It pauses while hidden, editing, dragging or using menus.

Select a preset to copy it. Custom prompts support favorites, categories, ordering, JSON import/export and backup restoration. Variables `{{workspace}}`, `{{folder}}` and `{{session_title}}` expand locally on copy. Review all text before sending it. No prompt is sent automatically.

## Data and recovery

Use the panel to edit descriptions. Keep manual text below the first standalone `<!-- session-tree:notes -->` marker. Back up `.agent-session/` before migration. Never clean the directory; legacy projects can hold uncommitted worktrees. See [migration](migration.md).
