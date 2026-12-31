import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {randomUUID} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {listChats} from '../lib/codex-history.mjs'
import {listen} from '../web.mjs'
const tmp=fs.mkdtempSync(path.join(fs.realpathSync.native(os.tmpdir()),'ast-codex-'))
const a=path.join(tmp,'项目 A'),b=path.join(tmp,'project B')
const previous={...process.env}
const id=randomUUID(),idB=randomUUID()
const events=[]
let server
try{
  fs.mkdirSync(a);fs.mkdirSync(b)
  delete process.env.SESSION_TREE_WORKSPACE
  process.env.SESSION_TREE_DATA=path.join(tmp,'isolated')
  process.env.SESSION_TREE_HOST='codex'
  const hook=(event,cwd,session_id,extra={})=>{
    const input=JSON.stringify({cwd,session_id,hook_event_name:event,...extra})
    assert.equal(execFileSync(process.execPath,[fileURLToPath(new URL('../../hooks/codex.mjs',import.meta.url))],{cwd,input,encoding:'utf8'}),'{}')
  }
  const rows=await listChats(a,async(method,params)=>{
    assert.equal(method,'thread/list');assert.equal(params.cwd,a)
    return params.cursor?{data:[{id:idB,cwd:b},{id,cwd:a,name:'Title'}]}:{data:[{id,cwd:a}],nextCursor:'next'}
  })
  assert.deepEqual(rows.map(x=>x.id),[id])
  const panel=await listen(a,0,url=>events.push(url),undefined,true)
  server=panel.server
  const post=async q=>fetch(panel.url+'/action',{method:'POST',headers:{origin:panel.url,authorization:'Bearer '+panel.token,'content-type':'application/json'},body:JSON.stringify(q)})
  const call=async q=>(await (await post(q)).json()).structuredContent
  hook('SessionStart',a,id)
  hook('UserPromptSubmit',a,id,{prompt:'中文测试'})
  const item=(await call({action:'list'})).nodes[0]
  assert.ok(fs.existsSync(path.join(a,'.agent-session','hosts','codex','tree.json')))
  assert.ok(!fs.existsSync(path.join(a,'.agent-session','tree.json')))
  assert.equal(item.name,'中文测试')
  assert.equal((await post({action:'list',workspace:b})).status,403)
  hook('PreToolUse',b,idB,{tool_input:{cwd:a}})
  hook('Stop',a,id)
  assert.equal((await call({action:'capabilities'})).workspace,b)
  assert.equal((await call({workspace:a,action:'list'})).nodes[0].sessions[0].statusCode,'completed')
  const jump={workspace:a,action:'openCodexThread',id:item.id,session:id}
  assert.equal((await post({...jump,session:idB})).status,403)
  assert.equal((await post(jump)).status,200)
  assert.deepEqual(events,['codex://threads/'+id])
  console.log('PASS Codex: four hook payloads, workspace follow, late stop, history filtering, jump authorization')
}finally{
  if(server){server.close();server.closeAllConnections()}
  for(const k of Object.keys(process.env))if(!(k in previous))delete process.env[k]
  Object.assign(process.env,previous)
  fs.rmSync(tmp,{recursive:true,force:true})
}
