import fs from 'node:fs'
import path from 'node:path'
import {local,safe} from './security.mjs'
import {fail} from './locale.mjs'

export function directory(p){
  const dir=local(p)
  if(!fs.statSync(dir).isDirectory())fail('error.path')
  return dir
}

// Purely read-only: if a folder is a Git worktree checkout (.git file pointing
// to <main>/.git/worktrees/<name>), map it back to <main> so all worktree chats
// in the same project share one session tree. Never invokes Git.
function mainWorktreeRoot(dir){
  const marker=path.join(dir,'.git')
  const stat=safe(marker)
  if(!stat||!stat.isFile()||stat.size>8192)return dir
  try{
    const pointer=fs.readFileSync(marker,'utf8').trim().match(/^gitdir: (.+)$/)
    if(!pointer)return dir
    if(/^[/\\]{2}/.test(pointer[1]))return dir
    const admin=directory(path.isAbsolute(pointer[1])?pointer[1]:path.resolve(dir,pointer[1]))
    const group=path.dirname(admin),common=path.dirname(group)
    if(path.basename(group)!=='worktrees'||path.basename(common)!=='.git')return dir
    const back=path.join(admin,'gitdir')
    if(!safe(back)?.isFile())return dir
    const target=fs.readFileSync(back,'utf8').trim()
    if(path.relative(path.resolve(admin,target),marker))return dir
    return directory(path.dirname(common))
  }catch{return dir}
}

export function workspaceRoot(p){
  const start=directory(p)
  for(let dir=start;;dir=path.dirname(dir)){
    const marker=safe(path.join(dir,'.git'))
    if(marker){
      if(!marker.isFile()||marker.size>8192)return start
      const main=mainWorktreeRoot(dir)
      return main===dir?start:main
    }
    if(dir===path.dirname(dir))return start
  }
}

// Purely read-only: enumerate verified reciprocal Git worktrees belonging to mainDir.
export function worktreePaths(p){
  const main=workspaceRoot(p)
  const out=[main]
  const same=(a,b)=>path.relative(a,b)===''
  try{
    const gitDir=path.join(main,'.git')
    if(!safe(gitDir)?.isDirectory())return out
    const wtRoot=path.join(gitDir,'worktrees')
    if(!safe(wtRoot)?.isDirectory())return out
    for(const entry of fs.readdirSync(wtRoot)){
      try{
        const admin=path.join(wtRoot,entry)
        if(!safe(admin)?.isDirectory())continue
        const back=path.join(admin,'gitdir')
        const st=safe(back)
        if(!st?.isFile()||st.size>8192)continue
        const raw=fs.readFileSync(back,'utf8').trim()
        if(!raw||/^[/\\]{2}/.test(raw))continue
        const markerPath=path.isAbsolute(raw)?raw:path.resolve(admin,raw)
        const wtDir=directory(path.dirname(markerPath))
        if(same(mainWorktreeRoot(wtDir),main)&&!out.some(x=>same(x,wtDir)))out.push(wtDir)
      }catch{}
    }
  }catch{}
  return out
}
