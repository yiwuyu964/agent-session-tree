import fs from 'node:fs'
import path from 'node:path'
import {randomUUID,createHash} from 'node:crypto'
import {setTimeout as sleep} from 'node:timers/promises'
import {z} from 'zod'
import {dataDir} from './workspace.mjs'
import {safe,local} from './security.mjs'
import {fail} from './locale.mjs'

const limit=50,maxBytes=1024*1024
const item=z.object({
  id:z.string().min(1).max(240),
  label:z.string().min(1).max(80).regex(/^[^\r\n]+$/),
  text:z.string().min(1).max(3000),
  category:z.string().max(60).optional(),favorite:z.boolean().optional()
}).strict()
function validate(list){
  if(!Array.isArray(list)||list.some(p=>!item.safeParse(p).success||!p.label.trim()||!p.text.trim()||!p.id.trim())||
     new Set(list.map(p=>p.id)).size!==list.length)fail('error.promptData')
  if(list.length>limit)fail('error.promptLimit')
  return list
}
function filePath(create){
  const dir=local(dataDir(),false)
  if(!safe(dir)){
    if(!create)return
    let parent=path.dirname(dir)
    while(!safe(parent)&&parent!==path.dirname(parent))parent=path.dirname(parent)
    local(parent)
    fs.mkdirSync(dir,{recursive:true})
  }
  return path.join(local(dir),'prompts.json')
}
function raw(file){
  const st=file&&safe(file)
  if(!st)return
  if(!st.isFile()||st.nlink!==1||st.size>maxBytes)fail('error.promptData')
  return fs.readFileSync(file)
}
function decode(bytes){
  if(!bytes)return []
  let value
  try{value=JSON.parse(new TextDecoder('utf8',{fatal:true}).decode(bytes))}catch{fail('error.promptData')}
  return validate(value)
}
function snapshot(prompts){
  return {prompts,promptRevision:createHash('sha256').update(JSON.stringify(prompts)).digest('hex')}
}
export function promptSnapshot(){return snapshot(decode(raw(filePath(false))))}
function replace(file,bytes){
  safe(file)
  const tmp=file+'.'+randomUUID()
  try{
    fs.writeFileSync(tmp,bytes,{mode:0o600,flag:'wx'})
    fs.renameSync(tmp,file)
  }finally{try{fs.unlinkSync(tmp)}catch{}}
}
export async function changePrompts(q){
  const file=filePath(true),lock=file+'.lock',backup=file+'.bak'
  for(let i=0;;i++){
    try{fs.mkdirSync(lock);break}catch(e){
      if(e.code!=='EEXIST'||i>=150)fail('error.busy')
      await sleep(20)
    }
  }
  try{
    const bytes=q.action==='restorePrompts'?undefined:raw(file)
    let list
    if(q.action==='restorePrompts'){
      if(!q.confirm||!raw(backup))fail('error.input')
      list=decode(raw(backup))
      const st=safe(file)
      if(st){
        if(!st.isFile()||st.nlink!==1)fail('error.promptData')
        if(q.promptRevision){
          let current
          try{current=snapshot(decode(raw(file)))}catch{}
          if(current&&current.promptRevision!==q.promptRevision)fail('error.promptConflict')
        }
        fs.copyFileSync(file,file+'.before-restore-'+randomUUID(),fs.constants.COPYFILE_EXCL)
      }
    }else{
      list=decode(bytes)
      if(q.promptRevision&&snapshot(list).promptRevision!==q.promptRevision)fail('error.promptConflict')
      const index=list.findIndex(p=>p.id===q.id)
      if(q.action==='addPrompt')list.push({id:randomUUID(),label:q.name?.trim(),text:q.text?.trim(),category:q.category?.trim(),favorite:q.favorite})
      else if(q.action==='importPrompts'){
        for(const p of validate(q.items)){
          const existing=list.find(x=>x.id===p.id)
          if(existing){
            if(['label','text','category','favorite'].some(k=>existing[k]!==p[k]))fail('error.promptConflict')
          }else list.push(p)
        }
      }else{
        if(index<0)fail('error.promptConflict')
        const current=list[index]
        if(q.action==='deletePrompt')list.splice(index,1)
        else if(q.action==='editPrompt')Object.assign(current,{label:q.name?.trim(),text:q.text?.trim(),category:q.category?.trim(),favorite:q.favorite??current.favorite})
        else if(q.action==='movePrompt'&&Number.isInteger(q.position)&&q.position>=0&&q.position<list.length){
          list.splice(index,1);list.splice(q.position,0,current)
        }else fail('error.input')
      }
    }
    const next=Buffer.from(JSON.stringify(validate(list),null,2)+'\n')
    if(next.length>maxBytes)fail('error.promptLimit')
    if(!bytes?.equals(next)){
      if(bytes&&q.action!=='restorePrompts')replace(backup,bytes)
      replace(file,next)
    }
    return snapshot(list)
  }finally{fs.rmdirSync(lock)}
}
