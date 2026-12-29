import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {randomUUID} from 'node:crypto'
import {operate} from '../lib/store.mjs'
const root=fs.mkdtempSync(path.join(os.tmpdir(),'ast1-'))
const dir=path.join(root,'.agent-session'),file=path.join(dir,'tree.json')
const read=()=>JSON.parse(fs.readFileSync(file))
const run=(action,q={})=>operate(root,{host:'antigravity',action,...q})
const move=(id,parent='')=>run('move',{id,parent})
try{
  const id=randomUUID(),old={id,parent:'',kind:'branch',name:'legacy',branch:'b',base:'main',fork:'abc',path:'original',sessions:[{conversationId:'old',title:'title'}]}
  const loc=path.join(dir,id.slice(0,13))
  fs.mkdirSync(loc,{recursive:true})
  const tail='<!-- session-tree:notes -->\r\n🚩 中文\r\n<!-- session-tree:notes -->\nend'
  fs.writeFileSync(path.join(loc,'README.md'),'old\n'+tail)
  fs.writeFileSync(file,JSON.stringify({version:1,nodes:[old]}))
  await run('list')
  const folder=async(name,id)=>(await run('folder',{id,name})).selected
  const a=await folder('a'),b=await folder('b',a),c=await folder('c',b),d=await folder('d')
  await assert.rejects(move(a,a))
  await assert.rejects(move(a,c))
  await assert.rejects(move(a,id))
  await assert.rejects(run('delete',{id:a}))
  const conflict=path.join(dir,d.slice(0,13),id.slice(0,13))
  fs.mkdirSync(conflict)
  await assert.rejects(move(id,d))
  assert.ok(fs.existsSync(loc))
  await move(id,c)
  assert.ok(!fs.existsSync(loc))
  await move(a,d)
  await move(a)
  await run('edit',{id,name:'new'})
  await run('language',{language:'en-US'})
  await run('refresh')
  const r=await move(id)
  assert.ok(r.readme.endsWith(tail))
  assert.equal(fs.readFileSync(path.join(loc,'README.md'),'utf8'),r.readme)
  const legacy=read().nodes.find(n=>n.id===id)
  for(const k of ['branch','base','fork','path','kind'])assert.equal(legacy[k],old[k])
  assert.equal(legacy.sessions[0].conversationId,'old')
  const s=(await run('attach',{session:'demo'})).selected
  await move(s,c)
  await run('collect',{session:'demo',title:'later'})
  assert.equal(read().nodes.find(n=>n.id===s).parent,c)
  await move(s)
  await run('delete',{id:s})
  await run('stop',{session:'demo'})
  assert.ok(read().dismissed.includes('antigravity:demo'))
  assert.ok(!read().nodes.some(n=>n.sessions.some(s=>s.id==='demo')))
  await run('attach',{id:b,session:'demo'})
  assert.deepEqual(read().dismissed,[])
  console.log('PASS 1: nested moves, old folder removed, notes, collision, legacy fields, dismissal')
}finally{fs.rmSync(root,{recursive:true,force:true})}
