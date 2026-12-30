import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {ListRootsRequestSchema} from '@modelcontextprotocol/sdk/types.js'
import {workspaceRoot} from '../lib/mode.mjs'
import {dataDir} from '../lib/workspace.mjs'

const base=fs.realpathSync.native(os.tmpdir())
const tmp=fs.mkdtempSync(path.join(base,'ast-follow-'))
const home=fileURLToPath(new URL('../../',import.meta.url))
const data=path.join(tmp,'data'),cache=path.join(data,'workspace.json')
const read=()=>JSON.parse(fs.readFileSync(cache,'utf8'))
const env={...process.env,SESSION_TREE_HOST:'antigravity',SESSION_TREE_DISABLE_CLI:'1',SESSION_TREE_DATA:data,HOME:tmp,USERPROFILE:tmp}
for(const k of Object.keys(env))if(/^(ANTIGRAVITY_|PLUGIN_DATA$|SESSION_TREE_WORKSPACE$|GIT_)/i.test(k))delete env[k]
function repo(name){
  const dir=path.join(tmp,name)
  fs.mkdirSync(dir)
  return dir
}
function hook(name,cwd,vars=env,extra={}){
  return JSON.parse(execFileSync(process.execPath,[path.join(home,'hooks',name+'.mjs')],{
    cwd:tmp,env:vars,encoding:'utf8',input:JSON.stringify({cwd,conversationId:'fixture',...extra})}))
}
async function client(options,check){
  const c=new Client({name:'test',version:'1'},{capabilities:options.roots?{roots:{listChanged:true}}:{}})
  if(options.roots)c.setRequestHandler(ListRootsRequestSchema,async()=>{
    options.onList?.()
    return {roots:options.roots.map(p=>({uri:pathToFileURL(p).href}))}
  })
  const transport=new StdioClientTransport({command:process.execPath,args:[path.join(home,'server/index.mjs')],cwd:options.cwd||tmp,env:{...env,...options.env}})
  const call=async(name,args={},deny=false)=>{
    const r=await c.callTool({name:name==='open'?'open_session_tree':'session_tree_'+name,arguments:args})
    assert.equal(!!r.isError,deny,name+' '+r.content[0].text.slice(0,160))
    return r.structuredContent
  }
  try{await c.connect(transport);await check(call,c)}finally{await c.close()}
}
try{
  const a=repo('会话管理'),b=repo('chaox'),c=repo('新建文件夹 (2)'),d=repo('manual'),bad=repo('other')
  const sub=path.join(b,'SessionTreeLab')
  fs.mkdirSync(sub)
  hook('workspace',sub,env,{workspacePaths:[b]})
  assert.equal(read().root,b)
  assert.ok(!fs.existsSync(path.join(sub,'.agent-session')))
  const live={roots:[a,c,b]}
  await client(live,async(call,client)=>{
    for(const name of ['open','list','action']){
      const res=await call(name,name==='action'?{action:'capabilities'}:{})
      assert.equal(res.workspace||res.root,b)
    }
    const view=await call('action',{action:'refresh'})
    assert.equal(view.root,b)
    assert.deepEqual(new Set(view.recent),new Set([a,b,c]))
    await call('action',{action:'refresh',workspace:d})
    const f=await call('action',{action:'folder',workspace:d,name:'folder'})
    const s=await call('action',{action:'attach',workspace:d,session:'manual'})
    await call('action',{action:'move',id:s.selected,parent:f.selected,workspace:d})
    const doc=path.join(d,'.agent-session',f.selected.slice(0,13),s.selected.slice(0,13),'README.md')
    fs.appendFileSync(doc,'中文备注 search me')
    const found=await call('action',{action:'search',workspace:d,query:'中文备注 SEARCH'})
    assert.deepEqual(found.matches,[s.selected])
    hook('workspace',b)
    assert.equal((await call('action',{action:'refresh',workspace:d,pinned:true})).root,d)
    assert.equal(read().root,b)
    await call('action',{action:'refresh',workspace:bad,pinned:true},true)
    await call('action',{action:'refresh',workspace:d})
    await call('action',{action:'select',id:s.selected,workspace:d})
    await call('action',{action:'interval',interval:5,workspace:d})
    assert.equal((await call('action',{action:'refresh'})).root,d)
    await call('list',{workspace:bad},true)
    live.roots=[c]
    await client.sendRootsListChanged()
    assert.equal((await call('list')).root,c)
    await call('action',{action:'refresh',workspace:d})
    assert.equal((await call('list')).root,d)
  })
  await client({roots:[b],env:{SESSION_TREE_WORKSPACE:a}},async call=>{
    assert.equal((await call('list')).root,a)
    await call('action',{action:'refresh',workspace:d},true)
  })
  const wt=repo('linked'),marker=path.join(wt,'.git'),admin=path.join(a,'.git','worktrees','fixture')
  fs.mkdirSync(admin,{recursive:true})
  fs.writeFileSync(marker,'gitdir: '+admin+'\n')
  fs.writeFileSync(path.join(admin,'gitdir'),marker+'\n')
  const child=path.join(wt,'child')
  fs.mkdirSync(child)
  assert.equal(workspaceRoot(child),a)
  hook('workspace',wt)
  assert.equal(read().root,a)
  fs.mkdirSync(path.join(child,'.git'))
  assert.equal(workspaceRoot(child),child)
  fs.writeFileSync(marker,'gitdir: invalid')
  assert.equal(workspaceRoot(wt),wt)
  await client({cwd:a},async call=>{
    for(const raw of ['{','null',JSON.stringify({root:'//server/share',recent:[bad]})]){
      fs.writeFileSync(cache,raw)
      assert.equal((await call('list')).root,a)
      await call('list',{workspace:bad},true)
    }
  })
  console.log('PASS 2: project priority, 3 roots, manual overrides, pin, notification, linked/nested/broken checkout')
}finally{fs.rmSync(tmp,{recursive:true,force:true})}
