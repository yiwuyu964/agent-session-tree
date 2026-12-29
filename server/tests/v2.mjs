import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {randomUUID} from 'node:crypto'
import {git} from '../lib/git.mjs'
import {adapter,detectHost} from '../lib/adapters/index.mjs'
import {local} from '../lib/security.mjs'
import {operate} from '../lib/store.mjs'
import {listen} from '../web.mjs'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StreamableHTTPClientTransport} from '@modelcontextprotocol/sdk/client/streamableHttp.js'
const home=fileURLToPath(new URL('../../',import.meta.url))
const tmp=fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(),'ast-v2-')))
const read=f=>fs.readFileSync(f,'utf8')
const json=f=>JSON.parse(read(f))
const repo=path.join(tmp,'trusted repo')
const node=(file,args=[],input='')=>execFileSync(process.execPath,[path.join(home,file),...args],{encoding:'utf8',input})
process.env.SESSION_TREE_DISABLE_CLI='1'
process.env.SESSION_TREE_HOST='generic'
delete process.env.SESSION_TREE_WORKSPACE
try{
  fs.mkdirSync(repo)
  git(repo,'init','-b','main')
  git(repo,'-c','user.name=test','-c','user.email=test@example.invalid','commit','--allow-empty','-m','init')
  const [en,zh]=['en-US','zh-CN'].map(l=>json(path.join(home,'shared/i18n/'+l+'.json')))
  assert.deepEqual(Object.keys(en).sort(),Object.keys(zh).sort())
  for(const k in en)assert.deepEqual(en[k].match(/\{\w+\}/g),zh[k].match(/\{\w+\}/g))
  for(const [client,name] of [['Claude Code','claude'],['Codex','codex'],['Antigravity','antigravity'],['DeepSeek','deepseek-harness'],['Other','generic']]){
    assert.equal(detectHost(client,{},{}),name)
    assert.equal(detectHost(client,{},{SESSION_TREE_HOST:'generic'}),'generic')
    const a=adapter(name)
    const info=a.handoff({path:repo,branch:'main'})
    assert.ok(info.prompt.includes('main'))
    if(name!=='antigravity')assert.equal((await a.createSession({path:repo})).messageKey,'session.handoff')
  }
  const cli=adapter('claude')
  const parsed=cli.parseHookEvent({hook_event_name:'PostToolUse',tool_name:'Bash',tool_input:{command:'git switch -c demo'},session_id:'abc',cwd:repo})
  assert.equal(parsed.action,'external');assert.ok(parsed.success);assert.equal(parsed.command,'git switch -c demo')
  const deep=adapter('deepseek-harness').parseHookEvent({},{SESSION_TREE_EVENT:'PostToolUse',SESSION_TREE_COMMAND:'git checkout -b demo',SESSION_TREE_TOOL:'shell',SESSION_TREE_CWD:repo})
  assert.ok(deep.success);assert.equal(deep.cwd,repo)
  assert.equal(adapter('codex').parseHookEvent({tool_name:'exec_command',exit_code:1}).success,false)
  for(const p of ['relative','//server/share','\\\\server\\share',repo+'/../trusted repo'])assert.throws(()=>local(p))
  console.log('PASS dictionaries, adapters, hook schemas, path restrictions')
  const dir=path.join(repo,'.agent-session'),id=randomUUID(),sub=path.join(dir,id.slice(0,13))
  fs.mkdirSync(sub,{recursive:true})
  const file=path.join(dir,'tree.json'),doc=path.join(sub,'README.md')
  const tree={version:1,selected:id,unknown:'keep',nodes:[{id,parent:'',name:'main',branch:'main',base:'main',description:'用户文本',created:'2024',sessions:[{id:'old',title:'User',status:'本轮结束'}]}]}
  fs.writeFileSync(file,JSON.stringify(tree))
  const tail='<!-- session-tree:notes -->\r\n🚩 手工文本\r\n<!-- session-tree:notes -->\r\nlast'
  fs.writeFileSync(doc,'old\r\n'+tail)
  for(const language of ['en-US','zh-CN','en-US']){
    const r=await operate(repo,{action:'language',language,id})
    assert.ok(r.readme.endsWith(tail))
    assert.ok(r.readme.includes(language==='en-US'?'Branch details':'分支信息'))
    assert.equal(r.nodes[0].sessions[0].host,'antigravity')
    assert.equal(json(file).unknown,'keep')
    assert.equal(json(path.join(dir,'config.json')).language,language)
  }
  const backup=path.join(dir,'backups')
  assert.deepEqual(json(path.join(backup,fs.readdirSync(backup)[0],'tree.json')),tree)
  const hook=(key,event)=>JSON.parse(node('hooks/bridge.mjs',[key],JSON.stringify({cwd:repo,...event})))
  const ctx=hook('claude',{hook_event_name:'SessionStart',session_id:'claude-id'})
  assert.match(ctx.hookSpecificOutput.additionalContext,/untrusted/)
  hook('claude',{hook_event_name:'Stop',session_id:'claude-id'})
  assert.equal(json(file).nodes[0].sessions.at(-1).statusCode,'completed')
  git(repo,'switch','-c','demo')
  hook('deepseek-harness',{tool:'shell',event:'PostToolUse',command:parsed.command})
  assert.equal(json(file).nodes.at(-1).branch,'demo')
  console.log('PASS v1 backup, bilingual README, exact notes, Claude and DeepSeek bridge')
  const {server,url,token}=await listen(repo)
  const client=new Client({name:'test',version:'2'})
  try{
    const headers={authorization:'Bearer '+token,origin:url,'content-type':'application/json'}
    const post=(body,h=headers)=>fetch(url+'/action',{method:'POST',headers:h,body:JSON.stringify(body)})
    assert.equal((await post({},{})).status,403)
    assert.equal((await post({workspace:tmp})).status,403)
    assert.equal((await post({action:'list'},{...headers,origin:'https://example.org'})).status,403)
    assert.equal((await (await post({action:'list',preference:null})).json()).structuredContent.language,'en-US')
    assert.ok((await (await fetch(url)).text()).includes('中文 / EN'))
    await client.connect(new StreamableHTTPClientTransport(new URL(url+'/mcp'),{requestInit:{headers:{authorization:'Bearer '+token}}}))
    assert.equal((await client.listTools()).tools.length,17)
    const tool=async(name,args={})=>{
      const r=await client.callTool({name:'session_tree_'+name,arguments:args})
      assert.ok(!r.isError,r.content[0].text);assert.ok(r.content[0].text)
      return r.structuredContent
    }
    const folder=await tool('create_folder',{name:'A'})
    const a=await tool('create_branch',{id:folder.selected,branch:'feature/ui',base:'main'})
    const params={id:a.selected}
    assert.match(a.handoff.prompt,/untrusted/)
    await tool('attach_session',{...params,host:'codex',session:'demo-id'})
    assert.equal((await tool('get',params)).nodes.at(-1).sessions[0].host,'codex')
    assert.ok((await tool('archive',params)).nodes.at(-1).archived)
    assert.equal((await tool('restore',params)).nodes.at(-1).archived,false)
    await tool('update',{...params,description:'changed'})
    assert.match((await tool('readme',params)).readme,/changed/)
    assert.ok((await tool('handoff',params)).handoff.prompt)
    assert.equal((await tool('set_language',{language:'zh-CN'})).language,'zh-CN')
    await tool('remove',params)
    assert.ok(fs.existsSync(a.nodes.at(-1).path))
    console.log('PASS Web authorization, Streamable HTTP MCP, lifecycle tools')
  }finally{await client.close();server.close();server.closeAllConnections()}
  const cfg=path.join(repo,'.mcp.json')
  fs.writeFileSync(cfg,'{"mcpServers":{"other":{"command":"keep"}}}')
  const install=(...args)=>node('scripts/install.mjs',['--target','all','--home',tmp,'--workspace',repo,'--config-only',...args])
  install('--dry-run')
  assert.ok(!fs.existsSync(path.join(tmp,'.codex')))
  install()
  assert.equal(json(cfg).mcpServers.other.command,'keep')
  assert.ok(fs.readdirSync(repo).some(x=>x.startsWith('.mcp.json.bak-')))
  install()
  assert.equal(json(path.join(repo,'.claude','settings.json')).hooks.Stop.length,1)
  assert.equal(read(path.join(tmp,'.codex','config.toml')).match(/\[mcp_servers/g).length,1)
  fs.writeFileSync(cfg,'{bad config')
  install()
  assert.equal(read(cfg),'{bad config')
  assert.ok(fs.readdirSync(repo).some(x=>x.startsWith('.mcp.json.session-tree-')))
  console.log('PASS installer dry run, preservation, backups, conflicts, idempotence')
}finally{
  if(path.dirname(tmp)===fs.realpathSync.native(os.tmpdir())&&path.basename(tmp).startsWith('ast-v2-'))
    fs.rmSync(tmp,{recursive:true,force:true,maxRetries:3})
}
