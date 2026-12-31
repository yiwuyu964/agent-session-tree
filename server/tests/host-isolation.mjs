import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {randomUUID} from 'node:crypto'
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {operate,storeDir} from '../lib/store.mjs'
import {syncCodex} from '../lib/codex-history.mjs'
import {panelAction} from '../lib/panel.mjs'
import {execute} from '../lib/core.mjs'
import {listen} from '../web.mjs'
import {adapter,detectHost} from '../lib/adapters/index.mjs'

const base=fs.realpathSync.native(os.tmpdir())
const tmp=fs.mkdtempSync(path.join(base,'ast-host-'))
const project=path.join(tmp,'同一 工作区'),plugin=fileURLToPath(new URL('../../',import.meta.url))
const ag='antigravity',ds='deepseek-harness',platforms=[ag,ds,'codex','claude','generic']
const home=h=>storeDir(project,h)
const read=p=>fs.readFileSync(p,'utf8')
const index=h=>JSON.parse(read(path.join(home(h),'tree.json')))
const op=(host,action,args={})=>operate(project,{action,...args,host})
const clients=[]
function env(host){
  const result={...process.env,SESSION_TREE_HOST:host,SESSION_TREE_WORKSPACE:project,SESSION_TREE_DATA:path.join(tmp,host)}
  for(const key of Object.keys(result))if(/^ANTIGRAVITY_|^CODEX_THREAD_ID$/i.test(key))delete result[key]
  return result
}
async function connect(host){
  const client=new Client({name:'fixture',version:'1'})
  clients.push(client)
  await client.connect(new StdioClientTransport({cwd:plugin,command:process.execPath,args:[path.join(plugin,'server/index.mjs')],env:env(host)}))
  return async(name,args={},deny=false)=>{
    const result=await client.callTool({name:'session_tree_'+name,arguments:args})
    assert.equal(!!result.isError,deny,JSON.stringify(result.content).slice(0,200))
    return result.structuredContent
  }
}
function hook(host,id){
  const file=host===ag?'hooks/session-start.mjs':'hosts/deepseek-harness/hook.mjs'
  return new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,[path.join(plugin,file)],{env:env(host),cwd:plugin,windowsHide:true,timeout:20000})
    let out='',err=''
    child.stdout.on('data',x=>out+=x)
    child.stderr.on('data',x=>err+=x)
    child.on('error',reject)
    child.on('close',code=>code===0&&out==='{}'&&!err?resolve():reject(Error(JSON.stringify({code,out,err}))))
    child.stdin.end(JSON.stringify({cwd:project,event:'SessionStart',conversationId:id,lastUserInput:host+' hook'}))
  })
}
function snapshot(h){
  const files=['tree.json','config.json','README.md']
  for(const n of index(h).nodes)files.push(path.join(n.id.slice(0,13),'README.md'))
  return files.map(f=>{
    const p=path.join(home(h),f)
    return [read(p),fs.statSync(p,{bigint:true}).mtimeNs]
  })
}
let server
try{
  fs.mkdirSync(project)
  assert.equal(detectHost('dsh',{}, {CODEX_THREAD_ID:'foreign'}),ds)
  assert.equal(adapter(ds).parseHookEvent({}, {ANTIGRAVITY_CONVERSATION_ID:'foreign'}).session,undefined)
  const shared=randomUUID()
  for(const invalid of ['../evil','..','hosts/codex','codex\\..','__proto__','',null,123]){
    assert.throws(()=>storeDir(project,invalid))
    await assert.rejects(op(invalid,'list'))
  }
  assert.deepEqual(fs.readdirSync(project),[])
  const [agCall,dsCall]=await Promise.all([connect(ag),connect(ds)])
  await Promise.all([hook(ag,'a-auto'),hook(ds,'d-auto'),
    agCall('create_folder',{name:'ag-category',host:ds}),dsCall('create_folder',{name:'ds-category',host:ag})])
  for(const [host,mine,other] of [[ag,'a-auto','d-auto'],[ds,'d-auto','a-auto']]){
    const nodes=index(host).nodes
    assert.equal(nodes.length,2)
    assert.ok(nodes.some(x=>x.sessions.some(s=>s.id===mine&&s.host===host)))
    assert.ok(!JSON.stringify(nodes).includes(other))
  }
  assert.equal(read(path.join(home(ag),'.gitignore')),'*\n')
  const rows={}
  for(const h of platforms){
    assert.equal(home(h),path.join(project,'.agent-session',...(h===ag?[]:['hosts',h])))
    const folder=await op(h,'folder',{name:h+'-folder'})
    const item=await op(h,'attach',{title:h+'-secret',session:shared})
    rows[h]={folder:folder.selected,id:item.selected}
    assert.equal(path.resolve(project,item.doc),path.join(home(h),item.selected.slice(0,13),'README.md'))
    assert.ok(index(h).nodes.every(n=>n.sessions.every(s=>s.host===h)))
    assert.equal(fs.existsSync(path.join(home(h),'.lock')),false)
    assert.ok(fs.existsSync(path.join(home(h),'config.json')))
    if(h!==ag)assert.equal(fs.existsSync(path.join(home(h),'.gitignore')),false)
  }
  const snapshots=new Map(platforms.filter(h=>h!==ds).map(h=>[h,snapshot(h)]))
  const lock=path.join(home(ag),'.lock')
  fs.mkdirSync(lock)
  try{
    await Promise.all([hook(ds,'d-locked'),dsCall('list')])
    assert.ok(index(ds).nodes.some(x=>x.sessions.some(s=>s.id==='d-locked')))
    assert.ok(fs.existsSync(lock))
  }finally{fs.rmdirSync(lock)}
  for(const name of ['list','refresh']){
    const r=await dsCall(name,{host:ag})
    assert.match(JSON.stringify(r),/deepseek-harness-secret/)
    assert.doesNotMatch(JSON.stringify(r),/antigravity-secret|codex-secret/)
  }
  await dsCall('get',{id:rows[ag].id},true)
  await dsCall('list',{host:'../evil'},true)
  const id=rows[ds].id
  const selected=await dsCall('action',{action:'select',id,host:ag})
  const old=path.resolve(project,selected.doc)
  const tail='备注 DSH 🧪\r\n<!-- session-tree:notes -->\nend'
  fs.appendFileSync(old,tail)
  for(const query of ['antigravity-secret','codex-secret']){
    assert.deepEqual((await dsCall('action',{action:'search',query,host:ag})).matches,[])
  }
  assert.deepEqual((await dsCall('action',{action:'search',query:'备注 DSH',host:ag})).matches,[id])
  const moved=await dsCall('move',{id,parent:rows[ds].folder})
  assert.ok(!fs.existsSync(old)&&moved.readme.endsWith(tail))
  await dsCall('set_language',{language:'en-US'})
  await dsCall('action',{action:'interval',interval:30,host:'codex'})
  assert.deepEqual(JSON.parse(read(path.join(home(ds),'config.json'))),{language:'en-US',refreshInterval:30})
  assert.ok((await dsCall('get',{id})).readme.endsWith(tail))
  await dsCall('remove',{id})
  for(const [h,prev] of snapshots)assert.deepEqual(snapshot(h),prev)
  assert.ok((await execute({action:'list',host:ds},project,ag)).structuredContent.nodes.some(n=>n.id===rows[ag].id))
  assert.deepEqual((await panelAction({action:'search',query:'codex-secret',host:'codex'},project,ag)).structuredContent.matches,[])
  for(const h of [ag,'codex']){
    await op(h,'delete',{id:rows[h].id})
    await op(h,'collect',{session:shared})
    assert.ok(index(h).dismissed.includes(h+':'+shared))
    assert.ok(!index(h).nodes.some(n=>n.sessions.some(s=>s.id===shared)))
  }
  await op(ag,'attach',{session:shared})
  assert.ok(index('codex').dismissed.includes('codex:'+shared))
  await op('codex','attach',{session:shared})
  assert.equal(index('codex').dismissed.length,0)
  const chat=randomUUID()
  await syncCodex(project,run=>run(async(method,params)=>{
    assert.equal(method,'thread/list')
    return {data:[{cwd:params.cwd,id:chat,name:'Codex history'}]}
  }))
  const node=index('codex').nodes.find(n=>n.sessions.some(s=>s.id===chat))
  assert.ok(node)
  assert.ok(!JSON.stringify(index(ag)).includes(chat))
  const events=[]
  const panel=await listen(project,0,url=>events.push(url))
  server=panel.server
  const post=q=>fetch(panel.url+'/action',{method:'POST',headers:{origin:panel.url,authorization:'Bearer '+panel.token,'content-type':'application/json'},body:JSON.stringify(q)})
  const jump={action:'openCodexThread',host:ag,session:chat,id:node.id}
  assert.equal((await post({...jump,id:rows[ag].id})).status,403)
  assert.equal((await post(jump)).status,200)
  assert.deepEqual(events,['codex://threads/'+chat])
  const oldDb=index(ag),legacy=randomUUID()
  const legacyRow={id:legacy,parent:'',name:'hidden-old-codex',kind:'session',sessions:[{host:'codex',id:'foreign'}]}
  oldDb.nodes.push(legacyRow)
  const mixed=oldDb.nodes.find(x=>x.sessions.length)
  mixed.sessions.push({host:'claude',id:'hidden-old-claude',title:'hidden-old-claude'})
  oldDb.selected=legacy
  fs.writeFileSync(path.join(home(ag),'tree.json'),JSON.stringify(oldDb))
  fs.appendFileSync(path.join(home(ag),'README.md'),'\r\nAG notes')
  const filtered=await op(ag,'list')
  assert.doesNotMatch(JSON.stringify(filtered),/hidden-old-codex/)
  assert.doesNotMatch(JSON.stringify(filtered),/hidden-old-claude/)
  assert.ok(filtered.readme.endsWith('AG notes'))
  assert.deepEqual(index(ag).nodes.find(x=>x.id===legacy),legacyRow)
  assert.ok(index(ag).nodes.find(x=>x.id===mixed.id).sessions.some(s=>s.id==='hidden-old-claude'))
  await assert.rejects(op(ag,'select',{id:legacy}))
  const v1=index(ds)
  v1.version=1
  fs.writeFileSync(path.join(home(ds),'tree.json'),JSON.stringify(v1))
  await op(ds,'list')
  const backups=path.join(home(ds),'backups')
  const backup=path.join(backups,fs.readdirSync(backups)[0],'tree.json')
  assert.deepEqual(JSON.parse(read(backup)),v1)
  assert.ok(!fs.existsSync(path.join(home(ag),'backups')))
  console.log('PASS host isolation: five namespaces, same ID, independent locks, hooks/MCP, notes, history, jump and legacy filtering')
}finally{
  for(const c of clients)await c.close()
  if(server){server.close();server.closeAllConnections()}
  if(path.dirname(tmp)===base&&path.basename(tmp).startsWith('ast-host-'))fs.rmSync(tmp,{recursive:true,force:true,maxRetries:4})
}
