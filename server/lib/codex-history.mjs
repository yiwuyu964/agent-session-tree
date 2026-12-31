import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import path from 'node:path'
import {directory,workspaceRoot,worktreePaths} from './mode.mjs'
import {shortTitle} from './history.mjs'
import {normalizeSessionId} from './security.mjs'
import {threadUrl} from '../../shared/codex-link.mjs'
import {t,fail} from './locale.mjs'

// Start only the documented stdio metadata service on explicit user request.
// No thread/start, resume, message, or turn methods are used.
export async function withServer(callback){
  const exe=process.env.SESSION_TREE_CODEX_EXE||'codex'
  const child=spawn(exe,['app-server','--listen','stdio://'],{windowsHide:true,stdio:['pipe','pipe','ignore']})
  const lines=createInterface({input:child.stdout})
  const pending=new Map()
  let seq=0,ended=false
  function stop(){
    ended=true
    for(const f of pending.values())f({error:true})
    pending.clear()
  }
  child.on('error',stop);child.on('exit',stop);child.stdin.on('error',stop)
  lines.on('line',line=>{
    let msg
    try{msg=JSON.parse(line)}catch{return}
    if(!msg.method)pending.get(msg.id)?.(msg)
  })
  const send=message=>child.stdin.write(JSON.stringify(message)+'\n')
  function call(method,params){
    if(!['initialize','thread/list','hooks/list','mcpServerStatus/list'].includes(method)||ended)fail('error.codexHistory')
    return new Promise((resolve,reject)=>{
      const id=++seq
      const timer=setTimeout(()=>finish({error:true}),20000)
      function finish(msg){
        clearTimeout(timer)
        pending.delete(id)
        if(msg.error)reject(Error(t('error.codexHistory')))
        else resolve(msg.result)
      }
      pending.set(id,finish)
      send({method,id,params})
    })
  }
  try{
    await call('initialize',{clientInfo:{name:'agent_session_tree',title:'Agent Session Tree',version:'2.1.1'}})
    send({method:'initialized',params:{}})
    return await callback(call)
  }finally{lines.close();child.stdin.end();child.kill()}
}

export async function listChats(dir,call){
  const source=directory(dir)
  const workspace=workspaceRoot(source)
  const same=(a,b)=>path.relative(a,b)===''
  const queryRoots=[]
  for(const candidate of [workspace,source,...worktreePaths(workspace)]){
    if(!queryRoots.some(x=>same(x,candidate)))queryRoots.push(candidate)
  }
  const items=new Map()
  for(const qRoot of queryRoots){
    const seen=new Set()
    let cursor=null
    do{
      if(seen.has(cursor)||seen.size>=1000)fail('error.pagination')
      seen.add(cursor)
      const page=await call('thread/list',{cwd:qRoot,limit:100,archived:false,cursor})
      if(!Array.isArray(page?.data))fail('error.codexHistory')
      for(const x of page.data){
        const id=normalizeSessionId(x?.id)
        if(!id||!threadUrl({host:'codex',id}))continue
        try{if(path.relative(workspaceRoot(x.cwd),workspace))continue}catch{continue}
        items.set(id,{id,title:shortTitle(x.name||x.preview||'',80),status:x.status?.type==='active'?'active':'completed'})
      }
      cursor=page.nextCursor
    }while(cursor)
  }
  return [...items.values()]
}

export async function syncCodex(dir,connect=withServer){
  const source=directory(dir)
  const workspace=workspaceRoot(source)
  const discovered=await connect(call=>listChats(source,call))
  const {operate}=await import('./store.mjs')
  const result=await operate(workspace,{action:'collect',host:'codex',discovered})
  return {count:discovered.length,nodes:result.nodes.length}
}
