import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {randomUUID} from 'node:crypto'
import {doctor} from './doctor.mjs'
import {local,safe} from '../server/lib/security.mjs'
import {choose,t} from '../server/lib/locale.mjs'

const args=process.argv.slice(2)
const has=k=>args.includes('--'+k)
const opt=(k,d)=>has(k)?args[args.indexOf('--'+k)+1]:d
const lang=opt('lang',choose())
process.env.SESSION_TREE_LANG=lang
const target=opt('target','antigravity')
const dry=has('dry-run')
const src=path.dirname(fileURLToPath(new URL('../package.json',import.meta.url)))
const home=local(opt('home',os.homedir()))
const workspace=has('workspace')?local(opt('workspace')):null
const dir=path.join(home,'.agent-session-tree')
const stamp=Date.now()+'-'+randomUUID().slice(0,8)
const join=path.join
const read=file=>fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'')
const json=obj=>JSON.stringify(obj,null,2)+'\n'
const unix=p=>p.split(path.sep).join('/')
function ensure(file){
  let p=path.dirname(file)
  while(!safe(p)&&p!==path.dirname(p))p=path.dirname(p)
  local(p)
  if(!dry)fs.mkdirSync(path.dirname(file),{recursive:true})
}
function write(file,value){
  ensure(file)
  if(safe(file)){
    if(read(file)===value)return
    const backup=file+'.bak-'+stamp
    console.log(t('install.backup'),backup)
    if(!dry)fs.copyFileSync(file,backup,fs.constants.COPYFILE_EXCL)
  }
  console.log(t('install.write'),file)
  if(!dry){
    const tmp=file+'.'+randomUUID()
    fs.writeFileSync(tmp,value,{flag:'wx',mode:0o600})
    fs.renameSync(tmp,file)
  }
}
function candidate(file,text){
  console.log(t('install.candidate'),file)
  write(file+'.session-tree-'+stamp,text)
}
function merge(file,text,kind){
  ensure(file)
  const old=safe(file)?read(file):''
  if(kind==='toml'){
    if(old.includes(text.trim()))return
    if(/^\s*\[.*mcp_servers.*agent-session-tree/m.test(old))return candidate(file,text)
    return write(file,old.trimEnd()+'\n\n'+text)
  }
  if(kind==='guide'){
    const start='<!-- session-tree:start -->',end='<!-- session-tree:end -->'
    const block=start+'\n'+text.trim()+'\n'+end
    if(old.includes(start)||old.includes(end)){
      if(!old.includes(block))candidate(file,block)
      return
    }
    return write(file,(old?old.trimEnd()+'\n\n':'')+block+'\n')
  }
  let obj
  try{
    obj=JSON.parse(old||'{}')
    if(!obj||typeof obj!=='object'||Array.isArray(obj))throw Error()
    const incoming=JSON.parse(text)
    if(kind==='hooks'){
      obj.hooks??={}
      if(Array.isArray(obj.hooks))throw Error()
      for(const [k,items] of Object.entries(incoming.hooks)){
        const dest=obj.hooks[k]??=[]
        if(!Array.isArray(dest))throw Error()
        for(const item of items)if(!dest.some(x=>json(x)===json(item)))dest.push(item)
      }
    }else{
      obj.mcpServers??={}
      if(Array.isArray(obj.mcpServers))throw Error()
      const name='agent-session-tree'
      if(Object.hasOwn(obj.mcpServers,name)&&json(obj.mcpServers[name])!==json(incoming.mcpServers[name]))throw Error()
      obj.mcpServers[name]=incoming.mcpServers[name]
    }
  }catch{return candidate(file,text)}
  write(file,json(obj))
}
function deploy(dest,ag){
  if(has('config-only'))return src
  if(path.relative(dest,src)==='')return src
  ensure(dest)
  if(safe(dest)&&!has('upgrade')&&!dry)throw Error(t('install.exists')+' '+dest)
  console.log(t('install.write'),dest)
  if(dry)return dest
  const stage=dest+'.stage-'+stamp
  fs.mkdirSync(stage)
  for(const f of ['server','hooks','shared','ui','scripts','hosts','skills','plugin.json','hooks.json','mcp_config.json','package.json','install.ps1','install.sh','gitignore.template']){
    fs.cpSync(join(src,f),join(stage,f),{recursive:true,filter:p=>!['node_modules','.agent-session','.git'].includes(path.basename(p))&&!fs.lstatSync(p).isSymbolicLink()})
  }
  if(ag){
    const cfg=join(stage,'mcp_config.json')
    const conf=JSON.parse(read(cfg))
    conf.mcpServers.tree.env.SESSION_TREE_LANG=lang
    if(workspace)conf.mcpServers.tree.env.SESSION_TREE_WORKSPACE=workspace
    fs.writeFileSync(cfg,json(conf))
    if(lang==='en-US'){
      const file=join(stage,'plugin.json')
      const plugin=JSON.parse(read(file))
      Object.assign(plugin,{displayName:t('app.title'),description:t('tool.open'),suggestedPrompts:[t('tool.open'),t('tool.refresh')]})
      fs.writeFileSync(file,json(plugin))
    }
  }
  const cwd=join(stage,'server')
  const options={stdio:'inherit',cwd}
  const install=['ci','--ignore-scripts','--no-audit','--no-fund','--prefer-offline']
  if(process.platform==='win32')execFileSync('cmd.exe',['/d','/c','npm.cmd',...install],options)
  else execFileSync('npm',install,options)
  execFileSync(process.execPath,['build.mjs'],options)
  if(has('verify'))execFileSync(process.execPath,['test.mjs'],options)
  let backup
  if(safe(dest)){
    backup=join(dir,'backups',path.basename(dest)+'-'+stamp)
    ensure(backup)
    console.log(t('install.backup'),backup)
    fs.renameSync(dest,backup)
  }
  try{fs.renameSync(stage,dest)}catch(e){if(backup)fs.renameSync(backup,dest);throw e}
  return dest
}
function install(){
  if(has('help'))return console.log(t('install.help'))
  if(!['all','antigravity','claude','codex','deepseek-harness','generic','chatgpt'].includes(target)||!['en-US','zh-CN'].includes(lang))throw Error(t('install.help'))
  console.log(dry?t('install.preview'):t('install.test'),doctor(),process.version)
  const use=h=>target==='all'||target===h
  const ag=opt('plugin-dir',join(home,'.gemini','config','plugins'))
  if(use('antigravity')){
    if(has('config-only'))write(join(dir,'templates','antigravity.json'),read(join(src,'mcp_config.json')))
    else deploy(join(local(ag,false),'agent-session-tree'),true)
  }
  if(target==='antigravity')return
  const root=deploy(join(dir,target==='codex'?'codex-runtime':'runtime'),false)
  if(target==='codex'){
    const configDir=process.env.CODEX_HOME&&!has('home')?local(process.env.CODEX_HOME):join(home,'.codex')
    const cfg=join(configDir,'config.toml')
    const node=unix(process.execPath),runtime=unix(root)
    if(/[&|<>$%\x60"!\r\n]/.test(node+runtime))throw Error(t('error.path'))
    const hooks=read(join(src,'hosts/codex/hooks.json')).replaceAll('{{ROOT}}',runtime).replaceAll('{{NODE}}',node)
    const old=safe(cfg)?read(cfg):''
    const marker='[mcp_servers.agent-session-tree]'
    const start=old.indexOf(marker)
    const entry=JSON.stringify(runtime+'/server/index.mjs')
    if(start===-1){
      const env={SESSION_TREE_HOST:'codex',SESSION_TREE_LANG:lang}
      if(workspace)env.SESSION_TREE_WORKSPACE=unix(workspace)
      const pairs=Object.entries(env).map(([k,v])=>k+' = '+JSON.stringify(v)).join('\n')
      write(cfg,old.trimEnd()+'\n\n'+marker+'\ncommand = '+JSON.stringify(node)+'\nargs = ['+entry+']\n\n[mcp_servers.agent-session-tree.env]\n'+pairs+'\n')
    }else{
      const part=old.slice(start).split(/\r?\n(?=\[)/)[0]
      const found=part.match(/^args\s*=\s*\[\s*(['"])([^'"\r\n]+)\1\s*\]/m)
      if(!found||![root,join(dir,'runtime')].some(p=>path.resolve(found[2])===path.join(p,'server','index.mjs')))throw Error(t('install.candidate')+' '+cfg)
      write(cfg,old.slice(0,start)+part.replace(found[0],'args = ['+entry+']')+old.slice(start+part.length))
    }
    merge(join(configDir,'hooks.json'),hooks,'hooks')
    write(join(home,'.agents','skills','session-tree','SKILL.md'),read(join(src,'hosts/codex/SKILL.md')))
    return
  }
  const template=f=>{
    const raw=read(join(src,'hosts',f))
    if(f.endsWith('.md'))return raw
    const escape=p=>JSON.stringify(unix(p)).slice(1,-1)
    return raw.replaceAll('{{ROOT}}',()=>escape(root)).replaceAll('{{LANG}}',lang).replaceAll('{{WORKSPACE}}',()=>workspace?escape(workspace):'{{WORKSPACE}}')
  }
  const templates=join(dir,'templates')
  const apply=(f,out,kind)=>workspace?merge(out,template(f),kind):write(join(templates,f),template(f))
  if(use('claude')){
    if(/[&|<>$%\x60"!]/.test(root))throw Error(t('error.path'))
    for(const [f,kind] of [['.mcp.json','mcp'],['.claude/settings.json','hooks'],['CLAUDE.md','guide']])apply('claude/'+f,join(workspace||templates,f),kind)
    const desktop=process.platform==='darwin'?join(home,'Library','Application Support'):process.platform==='win32'?join(home,'AppData','Roaming'):join(home,'.config')
    apply('claude/claude_desktop_config.json',join(desktop,'Claude','claude_desktop_config.json'),'mcp')
  }
  if(use('codex')){
    apply('codex/config.toml',join(home,'.codex','config.toml'),'toml')
    apply('codex/AGENTS.md',join(workspace||templates,'AGENTS.md'),'guide')
  }
  if(use('deepseek-harness'))for(const f of ['mcp.json','SYSTEM_PROMPT.md'])write(join(templates,'deepseek-harness',f),template('deepseek-harness/'+f))
  if(use('generic')||use('chatgpt'))for(const f of ['mcp.json','cursor.json','windsurf.json'])write(join(templates,'generic',f),template('generic/'+f))
  if(use('chatgpt'))write(join(templates,'chatgpt','README.md'),template('chatgpt/README.md'))
}
try{install();if(!dry&&!has('help'))console.log(t('install.done'))}catch(e){console.error(e.message);process.exitCode=1}
