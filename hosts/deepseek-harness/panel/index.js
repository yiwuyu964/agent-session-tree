/**
 * Host half of @local/session-tree-panel (DSH native Agent Session Tree 2.1).
 *
 * Strictly reuses the official agent-session-tree store/panel/workspace engine
 * with host locked to "deepseek-harness" (.agent-session/hosts/deepseek-harness/).
 * Purely read-only toward DSH sessions and Git repositories.
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'

export const name = 'session-tree-panel'
export const inject = ['webServer']

const HOST_NAME = 'deepseek-harness'
const API_PREFIX = '/session-tree-panel'
const MAX_BODY_BYTES = 1048576

function resolveRuntimeDir() {
  const candidates = [
    process.env.SESSION_TREE_RUNTIME,
    path.join(os.homedir(), '.agent-session-tree', 'runtime'),
    path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
  ].filter(Boolean)
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'server', 'lib', 'panel.mjs'))) return dir
  }
  throw new Error('agent-session-tree runtime not found')
}

let enginePromise = null
async function loadEngine() {
  if (!enginePromise) {
    enginePromise = (async () => {
      const runtimeDir = resolveRuntimeDir()
      const dshData = process.env.SESSION_TREE_DATA || path.join(os.homedir(), '.agent-session-tree', 'dsh-data')
      process.env.SESSION_TREE_HOST = HOST_NAME
      process.env.SESSION_TREE_DATA = dshData
      const load = (rel) => import(pathToFileURL(path.join(runtimeDir, 'server', 'lib', rel)).href)
      const [panel, store, workspace, mode, security, history] = await Promise.all([
        load('panel.mjs'),
        load('store.mjs'),
        load('workspace.mjs'),
        load('mode.mjs'),
        load('security.mjs'),
        load('history.mjs')
      ])
      return {
        runtimeDir,
        dshData,
        panelAction: panel.panelAction,
        promptActions: panel.promptActions,
        operate: store.operate,
        storeDir: store.storeDir,
        rememberWorkspace: workspace.rememberWorkspace,
        dataDir: workspace.dataDir,
        workspaceRoot: mode.workspaceRoot,
        local: security.local,
        safe: security.safe,
        normalizeSessionId: security.normalizeSessionId,
        shortTitle: history.shortTitle
      }
    })()
  }
  return enginePromise
}

function sendJson(res, status, payload) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store'
  })
  res.end(JSON.stringify(payload))
}

async function readJsonBody(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BODY_BYTES) {
      const err = new Error('payload too large')
      err.status = 413
      throw err
    }
    chunks.push(chunk)
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim()
  if (!raw) return {}
  const parsed = JSON.parse(raw)
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    const err = new Error('invalid json body')
    err.status = 400
    throw err
  }
  return parsed
}

function readRecentWorkspaces(engine) {
  try {
    const file = path.join(engine.local(engine.dataDir({}, { ...process.env, SESSION_TREE_HOST: HOST_NAME }), false), 'workspace.json')
    const st = engine.safe(file)
    if (!st || !st.isFile() || st.size > 65536) return { root: '', recent: [] }
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'))
    const recent = []
    for (const entry of [parsed.root, ...(Array.isArray(parsed.recent) ? parsed.recent : [])]) {
      if (!entry || typeof entry !== 'string') continue
      try {
        const dir = engine.workspaceRoot(engine.local(entry))
        if (!recent.some((p) => path.relative(p, dir) === '')) recent.push(dir)
      } catch {}
    }
    return { root: recent[0] || '', recent: recent.slice(0, 12) }
  } catch {
    return { root: '', recent: [] }
  }
}

function filterHostPayload(structuredContent) {
  if (!structuredContent || !Array.isArray(structuredContent.nodes)) return structuredContent
  const nodes = structuredContent.nodes
    .map((n) => {
      const sessions = Array.isArray(n.sessions)
        ? n.sessions.filter((s) => !s.host || s.host === HOST_NAME)
        : []
      return { ...n, sessions }
    })
    .filter((n) => n.kind === 'folder' || n.sessions.length > 0)
  return { ...structuredContent, nodes }
}

function extractSessionEvent(payload) {
  if (!payload || typeof payload !== 'object') return null
  const sessionObj = payload.session || payload.agent?.session || payload
  const header = sessionObj?.header || sessionObj
  const id = header?.id || payload.sessionId || payload.id
  const cwd = header?.cwd || sessionObj?.cwd || payload.cwd || payload.workspace
  const title = header?.title || sessionObj?.title || payload.title || payload.name || ''
  const rawStatus = header?.status || sessionObj?.status || payload.status || ''
  if (!id || !cwd) return null
  return { id, cwd, title, status: rawStatus }
}

export function createHandler(load = loadEngine, ctx = null) {
  return async (req, res) => {
    try {
      const reqPath = String(req.url ?? '').split('?')[0].replace(/\/+$/, '')
      const engine = await load()

      if (req.method === 'GET' && reqPath.endsWith('/api/workspaces')) {
        const state = readRecentWorkspaces(engine)
        sendJson(res, 200, { ok: true, host: HOST_NAME, ...state })
        return
      }

      if (req.method !== 'POST') {
        sendJson(res, 405, { ok: false, error: 'method not allowed' })
        return
      }

      const body = await readJsonBody(req)

      if (reqPath.endsWith('/api/sync-sessions')) {
        const rawWorkspace = typeof body.workspace === 'string' ? body.workspace.trim() : ''
        if (!rawWorkspace) {
          sendJson(res, 400, { ok: false, error: 'workspace is required' })
          return
        }
        const dir = engine.workspaceRoot(engine.local(rawWorkspace))
        const pinned = !!body.pinned
        if (!pinned) await engine.rememberWorkspace(dir, {}, undefined, { ifEmpty: false })

        const currentSession = engine.normalizeSessionId(body.sessionId)
        const currentTitle = engine.shortTitle(typeof body.title === 'string' ? body.title : '', 60)
        const currentStatus = body.status === 'completed' || body.status === 'idle' ? 'completed' : 'active'

        const discovered = []
        if (Array.isArray(body.sessions)) {
          for (const item of body.sessions.slice(0, 200)) {
            const sid = engine.normalizeSessionId(item?.id)
            if (!sid) continue
            try {
              if (item.cwd && path.relative(engine.workspaceRoot(engine.local(item.cwd)), dir) !== '') continue
            } catch {
              continue
            }
            discovered.push({
              id: sid,
              title: engine.shortTitle(typeof item.title === 'string' ? item.title : '', 60),
              status: item.status === 'active' || item.status === 'running' ? 'active' : 'completed'
            })
          }
        }

        const data = await engine.operate(dir, {
          action: currentStatus === 'completed' && !discovered.length ? 'stop' : 'collect',
          host: HOST_NAME,
          session: currentSession || undefined,
          title: currentTitle || undefined,
          discovered,
          browser: typeof body.browser === 'string' ? body.browser : undefined
        })
        const wsState = readRecentWorkspaces(engine)
        const filtered = filterHostPayload(data)
        sendJson(res, 200, {
          ok: true,
          host: HOST_NAME,
          structuredContent: { ...filtered, recent: wsState.recent }
        })
        return
      }

      if (reqPath.endsWith('/api/rename-session')) {
        const rawWorkspace = typeof body.workspace === 'string' ? body.workspace.trim() : ''
        if (!rawWorkspace) {
          sendJson(res, 400, { ok: false, error: 'workspace is required' })
          return
        }
        const dir = engine.workspaceRoot(engine.local(rawWorkspace))
        const sessionId = engine.normalizeSessionId(body.sessionId)
        if (!sessionId) {
          sendJson(res, 400, { ok: false, error: 'invalid sessionId' })
          return
        }
        const title = typeof body.title === 'string' ? body.title.trim() : ''
        if (!title || title.length > 180 || /[\r\n]/.test(title)) {
          sendJson(res, 400, { ok: false, error: 'title must be a non-empty single-line string (<= 180 chars)' })
          return
        }
        const controller = ctx
          ? (typeof ctx.get === 'function' ? ctx.get('sessionController') : ctx.sessionController)
          : null
        if (!controller || typeof controller.rename !== 'function') {
          sendJson(res, 503, { ok: false, error: 'sessionController.rename service is unavailable in this DSH runtime' })
          return
        }
        let renamed
        try {
          renamed = await controller.rename({ sessionId, title })
        } catch (err) {
          const msg = err && err.message ? err.message : String(err)
          const status = err && typeof err.status === 'number' ? err.status : 500
          sendJson(res, status, { ok: false, error: msg })
          return
        }
        const finalTitle = (renamed && typeof renamed.title === 'string' && renamed.title.trim())
          ? renamed.title.trim()
          : title
        const seq = renamed ? renamed.seq : undefined

        // Reuse official store collect flow to update sessions[].title without touching nodes[].name.
        let data = await engine.operate(dir, {
          action: 'collect',
          host: HOST_NAME,
          session: sessionId,
          title: finalTitle,
          preserveNodeName: true,
          browser: typeof body.browser === 'string' ? body.browser : undefined
        })
        // Only update tree display name when the user explicitly opted in, via official local edit action.
        if (body.updateTreeName === true && typeof body.nodeId === 'string' && body.nodeId.trim()) {
          data = await engine.operate(dir, {
            action: 'edit',
            host: HOST_NAME,
            id: body.nodeId.trim(),
            name: finalTitle,
            browser: typeof body.browser === 'string' ? body.browser : undefined
          })
        }
        const wsState = readRecentWorkspaces(engine)
        const filtered = filterHostPayload(data)
        sendJson(res, 200, {
          ok: true,
          host: HOST_NAME,
          title: finalTitle,
          seq,
          structuredContent: { ...filtered, recent: wsState.recent }
        })
        return
      }

      if (reqPath.endsWith('/api/action')) {
        const action = body.action
        const isGlobal = action === 'copy' || engine.promptActions.includes(action)
        let dir = ''
        if (!isGlobal) {
          const rawWorkspace = typeof body.workspace === 'string' ? body.workspace.trim() : ''
          if (!rawWorkspace) {
            sendJson(res, 400, { ok: false, error: 'workspace is required' })
            return
          }
          dir = engine.workspaceRoot(engine.local(rawWorkspace))
          const treeFile = path.join(engine.storeDir(dir, HOST_NAME), 'tree.json')
          if (action === 'list' && !engine.safe(treeFile)) {
            const wsState = readRecentWorkspaces(engine)
            sendJson(res, 200, {
              ok: true,
              host: HOST_NAME,
              structuredContent: {
                missing: true,
                root: dir,
                nodes: [],
                selected: '',
                language: body.language || 'zh-CN',
                refreshInterval: 10,
                recent: wsState.recent,
                customPrompts: (await engine.panelAction({ action: 'prompts' }, '', HOST_NAME)).structuredContent?.prompts || []
              }
            })
            return
          }
          if (action === 'refresh' && !body.pinned) {
            await engine.rememberWorkspace(dir, {}, undefined, { ifEmpty: false })
          }
        }

        // Enforce host = deepseek-harness on every panelAction call.
        const safePayload = { ...body, host: HOST_NAME }
        const result = await engine.panelAction(safePayload, dir, HOST_NAME)
        if (result.isError) {
          sendJson(res, 200, {
            ok: false,
            error: result.content?.[0]?.text || 'request failed'
          })
          return
        }
        const wsState = readRecentWorkspaces(engine)
        const sc = filterHostPayload(result.structuredContent)
        sendJson(res, 200, {
          ok: true,
          host: HOST_NAME,
          structuredContent: { ...sc, recent: wsState.recent }
        })
        return
      }

      sendJson(res, 404, { ok: false, error: 'unknown session-tree-panel endpoint' })
    } catch (error) {
      const status = error && typeof error.status === 'number' ? error.status : 500
      sendJson(res, status, { ok: false, error: String(error?.message ?? error) })
    }
  }
}

export function apply(ctx) {
  const handler = createHandler(loadEngine, ctx)

  ctx.effect(
    () => ctx.webServer.register({ kind: 'prefix', path: API_PREFIX, handler }),
    'session-tree-panel: API routes'
  )
}
