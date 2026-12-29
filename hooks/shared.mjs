import path from 'node:path'
import {operate} from '../server/lib/store.mjs'
import {probe,current,trees,ref} from '../server/lib/git.mjs'

export function detect(cwd,command){
  const match=command.match(/(?:^|[;&|\r\n])\s*git(?:\.exe)?\s+(checkout\s+-b|switch\s+-c|worktree\s+add)\s+([^;&|\r\n]+)/i)
  if(!match)return
  const words=(match[2].match(/"[^"]*"|'[^']*'|[^\s]+/g)||[]).map(x=>x.replace(/^["']|["']$/g,''))
  let [branch,base]=words
  if(match[1].startsWith('worktree')){
    const index=words.indexOf('-b')
    if(index>=0){branch=words[index+1];words.splice(index,2)}
    const [target,start]=words.filter(w=>!w.startsWith('-'))
    if(!target)return
    const entry=trees(cwd).find(t=>t.path.toLowerCase()===path.resolve(cwd,target).toLowerCase())
    if(!entry?.branch||(index>=0&&branch!==entry.branch))return
    branch=entry.branch
    base=index>=0&&start?start:current(cwd)
  }else{
    if(!branch||current(cwd)!==branch)return
    if(!base||base==='HEAD')base=probe(cwd,'reflog','-1','--format=%gs','HEAD').match(/moving from (.+) to /)?.[1]
  }
  if(!base||base==='HEAD')base=current(cwd)
  if(base===branch||!probe(cwd,'rev-parse','--verify',ref(base)))base='?'
  return {branch,base,name:branch}
}

import {adapter,detectHost} from '../server/lib/adapters/index.mjs'
import {locale,t} from '../server/lib/locale.mjs'
import {local} from '../server/lib/security.mjs'
export async function run(action,name='antigravity'){
  let output={}
  try{
    let raw=''
    process.stdin.setEncoding('utf8')
    if(!process.stdin.isTTY)for await(const part of process.stdin)raw+=part
    const e=JSON.parse(raw.replace(/^\uFEFF/,'').trim()||'{}')
    const host=adapter(name==='auto'?detectHost('',e):name)
    const event=host.parseHookEvent(e)
    action=action||event.action
    if(event.cwd&&['start','external','stop'].includes(action)){
      const cwd=local(event.cwd)
      const q={action,host:host.name,session:event.session}
      if(action==='external'){
        const detected=event.success&&event.command&&detect(cwd,event.command)
        if(detected)await operate(cwd,{...q,...detected})
      }else{
        const data=await operate(cwd,q)
        if(action==='start')output=host.formatHookResponse(locale.run(data.language,()=>t('hook.warning'))+'\n'+data.readme.slice(0,12000))
      }
    }
  }catch(e){console.error('[session-tree]',e.message)}
  process.stdout.write(JSON.stringify(output))
}
