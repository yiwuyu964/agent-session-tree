import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import http from 'node:http'
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {operate} from '../lib/store.mjs'
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'observer-'))
const cwd=path.join(tmp,'中文 工作区'),data=path.join(tmp,'data')
fs.mkdirSync(cwd)
const root=fileURLToPath(new URL('../../',import.meta.url))
const env={...process.env,SESSION_TREE_DATA:data,SESSION_TREE_HOST:'antigravity'}
for(const k of Object.keys(env))if(k.startsWith('ANTIGRAVITY_')||k==='SESSION_TREE_WORKSPACE')delete env[k]
function run(file,input='',vars=env,expected=0){
  return new Promise((resolve,reject)=>{
    const p=spawn(process.execPath,[path.join(root,file)],{cwd,env:vars,windowsHide:true,timeout:22000})
    let out='',err=''
    p.stdout.setEncoding('utf8').on('data',s=>out+=s)
    p.stderr.setEncoding('utf8').on('data',s=>err+=s)
    p.stdin.end(input)
    p.once('error',reject)
    p.on('close',code=>{
      if(code!==expected||file.startsWith('hooks/')&&out!=='{}')reject(Error(JSON.stringify({code,out,err})))
      else resolve(out)
    })
  })
}
const rpc=http.createServer(async(req,res)=>{
  assert.equal(req.url,'/product.v1.ConversationService/ListConversations')
  let raw=''
  for await(const b of req)raw+=b
  const {pageToken,projectId}=JSON.parse(raw),i=Number(pageToken||0)
  if(projectId==='empty')return res.end('{}')
  res.end(JSON.stringify({nextPageToken:projectId==='loop'?'1':i<5?String(i+1):'',
    conversations:[{id:'id'+i,annotations:{title:'remote-'+i}},{id:'foreign',metadata:{projectId:'elsewhere'}}]}))
})
const hook=(type,raw)=>run('hooks/'+type+'.mjs',raw)
const runSync=(projectId,expected=0)=>run('scripts/sync-sessions.mjs','',{...env,ANTIGRAVITY_PROJECT_ID:projectId,ANTIGRAVITY_CSRF_TOKEN:'mock',ANTIGRAVITY_LS_ADDRESS:'127.0.0.1:'+rpc.address().port},expected)
const op=(action,q={})=>operate(cwd,{host:'antigravity',action,...q})
const dir=path.join(cwd,'.agent-session')
const db=()=>JSON.parse(fs.readFileSync(path.join(dir,'tree.json')))
try{
  const types=['workspace','session-start','stop']
  for(const raw of ['','{','null','{}'])await Promise.all(types.map(x=>hook(x,raw)))
  await Promise.all(Array.from({length:12},(_,i)=>hook(types[i%3],JSON.stringify({cwd,conversationId:'id'+i,lastUserInput:'😀'.repeat(60)}))).concat(Array.from({length:5},()=>op('refresh'))))
  assert.equal(db().nodes.length,12)
  assert.equal(new Set(db().nodes.map(x=>x.sessions[0].id)).size,12)
  assert.ok(db().nodes.every(x=>Array.from(x.name).length===48))
  assert.equal(JSON.parse(fs.readFileSync(path.join(data,'workspace.json'))).root,fs.realpathSync.native(cwd))
  assert.ok(!fs.existsSync(path.join(dir,'.lock'))&&!fs.existsSync(path.join(data,'workspace.json.lock')))
  const find=i=>db().nodes.find(x=>x.sessions[0]?.id==='id'+i)
  const folder=await op('folder',{name:'f'})
  await op('move',{id:find(0).id,parent:folder.selected})
  await op('edit',{id:find(0).id,name:'mine'})
  await op('delete',{id:find(1).id})
  await run('scripts/sync-sessions.mjs','',env,1)
  await new Promise(resolve=>rpc.listen(0,'127.0.0.1',resolve))
  assert.equal(JSON.parse(await runSync('empty')).discovered,0)
  await runSync('loop',1)
  assert.equal(JSON.parse(await runSync('project')).discovered,6)
  assert.equal(find(0).parent,folder.selected)
  assert.equal(find(0).name,'mine')
  assert.equal(find(1),undefined)
  const second=path.join(tmp,'import')
  fs.mkdirSync(second)
  const vars={...env,SESSION_TREE_WORKSPACE:second,ANTIGRAVITY_PROJECT_ID:'project',ANTIGRAVITY_CSRF_TOKEN:'mock',ANTIGRAVITY_LS_ADDRESS:'127.0.0.1:'+rpc.address().port}
  await run('scripts/sync-sessions.mjs','',vars)
  const imported=JSON.parse(fs.readFileSync(path.join(second,'.agent-session','tree.json')))
  assert.equal(imported.nodes.length,6)
  for(const n of imported.nodes)assert.ok(fs.readFileSync(path.join(second,'.agent-session',n.id.slice(0,13),'README.md'),'utf8').includes(n.name))
  console.log('PASS 3: exact hook stdout, Unicode, 12 processes + refresh, six pages, empty/error/loop, titles, dismissal')
}finally{rpc.close();fs.rmSync(tmp,{recursive:true,force:true,maxRetries:3})}
