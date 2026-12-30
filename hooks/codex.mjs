import {workspaceRoot} from '../server/lib/mode.mjs'
import {rememberWorkspace} from '../server/lib/workspace.mjs'
import {operate} from '../server/lib/store.mjs'
import {shortTitle} from '../server/lib/history.mjs'
import {normalizeSessionId} from '../server/lib/security.mjs'
import {threadUrl} from '../shared/codex-link.mjs'

// Codex user hooks do not inherit the MCP server's env block.
process.env.SESSION_TREE_HOST='codex'
async function observe(){
  let raw=''
  process.stdin.setEncoding('utf8')
  for await(const part of process.stdin)raw+=part
  const e=JSON.parse(raw.replace(/^\uFEFF/,''))
  const event=e.hook_event_name
  if(!['SessionStart','UserPromptSubmit','PreToolUse','Stop'].includes(event))return
  const session=normalizeSessionId(e.session_id||e.thread_id)
  if(!threadUrl({host:'codex',id:session}))return
  const dir=workspaceRoot(e.cwd)
  const background=event==='Stop'
  await rememberWorkspace(dir,{},undefined,{ifEmpty:background})
  if(event==='PreToolUse')return
  const title=event==='UserPromptSubmit'?shortTitle(e.prompt):undefined
  await operate(dir,{host:'codex',action:event==='Stop'?'stop':'collect',session,title})
}
try{await observe()}catch{}finally{process.stdout.write('{}')}
