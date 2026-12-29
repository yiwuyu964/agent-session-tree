import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import http from 'node:http'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {git} from './lib/git.mjs'
import {fileURLToPath} from 'node:url'

const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'会话 树-'))
const workspace=path.join(tmp,'项目 A')
const home=fileURLToPath(new URL('../',import.meta.url))
const requests=[]
const mock=http.createServer(async(req,res)=>{
  let body=''
  req.setEncoding('utf8')
  for await(const chunk of req)body+=chunk
  requests.push({url:req.url,headers:req.headers,...JSON.parse(body)})
  res.end(JSON.stringify({conversation:{id:'mock-'+requests.length}}))
})
await new Promise(r=>mock.listen(0,'127.0.0.1',r))
process.env.SESSION_TREE_LANG='zh-CN'
const env={...process.env,SESSION_TREE_HOST:'antigravity',SESSION_TREE_WORKSPACE:workspace,ANTIGRAVITY_LS_ADDRESS:'127.0.0.1:'+mock.address().port,ANTIGRAVITY_CSRF_TOKEN:'mock',
  ANTIGRAVITY_PROJECT_ID:'project',SESSION_TREE_DATA:tmp}
const client=new Client({name:'verify',version:'1.0.0'})
async function hook(name,event={}){
  const p=spawn(process.execPath,[path.join(home,'hooks',name+'.mjs')],{cwd:home,env,windowsHide:true})
  let out='',err=''
  p.stdout.setEncoding('utf8').on('data',b=>out+=b)
  p.stderr.on('data',b=>err+=b)
  p.stdin.end(JSON.stringify({cwd:workspace,conversationId:'mock-1',...event}))
  await new Promise(r=>p.on('close',r))
  assert.equal(err,'')
  return JSON.parse(out)
}
try{
  fs.mkdirSync(workspace)
  const g=(...a)=>git(workspace,...a)
  g('init','-b','main')
  g('config','user.name','Session Test')
  g('config','user.email','test@example.invalid')
  g('commit','--allow-empty','-m','init')
  await client.connect(new StdioClientTransport({command:process.execPath,args:[path.join(home,'server','index.mjs')],env}))
  const tools=(await client.listTools()).tools
  assert.equal(tools.find(x=>x.name==='open_session_tree')._meta['com.google.antigravity/ui'].entrypoints.length,2)
  assert.deepEqual(tools.find(x=>x.name==='session_tree_action')._meta.ui.visibility,['app'])
  const uri='ui://session-tree/app.html'
  const content=(await client.readResource({uri})).contents[0]
  assert.equal(content.mimeType,'text/html;profile=mcp-app')
  assert.ok(content.text.length>100000)
  const open=await client.callTool({name:'open_session_tree',arguments:{workspace}})
  assert.equal(open.structuredContent.workspace.toLowerCase(),workspace.toLowerCase(),JSON.stringify(open))
  async function call(action,extra={}){
    const r=await client.callTool({name:'session_tree_action',arguments:{workspace,action,...extra}})
    if(r.isError)throw Error(r.content[0].text)
    return r.structuredContent
  }
  await assert.rejects(call('refresh',{workspace:tmp}),/Git/)
  const parent=await call('folder',{name:'研发'})
  const child=await call('folder',{name:'登录',id:parent.selected})
  const q={branch:'feat/auth',description:'身份识别',id:child.selected}
  const a=await call('branch',q)
  const wt=a.nodes.at(-1).path
  assert.ok(requests.length,a.nodes.at(-1).state); assert.equal(requests[0].projectId,'project')
  assert.equal(requests[0].url,'/product.v1.ConversationService/CreateConversation')
  assert.equal(requests[0].headers['x-antigravity-csrf-token'],'mock')
  assert.ok(requests[0].prompt[0].text.includes(wt.replaceAll('\\','\\\\')))
  assert.equal(g('status','--porcelain'),'')
  await assert.rejects(call('branch',q),/已存在/)
  fs.appendFileSync(a.doc,'测试手工备注')
  const ctx=await hook('session-start')
  assert.match(ctx.injectSteps[0].systemMessage.systemMessage,/身份识别/)
  fs.writeFileSync(path.join(wt,'测试.txt'),'OK')
  git(wt,'add','.')
  git(wt,'commit','-m','添加认证')
  fs.writeFileSync(path.join(wt,'wip.txt'),'OK')
  await hook('stop')
  const b=await call('list')
  for(const word of ['添加认证','测试.txt','wip.txt','测试手工备注','本轮结束'])assert.ok(b.readme.includes(word),word)
  assert.match(fs.readFileSync(parent.doc,'utf8'),/添加认证/)
  for(const args of [['switch','-c','other'],['checkout','-b','more'],['worktree','add','-b','wt',path.join(tmp,'副本')]]){
    g(...args)
    const event={toolCall:{name:'run_command',args:{CommandLine:'git '+args.map(x=>x.includes(' ')?'"'+x+'"':x).join(' ')}}}
    await Promise.all([hook('post-tool-use',event),hook('post-tool-use',event)])
    assert.equal(requests.at(-1).tags[1],args[0]==='worktree'?'wt':args[2])
  }
  assert.equal(requests.length,4)
  fs.writeFileSync(path.join(workspace,'after-switch.txt'),'OK')
  await hook('stop')
  const switched=(await call('list')).nodes.find(x=>x.branch==='more')
  assert.equal(switched.status,'有改动')
  assert.equal((await call('archive',{id:a.selected})).nodes[2].archived,true)
  await call('delete',{id:a.selected})
  assert.ok(fs.existsSync(wt))
  const initial=await hook('session-start',{conversationId:'manual-session'})
  assert.match(initial.injectSteps[0].systemMessage.systemMessage,/manual-session/)
  const {create}=await import('./lib/conversation.mjs')
  delete process.env.ANTIGRAVITY_LS_ADDRESS
  assert.match((await create({})).state,/缺少/)
  console.log('PASS',process.version,'MCP, Git, hooks, local mock, docs, archive/delete')
} finally{
  await client.close()
  mock.close()
  if(path.dirname(tmp)===os.tmpdir()&&path.basename(tmp).startsWith('会话 树-'))
    fs.rmSync(tmp,{recursive:true,force:true,maxRetries:3})
}

await import('./tests/v2.mjs')
