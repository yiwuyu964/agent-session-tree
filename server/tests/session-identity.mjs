import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {randomUUID} from 'node:crypto'
import {operate,storeDir} from '../lib/store.mjs'
import {normalizeSessionId} from '../lib/security.mjs'

const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'st-identity-'))
const ws=path.join(tmp,'身份测试')
fs.mkdirSync(ws,{recursive:true})
const run=(action,extra={})=>operate(ws,{action,host:'codex',...extra})
const home=storeDir(ws,'codex')
const readTree=()=>JSON.parse(fs.readFileSync(path.join(home,'tree.json'),'utf8'))

try{
  // --- Unit checks for normalizeSessionId ---
  assert.equal(normalizeSessionId('demo'),'demo')
  assert.equal(normalizeSessionId(' demo'),'demo')
  assert.equal(normalizeSessionId('demo '),'demo')
  assert.equal(normalizeSessionId(' demo '),'demo')
  assert.equal(normalizeSessionId('\tdemo\n'),'demo')
  assert.equal(normalizeSessionId('CaseSensitive_ID-123'),'CaseSensitive_ID-123')
  assert.equal(normalizeSessionId(''),null)
  assert.equal(normalizeSessionId('   '),null)
  assert.equal(normalizeSessionId('bad\nid'),null)
  assert.equal(normalizeSessionId('bad\x00id'),null)
  assert.equal(normalizeSessionId(null),null)
  assert.equal(normalizeSessionId(undefined),null)

  // --- BUG 1: attach must NOT turn existing session node into a folder ---
  const s1=(await run('attach',{session:'sess-A',title:'会话 A'})).selected
  const mdA=path.join(home,s1.slice(0,13),'README.md')
  fs.appendFileSync(mdA,'\n手工备注 A 必须保留\n')

  // Attach sess-B while sess-A is selected -> sibling session at root, sess-A untouched
  const s2=(await run('attach',{id:s1,session:'sess-B',title:'会话 B'})).selected
  assert.notEqual(s2,s1)
  await run('list')
  await run('refresh')
  await run('language',{language:'en-US'})
  await run('language',{language:'zh-CN'})

  let db=readTree()
  const nodeA=db.nodes.find(n=>n.id===s1)
  const nodeB=db.nodes.find(n=>n.id===s2)
  assert.equal(nodeA.kind,'session','sess-A must remain kind=session, never folder')
  assert.equal(nodeA.sessions.length,1)
  assert.equal(nodeA.parent,'')
  assert.equal(nodeB.kind,'session')
  assert.equal(nodeB.parent,'')
  assert.ok(fs.readFileSync(mdA,'utf8').includes('手工备注 A 必须保留'))

  // Attach inside nested folder & while a session inside that folder is selected
  const f1=(await run('folder',{name:'一级目录'})).selected
  const f2=(await run('folder',{id:f1,name:'二级目录'})).selected
  const s3=(await run('attach',{id:f2,session:'sess-C',title:'会话 C'})).selected
  const s4=(await run('attach',{id:s3,session:'sess-D',title:'会话 D'})).selected
  await run('refresh')
  db=readTree()
  assert.equal(db.nodes.find(n=>n.id===s3).kind,'session')
  assert.equal(db.nodes.find(n=>n.id===s3).parent,f2)
  assert.equal(db.nodes.find(n=>n.id===s4).kind,'session')
  assert.equal(db.nodes.find(n=>n.id===s4).parent,f2)

  // --- BUG 2: whitespace IDs must dedupe and clear dismissed ---
  const d1=(await run('attach',{session:'demo',title:'Demo'})).selected
  await run('delete',{id:d1})
  assert.ok(readTree().dismissed.includes('codex:demo'))

  // Collect with whitespace must respect dismissed
  await run('collect',{session:' demo ',title:'不应复活'})
  assert.ok(!readTree().nodes.some(n=>n.sessions.some(s=>s.id.trim()==='demo')))

  // Manual re-attach with surrounding whitespace clears dismissed & stores trimmed ID
  const d2=(await run('attach',{session:' demo ',title:'Demo 恢复'})).selected
  db=readTree()
  assert.ok(!db.dismissed.includes('codex:demo'))
  assert.equal(db.nodes.find(n=>n.id===d2).sessions[0].id,'demo')

  // Attempting to attach "demo" or "\tdemo\n" again must be rejected as duplicate
  await assert.rejects(()=>run('attach',{session:'demo'}))
  await assert.rejects(()=>run('attach',{session:'\tdemo\n'}))
  await assert.rejects(()=>run('attach',{session:'   '}))

  // Same ID on a DIFFERENT host is allowed independently
  const agNode=(await operate(ws,{action:'attach',host:'antigravity',session:' demo ',title:'AG Demo'})).selected
  assert.notEqual(agNode,d2)
  const agTree=JSON.parse(fs.readFileSync(path.join(storeDir(ws,'antigravity'),'tree.json'),'utf8'))
  for(const [host,tree] of [['antigravity',agTree],['codex',readTree()]]){
    const matches=tree.nodes.flatMap(n=>n.sessions).filter(s=>s.id==='demo')
    assert.equal(matches.length,1)
    assert.equal(matches[0].host,host)
  }

  // Legacy multi-session node loaded from disk STILL unpacks cleanly into folder + child sessions
  const legacyId=randomUUID()
  const treeFile=path.join(home,'tree.json')
  const rawDb=readTree()
  rawDb.nodes.push({
    id:legacyId,kind:'branch',parent:'',name:'legacy-main',branch:'main',description:'legacy desc',created:new Date().toISOString(),
    sessions:[
      {id:'leg-1',host:'codex',title:'旧会话 1',statusCode:'completed'},
      {id:'leg-2',host:'codex',title:'旧会话 2',statusCode:'completed'}
    ]
  })
  fs.writeFileSync(treeFile,JSON.stringify(rawDb,null,2))
  await run('list')
  db=readTree()
  const unpackedParent=db.nodes.find(n=>n.id===legacyId)
  assert.equal(unpackedParent.kind,'folder')
  assert.equal(unpackedParent.sessions.length,0)
  assert.equal(db.nodes.filter(n=>n.parent===legacyId).length,2)

  console.log('PASS v2.1.1 BUG 1 & BUG 2: attach keeps session kind, legacy unpack intact, session ID normalization & dismissed')
}finally{
  fs.rmSync(tmp,{recursive:true,force:true})
}
