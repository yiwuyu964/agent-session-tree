window.__ModuleLoader__.load({
  id: '@local/session-tree-panel',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useCallback, useEffect, useMemo, useRef, useState } = React;

    const NS = 'sessionTreePanel';
    const TAB_ID = '@local/session-tree-panel';
    const TAB_KIND = 'sessionTree';
    const API_BASE = '/session-tree-panel/api';
    const INTERVALS = [0, 5, 10, 30, 60];
    const BUILTIN_KEYS = ['sync', 'links', 'organize', 'search', 'describe', 'archive'];

    const DICT = {
      'zh-CN': {
        'tab.title': '分支会话树',
        'guide.title': '分支会话树',
        'guide.description': '按工作区组织当前 DSH 会话（纯只读分类）',
        'action.refresh': '刷新',
        'action.syncCurrent': '收录当前 DSH 会话',
        'action.newFolder': '新建文件夹',
        'action.attach': '关联会话',
        'action.edit': '编辑',
        'action.move': '移动',
        'action.archive': '归档',
        'action.restore': '恢复',
        'action.delete': '移除',
        'action.copyTitle': '复制标题',
        'action.copyId': '复制 ID',
        'action.openSession': '打开会话',
        'action.pin': '固定面板',
        'action.unpin': '跟随会话',
        'action.save': '保存',
        'action.cancel': '取消',
        'action.close': '关闭',
        'action.add': '添加',
        'action.export': '导出 JSON',
        'action.import': '导入 JSON',
        'action.restoreBackup': '恢复备份',
        'action.moveUp': '上移',
        'action.moveDown': '下移',
        'action.favorite': '收藏',
        'label.lang': 'EN',
        'label.prompts': '提示词',
        'label.managePrompts': '＋ 管理自定义提示词…',
        'label.customPrompts': '自定义提示词',
        'label.autoOff': '关闭自动',
        'label.search': '搜索标题、会话 ID、说明或备注…',
        'label.workspaceRoot': '工作区根目录',
        'label.folderName': '文件夹名称',
        'label.nodeName': '名称',
        'label.description': '说明（选填）',
        'label.targetFolder': '目标文件夹',
        'label.sessionId': 'DSH 会话 ID',
        'label.sessionTitle': '会话标题（选填）',
        'label.promptName': '名称',
        'label.promptCategory': '分类（选填）',
        'label.promptText': '提示词正文（支持 {{workspace}} {{folder}} {{session_title}}）',
        'label.importJson': '粘贴提示词 JSON 数组',
        'label.readme': 'README.md · 说明与手工备注',
        'label.sessions': '关联会话',
        'label.archived': '已归档',
        'label.folder': '文件夹',
        'label.session': 'DSH 会话',
        'label.root': '工作区',
        'label.dropRoot': '拖放到此移回根目录',
        'status.noWorkspace': '当前 DSH 会话没有绑定工作区目录。',
        'status.missingTitle': '当前工作区还没有 DSH 会话树',
        'status.missingText': '将在 .agent-session/hosts/deepseek-harness/ 中创建独立索引，绝不读取旧共享树或其他平台数据。点击下方按钮立即收录当前 DSH 会话，或新建文件夹。',
        'status.emptyTitle': 'DSH 会话树为空',
        'status.emptyText': '点击“收录当前 DSH 会话”或“新建文件夹”开始整理。',
        'status.loading': '正在读取 DSH 会话树…',
        'status.copied': '已复制到剪贴板',
        'status.promptCopied': '已复制提示词（仅复制，不自动发送）',
        'status.synced': '已收录当前工作区 DSH 会话',
        'status.jumpFallback': '当前 DSH 客户端未暴露直接切换接口，已复制会话 ID',
        'status.jumpSent': '已请求打开对应 DSH 会话',
        'status.noMatches': '没有匹配的文件夹或会话',
        'status.noCustomPrompts': '暂无自定义提示词',
        'prompt.sync.label': '1. 同步历史会话',
        'prompt.sync.text': '同步当前工作区 {{workspace}} 的所有 DSH 会话到分支会话树，不要挪动我已经在文件夹里分好类的会话。',
        'prompt.links.label': '2. 列出分类树摘要',
        'prompt.links.text': '按当前的文件夹层级，在聊天里列出本工作区 {{workspace}} 的 DSH 分支会话树结构与每条会话的标题和 ID。',
        'prompt.organize.label': '3. 智能建文件夹归类',
        'prompt.organize.text': '查看当前工作区 {{workspace}} 会话树根目录里未分类的会话，先给我一个按功能/任务分类的文件夹方案；我确认后再帮我创建文件夹并把会话移动归类好。',
        'prompt.search.label': '4. 查找相关历史会话',
        'prompt.search.text': '帮我在当前工作区 {{workspace}} 的会话树里找一下和「{{session_title}}」相关的历史会话，列出它们所在的文件夹、说明和 ID。',
        'prompt.describe.label': '5. 补写节点说明',
        'prompt.describe.text': '读取当前会话树的结构和说明，帮我把「{{folder}}」文件夹下各会话的说明补充清晰（只更新节点说明，保留 README 里的手工备注）。',
        'prompt.archive.label': '6. 归档已完成会话',
        'prompt.archive.text': '列出当前会话树里已经完成的会话，由我确认后将不再活跃的会话归档（只归档索引，不删除任何文件或对话）。'
      },
      'en-US': {
        'tab.title': 'Session Tree',
        'guide.title': 'Session Tree',
        'guide.description': 'Organize DSH workspace sessions in read-only folders',
        'action.refresh': 'Refresh',
        'action.syncCurrent': 'Collect current DSH session',
        'action.newFolder': 'New folder',
        'action.attach': 'Link session',
        'action.edit': 'Edit',
        'action.move': 'Move',
        'action.archive': 'Archive',
        'action.restore': 'Restore',
        'action.delete': 'Remove',
        'action.copyTitle': 'Copy title',
        'action.copyId': 'Copy ID',
        'action.openSession': 'Open session',
        'action.pin': 'Pin',
        'action.unpin': 'Follow',
        'action.save': 'Save',
        'action.cancel': 'Cancel',
        'action.close': 'Close',
        'action.add': 'Add',
        'action.export': 'Export JSON',
        'action.import': 'Import JSON',
        'action.restoreBackup': 'Restore backup',
        'action.moveUp': 'Up',
        'action.moveDown': 'Down',
        'action.favorite': 'Favorite',
        'label.lang': '中文',
        'label.prompts': 'Prompts',
        'label.managePrompts': '+ Manage custom prompts…',
        'label.customPrompts': 'Custom prompts',
        'label.autoOff': 'Off',
        'label.search': 'Search title, session ID, description, or notes…',
        'label.workspaceRoot': 'Workspace root',
        'label.folderName': 'Folder name',
        'label.nodeName': 'Name',
        'label.description': 'Description (optional)',
        'label.targetFolder': 'Target folder',
        'label.sessionId': 'DSH session ID',
        'label.sessionTitle': 'Session title (optional)',
        'label.promptName': 'Name',
        'label.promptCategory': 'Category (optional)',
        'label.promptText': 'Prompt text (supports {{workspace}} {{folder}} {{session_title}})',
        'label.importJson': 'Paste prompts JSON array',
        'label.readme': 'README.md · Notes & details',
        'label.sessions': 'Linked sessions',
        'label.archived': 'Archived',
        'label.folder': 'Folder',
        'label.session': 'DSH session',
        'label.root': 'Workspace',
        'label.dropRoot': 'Drop here to move to workspace root',
        'status.noWorkspace': 'This DSH session has no workspace directory.',
        'status.missingTitle': 'No DSH session tree yet',
        'status.missingText': 'Stores data strictly under .agent-session/hosts/deepseek-harness/ without touching shared or other-host trees. Collect the current DSH session or create a folder to start.',
        'status.emptyTitle': 'DSH session tree is empty',
        'status.emptyText': 'Click "Collect current DSH session" or "New folder" to begin.',
        'status.loading': 'Loading DSH session tree…',
        'status.copied': 'Copied to clipboard',
        'status.promptCopied': 'Prompt copied (never auto-sent)',
        'status.synced': 'Collected DSH sessions for this workspace',
        'status.jumpFallback': 'Direct switch API unavailable; copied DSH session ID',
        'status.jumpSent': 'Requested DSH to open session',
        'status.noMatches': 'No matching folders or sessions',
        'status.noCustomPrompts': 'No custom prompts yet',
        'prompt.sync.label': '1. Sync history',
        'prompt.sync.text': 'Sync all DSH sessions in {{workspace}} into the session tree without moving sessions already organized in folders.',
        'prompt.links.label': '2. List tree summary',
        'prompt.links.text': 'List the DSH session tree hierarchy for {{workspace}} with each session title and ID.',
        'prompt.organize.label': '3. Auto-organize folders',
        'prompt.organize.text': 'Review uncategorized sessions at the root of {{workspace}}, propose a folder structure, and create/move them after I confirm.',
        'prompt.search.label': '4. Find related sessions',
        'prompt.search.text': 'Search the session tree in {{workspace}} for sessions related to "{{session_title}}" and list their folders, notes, and IDs.',
        'prompt.describe.label': '5. Summarize & describe',
        'prompt.describe.text': 'Read the session tree and improve descriptions for sessions under "{{folder}}" while keeping manual notes in README files.',
        'prompt.archive.label': '6. Archive completed',
        'prompt.archive.text': 'List completed sessions in the tree and archive inactive ones after I confirm (index only, never delete files or chats).'
      }
    };

    const css = `
.stp-root{height:100%;min-height:0;display:flex;flex-direction:column;color:var(--dsw-alias-label-primary);font-size:12.5px;line-height:1.45}
.stp-bar{flex:none;display:flex;flex-wrap:wrap;align-items:center;gap:5px;padding:7px 10px;border-bottom:.5px solid var(--dsw-alias-border-l1)}
.stp-subbar{flex:none;display:flex;align-items:center;gap:6px;padding:6px 10px;border-bottom:.5px solid var(--dsw-alias-border-l1)}
.stp-select,.stp-input,.stp-textarea{font:inherit;color:inherit;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);border-radius:6px;padding:3px 7px;min-width:0}
.stp-select{max-width:160px;cursor:pointer;font-size:12px}
.stp-wsSelect{flex:1;max-width:none}
.stp-input,.stp-textarea{width:100%;box-sizing:border-box}
.stp-btn{display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;background:transparent;color:inherit;font:inherit;font-size:12px;cursor:pointer;white-space:nowrap}
.stp-btn:hover{background:var(--dsw-alias-bg-layer-1)}
.stp-btn.primary{background:var(--dsw-alias-brand-primary,#166754);color:#fff;border-color:transparent}
.stp-btn.danger{color:#d9534f}
.stp-btn.active{border-color:var(--dsw-alias-brand-primary,#166754);color:var(--dsw-alias-brand-primary,#166754)}
.stp-btn:disabled{opacity:.45;cursor:default}
.stp-body{flex:1;min-height:0;overflow:auto;padding:8px 10px;display:flex;flex-direction:column;gap:8px}
.stp-tree{list-style:none;margin:0;padding:0}
.stp-row{display:flex;align-items:center;gap:5px;padding:4px 6px;border-radius:6px;cursor:pointer;user-select:none}
.stp-row:hover{background:var(--dsw-alias-bg-layer-1)}
.stp-row.selected{background:color-mix(in srgb,var(--dsw-alias-brand-primary,#166754) 15%,transparent)}
.stp-row.dragover{outline:1.5px dashed var(--dsw-alias-brand-primary,#166754)}
.stp-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.stp-badge{font-size:10.5px;color:var(--dsw-alias-label-secondary);padding:0 5px;border:1px solid var(--dsw-alias-border-l1);border-radius:999px;flex:none}
.stp-card{border:1px solid var(--dsw-alias-border-l1);border-radius:8px;padding:9px 10px;background:var(--dsw-alias-bg-layer-2);display:flex;flex-direction:column;gap:6px}
.stp-actions{display:flex;flex-wrap:wrap;gap:5px}
.stp-form{display:flex;flex-direction:column;gap:6px}
.stp-form label{display:flex;flex-direction:column;gap:3px;font-size:12px;color:var(--dsw-alias-label-secondary)}
.stp-footer{display:flex;justify-content:flex-end;gap:6px;margin-top:4px}
.stp-pre{margin:4px 0 0;white-space:pre-wrap;overflow-wrap:anywhere;font-family:ui-monospace,Consolas,monospace;font-size:11.5px;max-height:220px;overflow:auto}
.stp-msg{flex:none;padding:5px 10px;border-top:.5px solid var(--dsw-alias-border-l1);font-size:11.5px;color:var(--dsw-alias-label-secondary);min-height:24px}
.stp-msg.error{color:#d9534f}
.stp-dropRoot{padding:5px 8px;border:1px dashed var(--dsw-alias-border-l1);border-radius:6px;text-align:center;font-size:11.5px;color:var(--dsw-alias-label-secondary)}
.stp-dropRoot.dragover{border-color:var(--dsw-alias-brand-primary,#166754);color:var(--dsw-alias-brand-primary,#166754)}
.stp-promptRow{display:flex;align-items:center;gap:5px;padding:5px 0;border-top:.5px solid var(--dsw-alias-border-l1)}
.stp-promptRow span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.stp-title{display:inline-flex;align-items:center;gap:5px;min-width:0}
`;

    function TreeIcon(props) {
      const size = (props && props.size) || 18;
      return h('svg', { viewBox: '0 0 24 24', width: size, height: size, fill: 'none', 'aria-hidden': true },
        h('path', { d: 'M7 4v11.5c0 2.2 1.5 3.5 3.8 3.5H16', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' }),
        h('path', { d: 'M7 10.5c0-1.8 1.4-3 3.3-3H16', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' }),
        h('circle', { cx: 7, cy: 4, r: 2, fill: 'currentColor' }),
        h('circle', { cx: 16, cy: 7.5, r: 2, fill: 'currentColor' }),
        h('circle', { cx: 16, cy: 19, r: 2, fill: 'currentColor' })
      );
    }

    async function postApi(endpoint, body, signal) {
      const res = await fetch(API_BASE + '/' + endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify(body || {}),
        signal
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || 'HTTP ' + res.status);
      return json;
    }

    function samePath(a, b) {
      if (!a || !b) return false;
      return a.replace(/[\\/]+$/, '').toLowerCase() === b.replace(/[\\/]+$/, '').toLowerCase();
    }

    function interpolate(template, vars) {
      return String(template || '')
        .replaceAll('{{workspace}}', vars.workspace || '')
        .replaceAll('{{folder}}', vars.folder || '')
        .replaceAll('{{session_title}}', vars.sessionTitle || '');
    }

    function TreeBody({ sessionId, useSessions, useTabInfo, hostCtx }) {
      const { tab } = useTabInfo();
      const sessionsById = useSessions((s) => (s && s.byId) || {});
      const currentDshSession = sessionId ? sessionsById[sessionId] : null;
      const liveCwd = currentDshSession && typeof currentDshSession.cwd === 'string' ? currentDshSession.cwd : '';

      const [lang, setLang] = useState('zh-CN');
      const [pinned, setPinned] = useState(false);
      const [activeWorkspace, setActiveWorkspace] = useState('');
      const [data, setData] = useState(null);
      const [busy, setBusy] = useState(false);
      const [msg, setMsg] = useState({ text: '', error: false });
      const [collapsed, setCollapsed] = useState(() => new Set());
      const [search, setSearch] = useState('');
      const [matchIds, setMatchIds] = useState(null);
      const [formMode, setFormMode] = useState(null); // folder | edit | move | attach
      const [formValues, setFormValues] = useState({ name: '', description: '', parent: '', sessionId: '', sessionTitle: '' });
      const [showPrompts, setShowPrompts] = useState(false);
      const [promptEdit, setPromptEdit] = useState({ id: '', name: '', category: '', text: '' });
      const [importText, setImportText] = useState('');
      const [dragId, setDragId] = useState(null);
      const [dragOverId, setDragOverId] = useState(null);

      const genRef = useRef(0);
      const syncedKeyRef = useRef('');

      const tr = useCallback((key) => {
        const d = DICT[lang] || DICT['zh-CN'];
        return d[key] !== undefined ? d[key] : (DICT['zh-CN'][key] || key);
      }, [lang]);

      const workspace = pinned ? (activeWorkspace || liveCwd) : (liveCwd || activeWorkspace);
      const isEditing = !!formMode || showPrompts || !!dragId;

      const copyText = useCallback(async (text, noticeKey) => {
        if (!text) return;
        let ok = false;
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(text);
            ok = true;
          }
        } catch {}
        if (!ok) {
          try {
            const res = await postApi('action', { action: 'copy', text });
            ok = !!(res.structuredContent && res.structuredContent.copied);
          } catch {}
        }
        setMsg({ text: ok ? tr(noticeKey || 'status.copied') : text, error: !ok });
      }, [tr]);

      const runAction = useCallback(async (action, extra, { silent = false } = {}) => {
        const targetWs = (extra && extra.workspace) || workspace;
        const isGlobal = action === 'copy' || ['prompts', 'addPrompt', 'deletePrompt', 'editPrompt', 'movePrompt', 'importPrompts', 'restorePrompts'].includes(action);
        if (!isGlobal && !targetWs) return null;
        const reqId = ++genRef.current;
        if (!silent) setBusy(true);
        try {
          const payload = Object.assign({ action, workspace: targetWs, pinned, language: lang }, extra || {});
          const res = await postApi('action', payload, tab.signal);
          if (reqId !== genRef.current || tab.signal.aborted) return null;
          const sc = res.structuredContent || {};
          if (sc.language && (sc.language === 'zh-CN' || sc.language === 'en-US')) setLang(sc.language);
          if (sc.root) setActiveWorkspace(sc.root);
          if (isGlobal) {
            setData((prev) => prev ? Object.assign({}, prev, {
              customPrompts: sc.prompts || prev.customPrompts,
              promptRevision: sc.promptRevision || prev.promptRevision
            }) : prev);
          } else {
            setData(sc);
          }
          if (!silent) setMsg({ text: '', error: false });
          return sc;
        } catch (err) {
          if (reqId === genRef.current && !silent) setMsg({ text: err.message || String(err), error: true });
          return null;
        } finally {
          if (!silent && reqId === genRef.current) setBusy(false);
        }
      }, [workspace, pinned, lang, tab.signal]);

      const syncDshSessions = useCallback(async ({ silent = false } = {}) => {
        const targetWs = workspace;
        if (!targetWs) return;
        const sameWsSessions = Object.values(sessionsById)
          .filter((s) => s && s.id && s.cwd && samePath(s.cwd, targetWs))
          .map((s) => ({
            id: s.id,
            cwd: s.cwd,
            title: s.title || s.name || '',
            status: s.status || s.runState || ''
          }));
        const reqId = ++genRef.current;
        if (!silent) setBusy(true);
        try {
          const res = await postApi('sync-sessions', {
            workspace: targetWs,
            pinned,
            sessionId: currentDshSession && samePath(currentDshSession.cwd, targetWs) ? currentDshSession.id : undefined,
            title: currentDshSession ? (currentDshSession.title || currentDshSession.name || '') : '',
            status: currentDshSession ? (currentDshSession.status || '') : '',
            sessions: sameWsSessions
          }, tab.signal);
          if (reqId !== genRef.current || tab.signal.aborted) return;
          const sc = res.structuredContent || {};
          if (sc.language && (sc.language === 'zh-CN' || sc.language === 'en-US')) setLang(sc.language);
          if (sc.root) setActiveWorkspace(sc.root);
          setData(sc);
          if (!silent) setMsg({ text: tr('status.synced'), error: false });
        } catch (err) {
          if (reqId === genRef.current && !silent) setMsg({ text: err.message || String(err), error: true });
        } finally {
          if (!silent && reqId === genRef.current) setBusy(false);
        }
      }, [workspace, pinned, sessionsById, currentDshSession, tab.signal, tr]);

      // Auto-sync current DSH session when workspace or sessionId changes (P0)
      useEffect(() => {
        if (tab.visible === false || !workspace) return;
        const key = workspace + '|' + (sessionId || '') + '|' + Object.keys(sessionsById).length;
        if (syncedKeyRef.current !== key && currentDshSession && samePath(currentDshSession.cwd, workspace)) {
          syncedKeyRef.current = key;
          syncDshSessions({ silent: true });
        } else {
          runAction('list', {}, { silent: false });
        }
      }, [tab.visible, workspace, sessionId, currentDshSession, syncDshSessions, runAction, sessionsById]);

      // Auto-refresh interval (P1) — pauses during edit/drag/prompts/hidden
      const refreshSec = data && typeof data.refreshInterval === 'number' ? data.refreshInterval : 10;
      useEffect(() => {
        if (!refreshSec || !workspace || tab.visible === false || isEditing) return;
        const timer = setInterval(() => {
          if (typeof document !== 'undefined' && document.hidden) return;
          runAction('list', {}, { silent: true });
        }, refreshSec * 1000);
        return () => clearInterval(timer);
      }, [refreshSec, workspace, tab.visible, isEditing, runAction]);

      // Search with ancestor preservation (P1)
      useEffect(() => {
        const q = search.trim();
        if (!q || !workspace || !data || data.missing) {
          setMatchIds(null);
          return;
        }
        let cancelled = false;
        const timer = setTimeout(async () => {
          try {
            const res = await postApi('action', { action: 'search', workspace, query: q }, tab.signal);
            if (!cancelled) setMatchIds(new Set((res.structuredContent && res.structuredContent.matches) || []));
          } catch {}
        }, 180);
        return () => { cancelled = true; clearTimeout(timer); };
      }, [search, workspace, data, tab.signal]);

      const nodes = (data && Array.isArray(data.nodes)) ? data.nodes : [];
      const selectedNode = useMemo(() => nodes.find((n) => n.id === (data && data.selected)) || null, [nodes, data]);

      const visibleIds = useMemo(() => {
        if (!matchIds) return null;
        const byId = new Map(nodes.map((n) => [n.id, n]));
        const keep = new Set();
        for (const id of matchIds) {
          let cur = byId.get(id);
          while (cur) {
            keep.add(cur.id);
            cur = cur.parent ? byId.get(cur.parent) : null;
          }
        }
        return keep;
      }, [matchIds, nodes]);

      const jumpToSession = useCallback(async (sid) => {
        if (!sid) return;
        try {
          const store = typeof useSessions.getState === 'function' ? useSessions.getState() : null;
          const fn = (store && (store.selectSession || store.setActiveSessionId || store.openSession))
            || (hostCtx && hostCtx.sessions && (hostCtx.sessions.select || hostCtx.sessions.open));
          if (typeof fn === 'function') {
            await fn(sid);
            setMsg({ text: tr('status.jumpSent'), error: false });
            return;
          }
        } catch {}
        await copyText(sid, 'status.jumpFallback');
      }, [useSessions, hostCtx, copyText, tr]);

      const promptVars = useMemo(() => {
        let folderName = '';
        let sessionTitle = '';
        if (selectedNode) {
          if (selectedNode.kind === 'folder') folderName = selectedNode.name || '';
          else {
            sessionTitle = selectedNode.name || '';
            const parent = nodes.find((x) => x.id === selectedNode.parent);
            folderName = parent ? parent.name : '';
          }
        }
        return { workspace: workspace || '', folder: folderName, sessionTitle };
      }, [selectedNode, nodes, workspace]);

      const openForm = (mode) => {
        setShowPrompts(false);
        setFormMode(mode);
        if (mode === 'folder') setFormValues({ name: '', description: '', parent: '', sessionId: '', sessionTitle: '' });
        else if (mode === 'edit' && selectedNode) setFormValues({ name: selectedNode.name || '', description: selectedNode.description || '', parent: '', sessionId: '', sessionTitle: '' });
        else if (mode === 'move' && selectedNode) setFormValues({ name: '', description: '', parent: selectedNode.parent || '', sessionId: '', sessionTitle: '' });
        else if (mode === 'attach') setFormValues({ name: '', description: '', parent: '', sessionId: sessionId || '', sessionTitle: (currentDshSession && (currentDshSession.title || currentDshSession.name)) || '' });
      };

      const submitForm = async (e) => {
        e.preventDefault();
        if (formMode === 'folder') {
          await runAction('folder', { id: selectedNode ? selectedNode.id : undefined, name: formValues.name.trim(), description: formValues.description });
        } else if (formMode === 'edit' && selectedNode) {
          await runAction('edit', { id: selectedNode.id, name: formValues.name.trim(), description: formValues.description });
        } else if (formMode === 'move' && selectedNode) {
          await runAction('move', { id: selectedNode.id, parent: formValues.parent });
        } else if (formMode === 'attach') {
          await runAction('attach', { id: selectedNode ? selectedNode.id : undefined, session: formValues.sessionId.trim(), title: formValues.sessionTitle.trim() || undefined });
        }
        setFormMode(null);
      };

      const handleDrop = async (targetParentId) => {
        const srcId = dragId;
        setDragId(null);
        setDragOverId(null);
        if (!srcId || srcId === targetParentId) return;
        await runAction('move', { id: srcId, parent: targetParentId || '' });
      };

      const recentList = useMemo(() => {
        const list = [];
        for (const p of [liveCwd, workspace, ...((data && data.recent) || [])]) {
          if (p && !list.some((x) => samePath(x, p))) list.push(p);
        }
        return list;
      }, [liveCwd, workspace, data]);

      const customPrompts = (data && Array.isArray(data.customPrompts)) ? data.customPrompts : [];

      const renderNode = (node, depth) => {
        if (visibleIds && !visibleIds.has(node.id)) return null;
        const children = nodes.filter((c) => c.parent === node.id && (!visibleIds || visibleIds.has(c.id)));
        const isFolder = node.kind === 'folder';
        const isOpen = !collapsed.has(node.id) || !!visibleIds;
        const isSelected = data && data.selected === node.id;
        const sess = Array.isArray(node.sessions) && node.sessions[0];

        return h('li', { key: node.id },
          h('div', {
            className: 'stp-row' + (isSelected ? ' selected' : '') + (dragOverId === node.id ? ' dragover' : ''),
            style: { paddingLeft: 6 + depth * 14 },
            draggable: true,
            onDragStart: () => setDragId(node.id),
            onDragEnd: () => { setDragId(null); setDragOverId(null); },
            onDragOver: (e) => { if (isFolder && dragId && dragId !== node.id) { e.preventDefault(); setDragOverId(node.id); } },
            onDragLeave: () => { if (dragOverId === node.id) setDragOverId(null); },
            onDrop: (e) => { if (isFolder) { e.preventDefault(); handleDrop(node.id); } },
            onClick: () => runAction('select', { id: node.id })
          },
            children.length > 0
              ? h('span', {
                  onClick: (e) => {
                    e.stopPropagation();
                    setCollapsed((prev) => {
                      const next = new Set(prev);
                      if (next.has(node.id)) next.delete(node.id); else next.add(node.id);
                      return next;
                    });
                  }
                }, isOpen ? '▾' : '▸')
              : h('span', { style: { width: 10, display: 'inline-block' } }),
            h('span', null, isFolder ? '📁' : '💬'),
            h('span', { className: 'stp-name', title: node.name }, node.name),
            node.archived ? h('span', { className: 'stp-badge' }, tr('label.archived')) : null,
            !isFolder && sess && sess.status ? h('span', { className: 'stp-badge' }, sess.status) : null
          ),
          isOpen && children.length > 0
            ? h('ul', { className: 'stp-tree' }, children.map((c) => renderNode(c, depth + 1)))
            : null
        );
      };

      const folderOptions = useMemo(() => {
        const excluded = new Set();
        if (formMode === 'move' && selectedNode) {
          excluded.add(selectedNode.id);
          let added = true;
          while (added) {
            added = false;
            for (const x of nodes) {
              if (excluded.has(x.parent) && !excluded.has(x.id)) { excluded.add(x.id); added = true; }
            }
          }
        }
        return nodes.filter((x) => x.kind === 'folder' && !excluded.has(x.id));
      }, [nodes, formMode, selectedNode]);

      const rootNodes = nodes.filter((n) => !n.parent);

      return h('div', { className: 'stp-root', 'data-session-tree-panel': '2.1.1' },
        h('style', null, css),
        // Top toolbar: lang, prompts, interval, refresh
        h('div', { className: 'stp-bar' },
          h('strong', { style: { marginRight: 'auto' } }, tr('tab.title')),
          h('button', {
            type: 'button', className: 'stp-btn',
            onClick: () => {
              const next = lang === 'zh-CN' ? 'en-US' : 'zh-CN';
              setLang(next);
              if (workspace && data && !data.missing) runAction('language', { language: next });
            }
          }, tr('label.lang')),
          h('select', {
            className: 'stp-select', value: '',
            onChange: async (e) => {
              const v = e.target.value;
              if (!v) return;
              if (v === '__manage__') {
                setFormMode(null);
                setShowPrompts(true);
                await runAction('prompts', {});
                return;
              }
              if (v.startsWith('builtin:')) {
                const text = interpolate(tr('prompt.' + v.slice(8) + '.text'), promptVars);
                await copyText(text, 'status.promptCopied');
              } else if (v.startsWith('custom:')) {
                const item = customPrompts.find((x) => x.id === v.slice(7));
                if (item) await copyText(interpolate(item.text, promptVars), 'status.promptCopied');
              }
            }
          },
            h('option', { value: '' }, tr('label.prompts')),
            BUILTIN_KEYS.map((k) => h('option', { key: k, value: 'builtin:' + k }, tr('prompt.' + k + '.label'))),
            customPrompts.map((p) => h('option', { key: p.id, value: 'custom:' + p.id }, (p.favorite ? '★ ' : '• ') + p.label)),
            h('option', { value: '__manage__' }, tr('label.managePrompts'))
          ),
          h('select', {
            className: 'stp-select', value: String(refreshSec),
            onChange: (e) => runAction('interval', { interval: Number(e.target.value) })
          }, INTERVALS.map((sec) => h('option', { key: sec, value: String(sec) }, sec === 0 ? tr('label.autoOff') : sec + 's'))),
          h('button', { type: 'button', className: 'stp-btn', disabled: busy || !workspace, onClick: () => runAction('refresh', {}) }, tr('action.refresh'))
        ),
        // Workspace selector + pin/follow
        h('div', { className: 'stp-subbar' },
          h('select', {
            className: 'stp-select stp-wsSelect', value: workspace || '',
            onChange: (e) => {
              const nextWs = e.target.value;
              setActiveWorkspace(nextWs);
              if (nextWs) runAction('refresh', { workspace: nextWs });
            }
          }, recentList.map((p) => h('option', { key: p, value: p }, p))),
          h('button', {
            type: 'button', className: 'stp-btn' + (pinned ? ' active' : ''),
            onClick: () => {
              const next = !pinned;
              setPinned(next);
              if (!next && liveCwd) { setActiveWorkspace(liveCwd); runAction('list', { workspace: liveCwd }); }
            }
          }, pinned ? tr('action.unpin') : tr('action.pin'))
        ),
        // Search bar
        h('div', { className: 'stp-subbar' },
          h('input', {
            className: 'stp-input', value: search, placeholder: tr('label.search'),
            onChange: (e) => setSearch(e.target.value)
          })
        ),
        // Main scrollable body
        h('div', { className: 'stp-body' },
          !workspace ? h('div', { className: 'stp-card' }, h('div', null, tr('status.noWorkspace'))) : null,
          // Custom prompts manager drawer
          showPrompts ? h('div', { className: 'stp-card' },
            h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } },
              h('strong', null, tr('label.customPrompts')),
              h('button', { type: 'button', className: 'stp-btn', onClick: () => setShowPrompts(false) }, tr('action.close'))
            ),
            h('form', {
              className: 'stp-form',
              onSubmit: async (e) => {
                e.preventDefault();
                const action = promptEdit.id ? 'editPrompt' : 'addPrompt';
                await runAction(action, {
                  id: promptEdit.id || undefined,
                  name: promptEdit.name.trim(),
                  category: promptEdit.category.trim(),
                  text: promptEdit.text.trim(),
                  promptRevision: data && data.promptRevision
                });
                setPromptEdit({ id: '', name: '', category: '', text: '' });
              }
            },
              h('label', null, tr('label.promptName'), h('input', { className: 'stp-input', required: true, maxLength: 80, value: promptEdit.name, onChange: (e) => setPromptEdit(Object.assign({}, promptEdit, { name: e.target.value })) })),
              h('label', null, tr('label.promptCategory'), h('input', { className: 'stp-input', maxLength: 60, value: promptEdit.category, onChange: (e) => setPromptEdit(Object.assign({}, promptEdit, { category: e.target.value })) })),
              h('label', null, tr('label.promptText'), h('textarea', { className: 'stp-textarea', required: true, rows: 3, maxLength: 3000, value: promptEdit.text, onChange: (e) => setPromptEdit(Object.assign({}, promptEdit, { text: e.target.value })) })),
              h('div', { className: 'stp-footer' },
                promptEdit.id ? h('button', { type: 'button', className: 'stp-btn', onClick: () => setPromptEdit({ id: '', name: '', category: '', text: '' }) }, tr('action.cancel')) : null,
                h('button', { type: 'submit', className: 'stp-btn primary' }, promptEdit.id ? tr('action.save') : tr('action.add'))
              )
            ),
            customPrompts.length === 0
              ? h('small', null, tr('status.noCustomPrompts'))
              : customPrompts.map((item, idx) => h('div', { key: item.id, className: 'stp-promptRow' },
                  h('span', { title: item.text }, (item.favorite ? '★ ' : '') + (item.category ? '[' + item.category + '] ' : '') + item.label),
                  h('button', { type: 'button', className: 'stp-btn', onClick: () => copyText(interpolate(item.text, promptVars), 'status.promptCopied') }, tr('action.copyTitle')),
                  h('button', { type: 'button', className: 'stp-btn', onClick: () => runAction('editPrompt', { id: item.id, name: item.label, text: item.text, category: item.category || '', favorite: !item.favorite, promptRevision: data && data.promptRevision }) }, item.favorite ? '★' : '☆'),
                  h('button', { type: 'button', className: 'stp-btn', disabled: idx === 0, onClick: () => runAction('movePrompt', { id: item.id, position: idx - 1, promptRevision: data && data.promptRevision }) }, '↑'),
                  h('button', { type: 'button', className: 'stp-btn', disabled: idx === customPrompts.length - 1, onClick: () => runAction('movePrompt', { id: item.id, position: idx + 1, promptRevision: data && data.promptRevision }) }, '↓'),
                  h('button', { type: 'button', className: 'stp-btn', onClick: () => setPromptEdit({ id: item.id, name: item.label, category: item.category || '', text: item.text }) }, tr('action.edit')),
                  h('button', { type: 'button', className: 'stp-btn danger', onClick: () => runAction('deletePrompt', { id: item.id, promptRevision: data && data.promptRevision }) }, tr('action.delete'))
                )),
            h('div', { className: 'stp-actions' },
              h('button', { type: 'button', className: 'stp-btn', onClick: () => copyText(JSON.stringify(customPrompts, null, 2), 'status.copied') }, tr('action.export')),
              h('button', { type: 'button', className: 'stp-btn', onClick: () => runAction('restorePrompts', { confirm: true, promptRevision: data && data.promptRevision }) }, tr('action.restoreBackup'))
            ),
            h('div', { className: 'stp-form' },
              h('textarea', { className: 'stp-textarea', rows: 2, placeholder: tr('label.importJson'), value: importText, onChange: (e) => setImportText(e.target.value) }),
              h('button', {
                type: 'button', className: 'stp-btn', disabled: !importText.trim(),
                onClick: async () => {
                  try {
                    const parsed = JSON.parse(importText);
                    await runAction('importPrompts', { items: parsed, confirm: true, promptRevision: data && data.promptRevision });
                    setImportText('');
                  } catch (err) { setMsg({ text: err.message || String(err), error: true }); }
                }
              }, tr('action.import'))
            )
          ) : null,

          // Missing or empty DSH tree state (P0)
          workspace && data && data.missing ? h('div', { className: 'stp-card', 'data-tree-state': 'missing' },
            h('strong', null, tr('status.missingTitle')),
            h('div', null, tr('status.missingText')),
            h('div', { className: 'stp-actions' },
              h('button', { type: 'button', className: 'stp-btn primary', onClick: () => syncDshSessions() }, tr('action.syncCurrent')),
              h('button', { type: 'button', className: 'stp-btn', onClick: () => openForm('folder') }, tr('action.newFolder'))
            )
          ) : null,

          // Tree + drop-to-root zone
          workspace && data && !data.missing ? h(React.Fragment, null,
            dragId ? h('div', {
              className: 'stp-dropRoot' + (dragOverId === '__root__' ? ' dragover' : ''),
              onDragOver: (e) => { e.preventDefault(); setDragOverId('__root__'); },
              onDragLeave: () => { if (dragOverId === '__root__') setDragOverId(null); },
              onDrop: (e) => { e.preventDefault(); handleDrop(''); }
            }, tr('label.dropRoot')) : null,
            rootNodes.length === 0
              ? h('div', { className: 'stp-card', 'data-tree-state': 'empty' },
                  h('strong', null, tr('status.emptyTitle')),
                  h('div', null, tr('status.emptyText')),
                  h('div', { className: 'stp-actions' },
                    h('button', { type: 'button', className: 'stp-btn primary', onClick: () => syncDshSessions() }, tr('action.syncCurrent')),
                    h('button', { type: 'button', className: 'stp-btn', onClick: () => openForm('folder') }, tr('action.newFolder'))
                  )
                )
              : (visibleIds && visibleIds.size === 0
                  ? h('div', { className: 'stp-card' }, tr('status.noMatches'))
                  : h('ul', { className: 'stp-tree', 'data-tree-state': 'ready' }, rootNodes.map((n) => renderNode(n, 0))))
          ) : null,

          // Inline edit / create / move / attach form
          formMode ? h('form', { className: 'stp-card stp-form', onSubmit: submitForm },
            h('strong', null, tr(formMode === 'folder' ? 'action.newFolder' : formMode === 'edit' ? 'action.edit' : formMode === 'move' ? 'action.move' : 'action.attach')),
            (formMode === 'folder' || formMode === 'edit')
              ? h('label', null, tr(formMode === 'folder' ? 'label.folderName' : 'label.nodeName'),
                  h('input', { className: 'stp-input', required: true, maxLength: 180, value: formValues.name, onChange: (e) => setFormValues(Object.assign({}, formValues, { name: e.target.value })) }))
              : null,
            (formMode === 'folder' || formMode === 'edit')
              ? h('label', null, tr('label.description'),
                  h('textarea', { className: 'stp-textarea', rows: 2, maxLength: 3000, value: formValues.description, onChange: (e) => setFormValues(Object.assign({}, formValues, { description: e.target.value })) }))
              : null,
            formMode === 'move'
              ? h('label', null, tr('label.targetFolder'),
                  h('select', { className: 'stp-select', style: { maxWidth: 'none' }, value: formValues.parent, onChange: (e) => setFormValues(Object.assign({}, formValues, { parent: e.target.value })) },
                    h('option', { value: '' }, tr('label.workspaceRoot')),
                    folderOptions.map((f) => h('option', { key: f.id, value: f.id }, f.name))
                  ))
              : null,
            formMode === 'attach'
              ? h(React.Fragment, null,
                  h('label', null, tr('label.sessionId'), h('input', { className: 'stp-input', required: true, value: formValues.sessionId, onChange: (e) => setFormValues(Object.assign({}, formValues, { sessionId: e.target.value })) })),
                  h('label', null, tr('label.sessionTitle'), h('input', { className: 'stp-input', value: formValues.sessionTitle, onChange: (e) => setFormValues(Object.assign({}, formValues, { sessionTitle: e.target.value })) }))
                )
              : null,
            h('div', { className: 'stp-footer' },
              h('button', { type: 'button', className: 'stp-btn', onClick: () => setFormMode(null) }, tr('action.cancel')),
              h('button', { type: 'submit', className: 'stp-btn primary' }, tr('action.save'))
            )
          ) : null,

          // Selected node actions & details
          workspace && data && !data.missing ? h('div', { className: 'stp-card' },
            h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 } },
              h('strong', null, selectedNode ? selectedNode.name : (workspace.split(/[\\/]/).pop() || workspace)),
              h('span', { className: 'stp-badge' }, selectedNode ? tr(selectedNode.kind === 'folder' ? 'label.folder' : 'label.session') : tr('label.root'))
            ),
            h('div', { className: 'stp-actions' },
              h('button', { type: 'button', className: 'stp-btn primary', onClick: () => openForm('folder') }, tr('action.newFolder')),
              h('button', { type: 'button', className: 'stp-btn', onClick: () => syncDshSessions() }, tr('action.syncCurrent')),
              h('button', { type: 'button', className: 'stp-btn', onClick: () => openForm('attach') }, tr('action.attach')),
              selectedNode ? h('button', { type: 'button', className: 'stp-btn', onClick: () => openForm('edit') }, tr('action.edit')) : null,
              selectedNode ? h('button', { type: 'button', className: 'stp-btn', onClick: () => openForm('move') }, tr('action.move')) : null,
              selectedNode && selectedNode.sessions && selectedNode.sessions[0]
                ? h(React.Fragment, null,
                    h('button', { type: 'button', className: 'stp-btn', onClick: () => jumpToSession(selectedNode.sessions[0].id) }, tr('action.openSession')),
                    h('button', { type: 'button', className: 'stp-btn', onClick: () => copyText(selectedNode.name) }, tr('action.copyTitle')),
                    h('button', { type: 'button', className: 'stp-btn', onClick: () => copyText(selectedNode.sessions[0].id) }, tr('action.copyId'))
                  )
                : null,
              selectedNode ? h('button', { type: 'button', className: 'stp-btn', onClick: () => runAction('archive', { id: selectedNode.id, archived: !selectedNode.archived }) }, selectedNode.archived ? tr('action.restore') : tr('action.archive')) : null,
              selectedNode && !nodes.some((x) => x.parent === selectedNode.id)
                ? h('button', { type: 'button', className: 'stp-btn danger', onClick: () => runAction('delete', { id: selectedNode.id }) }, tr('action.delete'))
                : null
            ),
            selectedNode && selectedNode.sessions && selectedNode.sessions.length > 0
              ? h('details', null,
                  h('summary', null, tr('label.sessions') + ' (' + selectedNode.sessions.length + ')'),
                  selectedNode.sessions.map((s) => h('div', { key: s.id, style: { fontSize: 11.5, paddingTop: 4 } },
                    (s.host || 'deepseek-harness') + ' · ' + (s.title || selectedNode.name) + (s.status ? ' · ' + s.status : '') + ' · ' + s.id
                  ))
                )
              : null,
            data.readme ? h('details', null,
              h('summary', null, tr('label.readme')),
              h('pre', { className: 'stp-pre' }, data.readme)
            ) : null
          ) : null
        ),
        // Status bar
        h('div', { className: 'stp-msg' + (msg.error ? ' error' : ''), role: 'status' }, msg.text || (busy ? tr('status.loading') : ''))
      );
    }

    function TreeTitle({ useTabInfo }) {
      const { tab } = useTabInfo();
      return h('span', { className: 'stp-title' },
        h(TreeIcon, { size: 14 }),
        h('span', null, tab.title)
      );
    }

    function apply(ctx) {
      const t = ctx.locale.bind(NS);
      ctx.effect(() => ctx.locale.register(NS, {
        zh: { 'tab.title': '分支会话树', 'guide.title': '分支会话树', 'guide.description': '按工作区组织当前 DSH 会话（纯只读分类）' },
        en: { 'tab.title': 'Session Tree', 'guide.title': 'Session Tree', 'guide.description': 'Organize DSH workspace sessions in read-only folders' }
      }), 'session-tree-panel: dictionaries');
      ctx.effect(() => ctx.sidebarRightTabs.register({
        id: TAB_ID,
        kind: TAB_KIND,
        priority: 'extension',
        title: () => t('tab.title'),
        guide: [{
          id: TAB_KIND,
          order: 20,
          title: () => t('guide.title'),
          description: () => t('guide.description'),
          icon: TreeIcon
        }]
      }), 'session-tree-panel: tab type');
      ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
        name: 'sidebar.right.pane.tab',
        key: TAB_ID,
        locale: NS,
        inject: () => ({ hostCtx: ctx })
      }, TreeBody)), 'session-tree-panel: tab body');
      ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab.title', () => ctx.slots.register({
        name: 'sidebar.right.pane.tab.title',
        key: TAB_ID,
        locale: NS
      }, TreeTitle)), 'session-tree-panel: tab title');
    }

    return {
      inject: ['slots', 'locale', 'sidebarRightTabs'],
      apply
    };
  }
});
