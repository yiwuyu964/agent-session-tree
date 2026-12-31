import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {randomUUID} from 'node:crypto'
import {setTimeout as sleep} from 'node:timers/promises'
import {fileURLToPath} from 'node:url'
import {local,safe} from './security.mjs'
import {workspaceRoot as root,directory} from './mode.mjs'
import {fail} from './locale.mjs'

const limit=12
const same=(a,b)=>path.relative(a,b)===''
export function dataDir(event={},env=process.env){
  // Only use the transcript to distinguish the two known host profiles.
  const cli=/[\\/]antigravity-cli[\\/]/i.test(event.transcriptPath||event.artifactDirectoryPath||'')
  if(env.SESSION_TREE_HOST==='codex')return env.SESSION_TREE_DATA||path.join(os.homedir(),'.agent-session-tree','codex-data')
  if(env.SESSION_TREE_HOST==='deepseek-harness')return env.SESSION_TREE_DATA||path.join(os.homedir(),'.agent-session-tree','dsh-data')
  return env.SESSION_TREE_DATA||env.PLUGIN_DATA||
    path.join(os.homedir(),'.gemini',cli?'antigravity-cli':'antigravity','plugin_data','agent-session-tree')
}

function cachePath(event,create=false){
  const dir=local(dataDir(event),false)
  if(create&&!safe(dir)){
    let parent=dir
    while(!safe(parent)&&parent!==path.dirname(parent))parent=path.dirname(parent)
    local(parent)
    fs.mkdirSync(dir,{recursive:true})
  }
  return path.join(local(dir),'workspace.json')
}
function read(file,known,probeOnly=false,scope){
  const stat=safe(file)
  if(!stat||!stat.isFile()||stat.size>65536||stat.nlink!==1)return []
  try{
    const {root:active,recent,manualRoot}=JSON.parse(fs.readFileSync(file,'utf8'))
    const dir=directory(active)
    // The hook already resolved this root. Avoid another Git call and lock.
    if(known&&same(known,dir)&&(!scope||scope===manualRoot))return [dir]
    if(!same(root(dir),dir))return []
    const dirs=[dir]
    if(scope&&manualRoot===scope)dirs.manual=true
    if(probeOnly)return dirs
    for(const entry of Array.isArray(recent)?recent.slice(0,limit):[]){
      try{
        const p=directory(entry)
        if(!dirs.some(x=>same(x,p)))dirs.push(p)
      }catch{} // A removed checkout must not invalidate the active repository.
    }
    dirs.length=Math.min(dirs.length,limit)
    return dirs
  }catch{return []}
}
export async function rememberWorkspace(dir,event,manualRoot,{ifEmpty=false}={}){
  let locked=false,lock,tmp
  try{
    const file=cachePath(event,true)
    const prior=read(file,null,true,manualRoot)
    if(ifEmpty&&prior[0])return true
    if(prior[0]&&same(prior[0],dir)&&(!manualRoot||prior.manual))return true
    lock=file+'.lock'
    for(let i=0;i<80;i++){
      try{fs.mkdirSync(lock);locked=true;break}
      catch(e){if(e.code!=='EEXIST')throw e;await sleep(25)}
    }
    if(!locked)return false
    const previous=read(file,null,false,manualRoot)
    if(ifEmpty&&previous.length)return true
    if(previous.length&&same(previous[0],dir)&&(!manualRoot||previous.manual))return true
    const recent=[dir,...previous.filter(p=>!same(dir,p))].slice(0,limit)
    tmp=file+'.'+randomUUID()
    fs.writeFileSync(tmp,JSON.stringify({root:dir,updatedAt:new Date().toISOString(),recent,manualRoot})+'\n',{flag:'wx',mode:0o600})
    fs.renameSync(tmp,file)
    return true
  }catch{return false}
  finally{
    if(tmp)try{fs.unlinkSync(tmp)}catch{}
    if(locked)try{fs.rmdirSync(lock)}catch{}
  }
}

export function recentCodex(){
  try{return read(cachePath())}catch{return []}
}
export async function resolveWorkspace(server,host,fixed,requested,{manual=false,activate=false,probeOnly=false,listRoots}={}){
  const pin=fixed||process.env.SESSION_TREE_WORKSPACE
  let allowed=pin?[local(pin)]:[]
  if(!pin&&server.server.getClientCapabilities()?.roots){
    const {roots}=await (listRoots?listRoots():server.server.listRoots({},{timeout:3000}))
    for(const x of roots){
      if(!x.uri.startsWith('file:'))continue
      const url=new URL(x.uri)
      if(url.hostname)fail('error.path')
      allowed.push(local(fileURLToPath(url)))
    }
  }
  const codex=host==='codex'&&process.env.SESSION_TREE_HOST==='codex'&&process.env.SESSION_TREE_CLIENT!=='chatgpt'
  const dsh=host==='deepseek-harness'
  const dynamic=(host==='antigravity'||codex||dsh)&&!allowed.length
  const scope=allowed.length===1?allowed[0]:undefined
  let cachedList=[]
  if((host==='antigravity'||codex||dsh)&&!pin){
    try{cachedList=read(cachePath(),null,probeOnly&&!requested,scope)}catch{cachedList=[]}
  }
  if(dynamic)allowed=cachedList
  const cached=dynamic&&allowed.length>0
  const recent=[]
  if(!pin&&!probeOnly)for(const p of codex&&!dynamic?allowed:[...allowed,...cachedList]){
    try{
      const candidate=root(p)
      if(!recent.some(x=>same(x,candidate)))recent.push(candidate)
    }catch{}
  }
  if((host==='antigravity'||dsh)&&!pin&&manual&&requested)return {dir:root(local(requested)),remember:true,scope,recent}
  if(cached&&!requested)return {dir:allowed[0],remember:false,recent}
  if(!allowed.length)allowed=[local(process.cwd())]
  let picked=requested
  if(!picked){
    if(allowed.length===1)picked=cachedList.manual?cachedList[0]:allowed[0]
    else if(cachedList.length){
      const active=cachedList[0]
      picked=allowed.find(p=>{try{return same(root(p),active)}catch{return false}})
      if(!picked&&codex)fail('ui.path')
      picked||=active
    }else if(host==='antigravity'||dsh){
      picked=allowed[0]
    }else{
      fail('ui.path')
    }
  }
  const dir=root(local(picked))
  const trusted=(host==='antigravity'||dsh)&&!pin?[...allowed,...cachedList]:allowed
  // A cached directory must still resolve to itself, never to a new parent.
  if(requested&&!trusted.some(p=>{
    if(!same(p,dir)&&cached)return false
    try{return same(root(p),dir)}catch{return false}
  }))fail('error.path')
  return {dir,remember:dynamic&&activate,recent}
}
