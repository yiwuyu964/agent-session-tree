import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

const repo=fileURLToPath(new URL('../../',import.meta.url))
const installer=path.join(repo,'scripts','install.mjs')
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'st-inst-codex-'))
const fakeHome=path.join(tmp,'用户 Home')
const wsA=path.join(tmp,'工作区 A')
const wsB=path.join(tmp,'工作区 B')
const cfgPath=path.join(fakeHome,'.codex','config.toml')
const hooksPath=path.join(fakeHome,'.codex','hooks.json')

const sha=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')
const runInst=(extraArgs)=>execFileSync(process.execPath,[installer,'--target','codex','--home',fakeHome,'--config-only',...extraArgs],{cwd:repo,encoding:'utf8',windowsHide:true})

try{
  fs.mkdirSync(fakeHome,{recursive:true})
  fs.mkdirSync(wsA,{recursive:true})
  fs.mkdirSync(wsB,{recursive:true})

  // Pre-seed another MCP server and user comments in config.toml
  fs.mkdirSync(path.dirname(cfgPath),{recursive:true})
  fs.writeFileSync(cfgPath,'# User global comment\n[mcp_servers.other_tool]\ncommand = "echo"\nargs = ["hi"]\n')

  // 1. Fresh install with zh-CN + wsA
  runInst(['--lang','zh-CN','--workspace',wsA])
  let toml=fs.readFileSync(cfgPath,'utf8')
  assert.ok(toml.includes('# User global comment'))
  assert.ok(toml.includes('[mcp_servers.other_tool]'))
  assert.ok(toml.includes('SESSION_TREE_LANG = "zh-CN"'))
  assert.ok(toml.includes('SESSION_TREE_WORKSPACE = '+JSON.stringify(wsA.split(path.sep).join('/'))))

  // 2. Repeat install switching to en-US + wsB (must update both & keep other server + user custom env)
  // Add a custom key inside [mcp_servers.agent-session-tree.env]
  fs.writeFileSync(cfgPath,toml+'CUSTOM_FLAG = "keep-me"\n')
  runInst(['--lang','en-US','--workspace',wsB])
  toml=fs.readFileSync(cfgPath,'utf8')
  assert.ok(toml.includes('SESSION_TREE_LANG = "en-US"'))
  assert.ok(toml.includes('SESSION_TREE_WORKSPACE = '+JSON.stringify(wsB.split(path.sep).join('/'))))
  assert.ok(toml.includes('CUSTOM_FLAG = "keep-me"'))
  assert.ok(toml.includes('[mcp_servers.other_tool]'))
  // Backup file created
  assert.ok(fs.readdirSync(path.dirname(cfgPath)).some(f=>f.startsWith('config.toml.bak-')))

  // 3. Re-run without --lang or --workspace preserves existing user settings
  runInst([])
  toml=fs.readFileSync(cfgPath,'utf8')
  assert.ok(toml.includes('SESSION_TREE_LANG = "en-US"'))
  assert.ok(toml.includes('SESSION_TREE_WORKSPACE = '+JSON.stringify(wsB.split(path.sep).join('/'))))

  // 4. --clear-workspace removes SESSION_TREE_WORKSPACE while keeping lang
  runInst(['--clear-workspace'])
  toml=fs.readFileSync(cfgPath,'utf8')
  assert.ok(!toml.includes('SESSION_TREE_WORKSPACE'))
  assert.ok(toml.includes('SESSION_TREE_LANG = "en-US"'))

  // 5. Switch back to zh-CN
  runInst(['--lang','zh-CN'])
  assert.ok(fs.readFileSync(cfgPath,'utf8').includes('SESSION_TREE_LANG = "zh-CN"'))

  // 6. --dry-run must NOT alter config.toml hash or hooks.json hash
  const cfgHashBefore=sha(cfgPath)
  const hooksHashBefore=sha(hooksPath)
  runInst(['--lang','en-US','--workspace',wsA,'--dry-run'])
  assert.equal(sha(cfgPath),cfgHashBefore)
  assert.equal(sha(hooksPath),hooksHashBefore)

  // 7. No duplicate hooks after repeated installs
  const hooksObj=JSON.parse(fs.readFileSync(hooksPath,'utf8'))
  for(const list of Object.values(hooksObj.hooks)){
    assert.equal(list.length,1)
  }

  // 8. Inline env = { ... } table support
  const entry=JSON.stringify(path.join(repo,'server','index.mjs').split(path.sep).join('/'))
  fs.writeFileSync(cfgPath,`[mcp_servers.agent-session-tree]\ncommand = "node"\nargs = [${entry}]\nenv = { SESSION_TREE_HOST = "codex", SESSION_TREE_LANG = "zh-CN", KEEP_ME = "1" }\n`)
  runInst(['--lang','en-US','--workspace',wsA])
  toml=fs.readFileSync(cfgPath,'utf8')
  assert.ok(toml.includes('SESSION_TREE_LANG = "en-US"'))
  assert.ok(toml.includes('SESSION_TREE_WORKSPACE = '+JSON.stringify(wsA.split(path.sep).join('/'))))
  assert.ok(toml.includes('KEEP_ME = "1"'))
  runInst(['--clear-workspace'])
  toml=fs.readFileSync(cfgPath,'utf8')
  assert.ok(!toml.includes('SESSION_TREE_WORKSPACE'))
  assert.ok(toml.includes('KEEP_ME = "1"'))

  // 9. Malformed / foreign agent-session-tree block produces candidate file without clobbering config.toml
  const foreign='[mcp_servers.agent-session-tree]\ncommand = "other"\nargs = ["/unrelated/server.mjs"]\n'
  fs.writeFileSync(cfgPath,foreign)
  runInst(['--lang','en-US'])
  assert.equal(fs.readFileSync(cfgPath,'utf8'),foreign)
  assert.ok(fs.readdirSync(path.dirname(cfgPath)).some(f=>f.startsWith('config.toml.session-tree-')))

  console.log('PASS v2.1.1 BUG 5: Codex reinstall updates lang/workspace/clear-workspace, inline & subtable env, dry-run & candidate safety')
}finally{
  fs.rmSync(tmp,{recursive:true,force:true})
}
