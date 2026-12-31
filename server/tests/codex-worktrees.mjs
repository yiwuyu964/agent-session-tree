import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {listChats} from '../lib/codex-history.mjs'
import {operate,storeDir} from '../lib/store.mjs'
import {worktreePaths} from '../lib/mode.mjs'

const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'st-codex-wt-'))
const mainRepo=path.join(tmp,'主 仓库')
const wtA=path.join(tmp,'工作树 A')
const wtB=path.join(tmp,'工作树 B')
const wtMissing=path.join(tmp,'已删除工作树')
const otherRepo=path.join(tmp,'无关 仓库')
const plainDir=path.join(tmp,'普通 文件夹')

function makeUuid(n){return `00000000-0000-4000-8000-${String(n).padStart(12,'0')}`}

try{
  // Construct reciprocal Git worktree metadata without running any Git write commands
  fs.mkdirSync(path.join(mainRepo,'.git','worktrees','wt-a'),{recursive:true})
  fs.mkdirSync(path.join(mainRepo,'.git','worktrees','wt-b'),{recursive:true})
  fs.mkdirSync(path.join(mainRepo,'.git','worktrees','wt-gone'),{recursive:true})
  fs.mkdirSync(path.join(mainRepo,'.git','worktrees','wt-broken'),{recursive:true})
  fs.mkdirSync(wtA,{recursive:true})
  fs.mkdirSync(wtB,{recursive:true})
  fs.mkdirSync(otherRepo,{recursive:true})
  fs.mkdirSync(plainDir,{recursive:true})

  fs.writeFileSync(path.join(wtA,'.git'),`gitdir: ${path.join(mainRepo,'.git','worktrees','wt-a')}\n`)
  fs.writeFileSync(path.join(mainRepo,'.git','worktrees','wt-a','gitdir'),`${path.join(wtA,'.git')}\n`)

  fs.writeFileSync(path.join(wtB,'.git'),`gitdir: ${path.join(mainRepo,'.git','worktrees','wt-b')}\n`)
  fs.writeFileSync(path.join(mainRepo,'.git','worktrees','wt-b','gitdir'),`${path.join(wtB,'.git')}\n`)

  // Removed worktree & broken pointer must be ignored safely
  fs.writeFileSync(path.join(mainRepo,'.git','worktrees','wt-gone','gitdir'),`${path.join(wtMissing,'.git')}\n`)
  fs.writeFileSync(path.join(mainRepo,'.git','worktrees','wt-broken','gitdir'),'\\\\unc\\evil\\.git\n')

  const discoveredRoots=worktreePaths(mainRepo)
  assert.equal(discoveredRoots.length,3)

  // Mock Codex thread/list exact-cwd filtering + pagination + duplicate IDs
  const db=new Map([
    [fs.realpathSync.native(mainRepo).toLowerCase(),[
      {id:makeUuid(1),cwd:mainRepo,name:'主仓会话 1',status:{type:'idle'}},
      {id:makeUuid(2),cwd:mainRepo,name:'主仓会话 2',status:{type:'active'}},
      {id:makeUuid(3),cwd:mainRepo,name:'主仓会话 3',status:{type:'idle'}}
    ]],
    [fs.realpathSync.native(wtA).toLowerCase(),[
      {id:makeUuid(4),cwd:wtA,name:'Worktree A 会话 1',status:{type:'idle'}},
      {id:makeUuid(5),cwd:wtA,name:'Worktree A 会话 2',status:{type:'idle'}},
      {id:makeUuid(1),cwd:mainRepo,name:'重复 ID 应去重',status:{type:'idle'}}
    ]],
    [fs.realpathSync.native(wtB).toLowerCase(),[
      {id:makeUuid(6),cwd:wtB,name:'Worktree B 会话 1',status:{type:'idle'}},
      {id:makeUuid(7),cwd:wtB,name:'Worktree B 会话 2',status:{type:'idle'}},
      // Unrelated project leaked by buggy server must be rejected by cwd check
      {id:makeUuid(99),cwd:otherRepo,name:'无关项目泄露',status:{type:'idle'}}
    ]],
    [fs.realpathSync.native(otherRepo).toLowerCase(),[
      {id:makeUuid(10),cwd:otherRepo,name:'无关 1'},
      {id:makeUuid(11),cwd:otherRepo,name:'无关 2'},
      {id:makeUuid(12),cwd:otherRepo,name:'无关 3'},
      {id:makeUuid(13),cwd:otherRepo,name:'无关 4'},
      {id:makeUuid(14),cwd:otherRepo,name:'无关 5'}
    ]],
    [fs.realpathSync.native(plainDir).toLowerCase(),[
      {id:makeUuid(20),cwd:plainDir,name:'普通目录会话'}
    ]]
  ])

  const mockCall=async(method,params)=>{
    assert.equal(method,'thread/list')
    const all=db.get(fs.realpathSync.native(params.cwd).toLowerCase())||[]
    // Simulate 2-page pagination
    if(!params.cursor&&all.length>2)return {data:all.slice(0,2),nextCursor:'p2'}
    if(params.cursor==='p2')return {data:all.slice(2),nextCursor:null}
    return {data:all,nextCursor:null}
  }

  // Calling from mainRepo collects all 7 chats (3 main + 2 wtA + 2 wtB), 0 unrelated
  const fromMain=await listChats(mainRepo,mockCall)
  assert.equal(fromMain.length,7)
  assert.ok(!fromMain.some(x=>x.id===makeUuid(99)))

  // Calling from wtA ALSO collects all 7 chats
  const fromWt=await listChats(wtA,mockCall)
  assert.equal(fromWt.length,7)

  // Store into mainRepo while preserving existing folder classification & dismissed
  const f=(await operate(mainRepo,{action:'folder',host:'codex',name:'已有分类'})).selected
  const existing=(await operate(mainRepo,{action:'attach',host:'codex',id:f,session:makeUuid(4),title:'手工标题'})).selected
  const toDismiss=(await operate(mainRepo,{action:'attach',host:'codex',session:makeUuid(7),title:'忽略项'})).selected
  await operate(mainRepo,{action:'delete',host:'codex',id:toDismiss})

  const synced=await operate(mainRepo,{action:'collect',host:'codex',discovered:fromWt})
  assert.equal(synced.nodes.find(n=>n.id===existing).parent,f)
  assert.equal(synced.nodes.find(n=>n.id===existing).name,'手工标题')
  assert.ok(!synced.nodes.some(n=>n.sessions.some(s=>s.id===makeUuid(7))))
  assert.equal(synced.nodes.filter(n=>n.kind==='session').length,6)
  assert.ok(fs.existsSync(path.join(storeDir(mainRepo,'codex'),'tree.json')))
  assert.ok(!fs.existsSync(path.join(storeDir(mainRepo,'antigravity'),'tree.json')))

  // Non-Git plain directory still works cleanly
  const plainChats=await listChats(plainDir,mockCall)
  assert.equal(plainChats.length,1)
  assert.equal(plainChats[0].id,makeUuid(20))

  console.log('PASS v2.1.1 BUG 4: Codex main + worktree history sync, dedupe, pagination, isolation & plain dir')
}finally{
  fs.rmSync(tmp,{recursive:true,force:true})
}
