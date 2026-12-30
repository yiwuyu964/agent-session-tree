import {adapter,detectHost} from '../server/lib/adapters/index.mjs'
import {t} from '../server/lib/locale.mjs'
import {local,normalizeSessionId} from '../server/lib/security.mjs'
import {workspaceRoot as root} from '../server/lib/mode.mjs'
import {rememberWorkspace} from '../server/lib/workspace.mjs'
import {shortTitle,history} from '../server/lib/history.mjs'

async function sync(e,{ifEmpty=false}={}){
  // Prefer host project workspacePaths over a conversation's transient cwd subfolder.
  const paths=Array.isArray(e.workspacePaths)?e.workspacePaths:[]
  for(const candidate of new Set([...paths,e.cwd])){
    if(!candidate)continue
    let cwd,dir
    try{cwd=local(candidate);dir=root(cwd)}catch{continue}
    if(!process.env.SESSION_TREE_WORKSPACE&&!await rememberWorkspace(dir,e,undefined,{ifEmpty}))
      console.error(t('error.workspaceCache'))
    return dir
  }
}

// Purely read-only observer: never injects prompts or modifies AI/Git state.
export async function run(action,name='antigravity'){
  try{
    let raw=''
    process.stdin.setEncoding('utf8')
    if(!process.stdin.isTTY)for await(const part of process.stdin)raw+=part
    const e=JSON.parse(raw.replace(/^\uFEFF/,'').trim()||'{}')
    if(!e||typeof e!=='object'||Array.isArray(e))throw Error()
    const host=adapter(name==='auto'?detectHost('',e):name)
    const event=host.parseHookEvent(e)
    action=action||event.action
    const hookName=e.hookEventName||e.hook_event_name||''
    const background=action==='stop'||hookName==='Stop'||hookName==='PreToolUse'
    const workspace=host.name==='antigravity'?await sync(e,{ifEmpty:background}):event.cwd
    if(workspace&&['start','sync','stop'].includes(action)){
      const cwd=local(workspace)
      const {operate}=await import('../server/lib/store.mjs')
      const session=normalizeSessionId(event.session)
      const title=shortTitle(e.lastUserInput||e.prompt||'')
      const discovered=host.name==='antigravity'&&action!=='sync'?await history({preview:true}).catch(()=>[]):[]
      if(session||discovered.length){
        await operate(cwd,{
          action:action==='stop'?'stop':'collect',
          host:host.name,
          session,
          title,
          discovered
        })
      }
    }
  }catch(e){console.error('[session-tree]',e.key?t(e.key):t('error.request'))}
  process.stdout.write('{}')
}
