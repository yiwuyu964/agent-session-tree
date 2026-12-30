import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'

const home=fileURLToPath(new URL('../../',import.meta.url))
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'st-ws-race-'))
const dataDir=path.join(tmp,'data')
const wsA=path.join(tmp,'项目 A')
const wsB=path.join(tmp,'项目 B')

const env={...process.env,SESSION_TREE_HOST:'antigravity',SESSION_TREE_DATA:dataDir,SESSION_TREE_LANG:'zh-CN'}
delete env.SESSION_TREE_WORKSPACE

async function runHook(script,payload){
  const p=spawn(process.execPath,[path.join(home,'hooks',script+'.mjs')],{cwd:home,env,windowsHide:true})
  let out='',err=''
  p.stdout.setEncoding('utf8').on('data',b=>out+=b)
  p.stderr.setEncoding('utf8').on('data',b=>err+=b)
  p.stdin.end(JSON.stringify(payload))
  await new Promise(r=>p.on('close',r))
  assert.equal(out,'{}')
  assert.equal(err,'')
}

const cacheFile=path.join(dataDir,'workspace.json')
const readCache=()=>JSON.parse(fs.readFileSync(cacheFile,'utf8'))
const same=(a,b)=>path.relative(a,b)===''

try{
  fs.mkdirSync(wsA,{recursive:true})
  fs.mkdirSync(wsB,{recursive:true})

  // 0. First-ever Stop on empty cache initializes cache cleanly
  await runHook('stop',{hookEventName:'Stop',workspacePaths:[wsA],cwd:wsA,conversationId:'s-init'})
  assert.ok(same(readCache().root,wsA))

  // 1. A SessionStart -> B SessionStart -> A Stop => stays B, A's session still updated to completed
  await runHook('session-start',{hookEventName:'SessionStart',workspacePaths:[wsA],cwd:wsA,conversationId:'s-a1',lastUserInput:'任务 A'})
  assert.ok(same(readCache().root,wsA))
  await runHook('session-start',{hookEventName:'SessionStart',workspacePaths:[wsB],cwd:wsB,conversationId:'s-b1',lastUserInput:'任务 B'})
  assert.ok(same(readCache().root,wsB))
  await runHook('stop',{hookEventName:'Stop',workspacePaths:[wsA],cwd:wsA,conversationId:'s-a1'})
  assert.ok(same(readCache().root,wsB),'late Stop from A must not hijack B')
  const treeA=JSON.parse(fs.readFileSync(path.join(wsA,'.agent-session','tree.json'),'utf8'))
  assert.equal(treeA.nodes.find(n=>n.sessions.some(s=>s.id==='s-a1')).sessions[0].statusCode,'completed')

  // 2. A PreInvocation -> B PreInvocation -> A Stop => stays B
  await runHook('workspace',{hookEventName:'PreInvocation',workspacePaths:[wsA],cwd:wsA,conversationId:'s-a1'})
  assert.ok(same(readCache().root,wsA))
  await runHook('workspace',{hookEventName:'PreInvocation',workspacePaths:[wsB],cwd:wsB,conversationId:'s-b1'})
  assert.ok(same(readCache().root,wsB))
  await runHook('stop',{hookEventName:'Stop',workspacePaths:[wsA],cwd:wsA,conversationId:'s-a1'})
  assert.ok(same(readCache().root,wsB))

  // 3. A PreToolUse + A Stop while B is active => stays B
  await runHook('workspace',{hookEventName:'PreToolUse',workspacePaths:[wsA],cwd:wsA,conversationId:'s-a1'})
  assert.ok(same(readCache().root,wsB),'background PreToolUse from A must not hijack B')
  await runHook('stop',{hookEventName:'Stop',workspacePaths:[wsA],cwd:wsA,conversationId:'s-a1'})
  assert.ok(same(readCache().root,wsB))

  // 4. User actively sends message in A (PreInvocation) => switches back to A
  await runHook('workspace',{hookEventName:'PreInvocation',workspacePaths:[wsA],cwd:wsA,conversationId:'s-a1',lastUserInput:'回到 A'})
  assert.ok(same(readCache().root,wsA))

  // 5. Concurrent multi-project hooks + max 12 recent workspaces cap
  const extras=[]
  for(let i=0;i<14;i++){
    const d=path.join(tmp,'proj-'+i)
    fs.mkdirSync(d,{recursive:true})
    extras.push(d)
  }
  await Promise.all(extras.map((d,i)=>runHook('workspace',{hookEventName:'PreInvocation',workspacePaths:[d],cwd:d,conversationId:'c-'+i})))
  const finalCache=readCache()
  assert.ok(finalCache.recent.length<=12)
  assert.equal(new Set(finalCache.recent.map(p=>p.toLowerCase())).size,finalCache.recent.length)
  assert.ok(!fs.existsSync(cacheFile+'.lock'))

  console.log('PASS v2.1.1 BUG 3: Stop/PreToolUse no hijack, foreground switch back, concurrent hooks & recent cap')
}finally{
  fs.rmSync(tmp,{recursive:true,force:true})
}
