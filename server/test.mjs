import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import http from 'node:http'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {sessionUrl} from '../shared/codex-link.mjs'

const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'session-organizer-'))
const wsA=path.join(tmp,'项目 A')
const wsB=path.join(tmp,'项目 B')
const home=fileURLToPath(new URL('../',import.meta.url))
const dataDir=path.join(tmp,'plugin-data')

const convA='11111111-1111-4111-8111-111111111111'
const convB='22222222-2222-4222-8222-222222222222'
const convHist='33333333-3333-4333-8333-333333333333'

const mock=http.createServer(async(req,res)=>{
  if(req.url==='/product.v1.ConversationService/ListConversations'){
    res.setHeader('Content-Type','application/json')
    return res.end(JSON.stringify({
      conversations:[{id:convHist,annotations:{title:'历史会话'},state:{runState:'RUN_STATE_IDLE'}}]
    }))
  }
  res.writeHead(404);res.end()
})
await new Promise(r=>mock.listen(0,'127.0.0.1',r))

const baseEnv={
  ...process.env,
  SESSION_TREE_LANG:'zh-CN',
  SESSION_TREE_HOST:'antigravity',
  SESSION_TREE_DATA:dataDir,
  ANTIGRAVITY_LS_ADDRESS:'127.0.0.1:'+mock.address().port,
  ANTIGRAVITY_CSRF_TOKEN:'mock-token',
  ANTIGRAVITY_PROJECT_ID:'proj-1'
}
delete baseEnv.SESSION_TREE_WORKSPACE

async function runHook(name,payload,envOverride={}){
  const p=spawn(process.execPath,[path.join(home,'hooks',name+'.mjs')],{cwd:home,env:{...baseEnv,...envOverride},windowsHide:true})
  let out='',err=''
  p.stdout.setEncoding('utf8').on('data',b=>out+=b)
  p.stderr.on('data',b=>err+=b)
  p.stdin.end(JSON.stringify(payload))
  await new Promise(r=>p.on('close',r))
  assert.equal(err,'')
  return JSON.parse(out)
}

const client=new Client({name:'antigravity',version:'2.1.0'})

try{
  fs.mkdirSync(wsA,{recursive:true})
  fs.mkdirSync(wsB,{recursive:true})

  // 1. Session links
  assert.equal(sessionUrl({host:'antigravity',id:convA}),'conversation://'+convA)
  assert.equal(sessionUrl({host:'codex',id:convA}),'codex://threads/'+convA)
  assert.equal(sessionUrl({host:'antigravity',id:'bad-id'}),null)

  // 2. Hooks are purely read-only (output `{}`), work without Git, and auto-collect sessions
  const hStart=await runHook('session-start',{cwd:wsA,conversationId:convA,lastUserInput:'实现登录页面'})
  assert.deepEqual(hStart,{})

  await client.connect(new StdioClientTransport({command:process.execPath,args:[path.join(home,'server','index.mjs')],env:baseEnv}))

  // 3. Verify invasive tools are removed and move is present
  const listedTools=(await client.listTools()).tools.map(x=>x.name)
  assert.ok(listedTools.includes('open_session_tree'))
  assert.ok(listedTools.includes('session_tree_create_folder'))
  assert.ok(listedTools.includes('session_tree_move'))
  for(const forbidden of ['session_tree_create_branch','session_tree_enable_git','session_tree_bind_remote','session_tree_retry_session','session_tree_handoff']){
    assert.ok(!listedTools.includes(forbidden),'unexpected tool: '+forbidden)
  }

  // 4. Verify auto-collected sessions in wsA (convA + historical convHist from read-only ListConversations)
  const listA=(await client.callTool({name:'session_tree_list',arguments:{}})).structuredContent
  assert.equal(listA.root,fs.realpathSync.native(wsA))
  const nodeA=listA.nodes.find(x=>x.sessions.some(s=>s.id===convA))
  const nodeHist=listA.nodes.find(x=>x.sessions.some(s=>s.id===convHist))
  assert.ok(nodeA,'convA should be auto-collected')
  assert.equal(nodeA.name,'实现登录页面')
  assert.ok(nodeHist,'historical session should be auto-collected')
  assert.equal(nodeHist.name,'历史会话')

  // 5. Create nested folders and move session into subfolder
  const f1=(await client.callTool({name:'session_tree_create_folder',arguments:{name:'前端模块'}})).structuredContent
  const f1Id=f1.selected
  const f2=(await client.callTool({name:'session_tree_create_folder',arguments:{id:f1Id,name:'登录重构'}})).structuredContent
  const f2Id=f2.selected
  const moved=(await client.callTool({name:'session_tree_move',arguments:{id:nodeA.id,parent:f2Id}})).structuredContent
  assert.equal(moved.nodes.find(x=>x.id===nodeA.id).parent,f2Id)

  // Cycle protection: cannot move parent folder into its own subfolder
  const cycle=await client.callTool({name:'session_tree_move',arguments:{id:f1Id,parent:f2Id}})
  assert.equal(cycle.isError,true)

  // 6. Subsequent Stop hook updates status WITHOUT moving convA out of f2Id
  const hStop=await runHook('stop',{cwd:wsA,conversationId:convA})
  assert.deepEqual(hStop,{})
  const afterStop=(await client.callTool({name:'session_tree_list',arguments:{}})).structuredContent
  const afterNodeA=afterStop.nodes.find(x=>x.id===nodeA.id)
  assert.equal(afterNodeA.parent,f2Id)
  assert.equal(afterNodeA.sessions[0].statusCode,'completed')

  // 7. Manual notes preserved across language switch
  const rootMd=path.join(wsA,'.agent-session','README.md')
  fs.appendFileSync(rootMd,'\n我的手工备注\n')
  const enRes=(await client.callTool({name:'session_tree_set_language',arguments:{language:'en-US'}})).structuredContent
  assert.equal(enRes.language,'en-US')
  assert.ok(fs.readFileSync(rootMd,'utf8').includes('我的手工备注'))

  // 8. Switching to non-Git workspace B updates active workspace and collects convB
  const hSyncB=await runHook('workspace',{cwd:wsB,conversationId:convB,lastUserInput:'排查接口超时'})
  assert.deepEqual(hSyncB,{})
  const listB=(await client.callTool({name:'session_tree_list',arguments:{}})).structuredContent
  assert.equal(listB.root,fs.realpathSync.native(wsB))
  assert.ok(listB.nodes.some(x=>x.sessions.some(s=>s.id===convB)))

  // 9. Untrusted workspace outside cache is still rejected
  const outside=path.join(tmp,'未授权目录')
  fs.mkdirSync(outside)
  const denied=await client.callTool({name:'session_tree_list',arguments:{workspace:outside}})
  assert.equal(denied.isError,true)

  console.log('PASS pure read-only session organizer: auto-collect, nested folders, move, cycle guard, i18n, notes, workspace switch, security')
}finally{
  await client.close().catch(()=>{})
  mock.close()
  fs.rmSync(tmp,{recursive:true,force:true})
}
for(const suite of ['classification','workspace','observer','panel','modes','desktop','v2']){
  await import('./tests/'+suite+'.mjs')
}
await import('./tests/prompts.mjs')
await import('./tests/codex.mjs')

await import('./tests/workspace-race.mjs')
await import('./tests/session-identity.mjs')
await import('./tests/codex-worktrees.mjs')
await import('./tests/installer-codex.mjs')
await import('./tests/host-isolation.mjs')
