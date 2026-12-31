import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {operate as mutate,storeDir} from '../lib/store.mjs'
const operate=(dir,q)=>mutate(dir,{...q,host:'generic'})
import {local} from '../lib/security.mjs'
import {operations} from '../lib/core.mjs'
const root=fileURLToPath(new URL('../../',import.meta.url))
const read=f=>fs.readFileSync(path.join(root,f),'utf8')
const [en,zh]=['en-US','zh-CN'].map(l=>JSON.parse(read('shared/i18n/'+l+'.json')))
assert.deepEqual(Object.keys(en).sort(),Object.keys(zh).sort())
for(const k of Object.keys(en)){
  assert.ok(en[k]&&zh[k],k)
  assert.deepEqual(en[k].match(/\{\w+\}/g),zh[k].match(/\{\w+\}/g),k)
  if(k!=='ui.language')assert.doesNotMatch(en[k],/[\u4e00-\u9fff]/)
}
for(const name in operations)assert.ok(en['tool.'+name],name)
for(const file of ['ui/app.mjs','ui/source.html','server/lib/store.mjs','server/lib/tools.mjs','scripts/install.mjs','scripts/doctor.mjs','server/lib/history.mjs','server/lib/markdown.mjs']){
  const src=read(file)
  for(const match of src.matchAll(/(?:\bt\('|data-[tp]="|fail\(')([a-zA-Z]+\.[a-zA-Z]+)['"]/g))assert.ok(en[match[1]],file+' '+match[1])
  assert.doesNotMatch(src,/create-desktop\.mjs|remote\.mjs|enable_git|create_branch/)
}
const base=fs.mkdtempSync(path.join(os.tmpdir(),'ast-safe-'))
const dir=path.join(base,'workspace'),outside=path.join(base,'outside'),baseHome=path.join(dir,'.agent-session'),home=storeDir(dir,'generic')
try{
  fs.mkdirSync(dir);fs.mkdirSync(outside)
  for(const p of [dir+'/../outside','//server/share','\\\\server\\share','relative'])assert.throws(()=>local(p))
  fs.symlinkSync(outside,baseHome,'junction')
  await assert.rejects(operate(dir))
  assert.deepEqual(fs.readdirSync(outside),[])
  fs.unlinkSync(baseHome)
  fs.mkdirSync(baseHome)
  const group=path.join(baseHome,'hosts')
  fs.symlinkSync(outside,group,'junction')
  await assert.rejects(operate(dir))
  assert.deepEqual(fs.readdirSync(outside),[])
  fs.unlinkSync(group)
  fs.mkdirSync(group)
  fs.symlinkSync(outside,home,'junction')
  await assert.rejects(operate(dir))
  assert.deepEqual(fs.readdirSync(outside),[])
  fs.unlinkSync(home)
  const created=await operate(dir,{action:'folder',name:'中文'})
  const folder=path.dirname(path.resolve(dir,created.doc))
  fs.renameSync(folder,folder+'.saved')
  fs.symlinkSync(outside,folder,'junction')
  await assert.rejects(operate(dir,{action:'refresh'}))
  assert.deepEqual(fs.readdirSync(outside),[])
  fs.unlinkSync(folder)
  fs.renameSync(folder+'.saved',folder)
  for(const name of ['config.json','tree.json']){
    const file=path.join(home,name)
    const old=fs.existsSync(file)?fs.readFileSync(file,'utf8'):'{}'
    for(const invalid of ['{','null','[]']){
      fs.writeFileSync(file,invalid)
      await assert.rejects(operate(dir,{action:'refresh'}))
      assert.equal(fs.readFileSync(file,'utf8'),invalid)
      assert.ok(!fs.existsSync(path.join(home,'.lock')))
    }
    fs.writeFileSync(file,old)
  }
  console.log('PASS 5c: bilingual keys, deleted modules, symlinks, traversal, corrupt metadata')
}finally{fs.rmSync(base,{recursive:true,force:true})}
