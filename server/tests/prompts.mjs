import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {spawn} from 'node:child_process'
import {panelAction} from '../lib/panel.mjs'
const env=process.env.SESSION_TREE_DATA
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ast-prompt-'))
process.env.SESSION_TREE_DATA=dir
const file=path.join(dir,'prompts.json')
const run=async(action,params={},deny=false)=>{
  const r=await panelAction({action,...params},dir,'generic')
  assert.equal(!!r.isError,deny,action+': '+r.content[0].text)
  return r.structuredContent
}
try{
  const row={name:'标题',text:'测试'}
  const large=Array.from({length:50},(_,i)=>({id:String(i),label:String(i),text:'文'.repeat(3000)}))
  fs.writeFileSync(file,JSON.stringify(large))
  const first=await run('prompts')
  assert.equal(first.prompts.length,50)
  await run('addPrompt',row,true)
  await run('deletePrompt',{id:'1'})
  await run('editPrompt',{...row,id:'0',promptRevision:first.promptRevision},true)
  const edited=await run('editPrompt',{...row,id:'0',category:'分类',favorite:true})
  assert.equal(edited.prompts[0].category,'分类')
  await run('movePrompt',{id:'0',position:1})
  assert.equal((await run('prompts')).prompts[1].id,'0')
  const bak=fs.readFileSync(file+'.bak','utf8')
  for(const value of ['{', '[{}]', 'null','x'.repeat(1048577)]){
    fs.writeFileSync(file,value)
    await run('addPrompt',row,true)
    await run('deletePrompt',{id:'x'},true)
    assert.equal(fs.readFileSync(file,'utf8'),value)
  }
  await run('restorePrompts',{confirm:true})
  assert.deepEqual((await run('prompts')).prompts,JSON.parse(bak))
  fs.writeFileSync(file,'[]')
  const items=[large[0]]
  await run('importPrompts',{items});await run('importPrompts',{items})
  await run('importPrompts',{items:[{...large[0],text:'conflict'}]},true)
  await Promise.all(Array.from({length:8},(_,i)=>new Promise((resolve,reject)=>{
    const code="import {changePrompts} from '"+new URL('../lib/prompts.mjs',import.meta.url).href+"';await changePrompts({action:'addPrompt',name:'p"+i+"',text:'text'})"
    const p=spawn(process.execPath,['--input-type=module','-e',code],{windowsHide:true,stdio:'inherit'})
    p.on('error',reject);p.on('close',n=>n?reject(Error(String(n))):resolve())
  })))
  assert.equal((await run('prompts')).prompts.length,9)
  assert.ok(!fs.existsSync(file+'.lock'))
  console.log('PASS prompts: 450 KB, limit, corruption, backup, restore, concurrency x8, revisions, import, edit, reorder')
}finally{
  if(env===undefined)delete process.env.SESSION_TREE_DATA
  else process.env.SESSION_TREE_DATA=env
  fs.rmSync(dir,{recursive:true,force:true})
}
