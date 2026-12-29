import fs from 'node:fs'
import path from 'node:path'
import {randomUUID} from 'node:crypto'
import {setTimeout as sleep} from 'node:timers/promises'
import {probe,root,current,trees,add,check,ref,refresh} from './git.mjs'
import {safe,local} from './security.mjs'
import {t,locale,choose,legacy,fail} from './locale.mjs'
import {languages} from '../../shared/i18n/index.mjs'
import {markdown} from './markdown.mjs'
import {adapter} from './adapters/index.mjs'
function mkdir(p){if(!safe(p))fs.mkdirSync(p,{recursive:true});return p}
function write(file,data){
  safe(file)
  const temp=file+'.'+randomUUID()
  fs.writeFileSync(temp,data,{flag:'wx'})
  fs.renameSync(temp,file)
}
const now=()=>new Date().toISOString()
export function operate(cwd,q={}){
  return locale.run(choose(null,q.browser),()=>run(local(cwd),q))
}
async function run(cwd,q){
  const result=await mutate(cwd,q)
  if(!['branch','retry','external'].includes(q.action))return result
  const target=result.nodes?.find(x=>q.action==='retry'?x.id===q.id:x.branch===q.branch?.trim())
  if(!target?.pendingAt)return result
  // Short-lived CLI hosts terminate their child processes on exit.
  // Release the write lock before waiting for SessionStart/Stop.
  const file=path.join(result.root,'.agent-session','tree.json')
  for(let i=0;i<75;i++){
    await sleep(500)
    const current=JSON.parse(fs.readFileSync(file,'utf8')).nodes.find(x=>x.id===target.id)
    if(!current||current.sessions.some(s=>s.statusCode==='completed'))break
  }
  return mutate(cwd,{...q,action:'list'})
}
async function mutate(cwd,q={}){
  const dir=root(cwd), home=mkdir(path.join(dir,'.agent-session'))
  const ignore=path.join(home,'.gitignore')
  const lock=path.join(home,'.lock')
  for(let i=0;;i++){
    try{fs.mkdirSync(lock);break}catch(e){
      if(e.code!=='EEXIST'||i>=160)fail('error.busy')
      await sleep(100)
    }
  }
  try{
    if(!safe(ignore))write(ignore,'*\n')
    else if(!probe(dir,'check-ignore','--no-index','.agent-session/tree.json'))
      throw Error(t('error.ignore'))
    const cfg=path.join(home,'config.json')
    const config=safe(cfg)?JSON.parse(fs.readFileSync(cfg,'utf8')):{}
    if(q.action==='language'){
      if(!languages.includes(q.language))fail('error.input')
      config.language=q.language
    }
    const remember=!config.language&&languages.includes(q.preference)
    if(remember)config.language=q.preference
    const language=choose(config.language,q.browser)
    locale.enterWith(language)
    const host=adapter(q.host)
    const file=path.join(home,'tree.json')
    const db=safe(file)?JSON.parse(fs.readFileSync(file,'utf8')):{version:2,nodes:[]}
    const nodes=db.nodes
    if(!Array.isArray(nodes)||![1,2].includes(db.version??1))fail('error.index')
    const ids=new Set()
    for(const x of nodes){
      if(!/^[a-f0-9-]{36}$/.test(x.id)||ids.has(x.id.slice(0,13)))fail('error.index')
      ids.add(x.id.slice(0,13))
      x.sessions??=[]
      for(const s of x.sessions){
        s.host??='antigravity'
        s.id??=s.conversationId
        const key=legacy(s.status,['session.active','session.completed','session.created','session.linked'])
        if(key)s.statusCode??=key.slice(8)
        if(s.statusCode)s.status=t('session.'+s.statusCode)
        if(s.titleKey)s.title=t(s.titleKey)
      }
      if(x.descriptionKey)x.description=t(x.descriptionKey)
      if(x.stateKey)x.state=t(x.stateKey)
    }
    for(const item of nodes){
      if(item.pendingAt&&Date.now()-item.pendingAt>=120000){
        item.stateKey='session.unknown';item.state=t(item.stateKey)
        delete item.pendingAt
      }
    }
    const find=id=>nodes.find(x=>x.id===id)
    const children=id=>nodes.filter(x=>x.parent===id)
    const save=()=>write(file,JSON.stringify(db,null,2)+'\n')
    const folder=n=>{
      const parts=[]
      while(n){
        if(!/^[a-f0-9-]{36}$/.test(n.id)||parts.includes(n.id.slice(0,13))) fail('error.index')
        parts.unshift(n.id.slice(0,13))
        n=find(n.parent)
      }
      return parts.reduce((p,id)=>mkdir(path.join(p,id)),home)
    }
    const md=n=>path.join(folder(n),'README.md')
    for(const x of nodes){
      if(x.parent&&!find(x.parent))fail('error.index')
      folder(x)
    }
    if(db.version!==2){
      const backup=mkdir(path.join(mkdir(path.join(home,'backups')),randomUUID()))
      for(const src of [file,md(),...nodes.map(md)]){
        if(!safe(src))continue
        const dest=path.join(backup,path.relative(home,src))
        mkdir(path.dirname(dest))
        fs.copyFileSync(src,dest)
      }
      db.version=2
    }
    if(q.action==='language'||remember)write(cfg,JSON.stringify(config,null,2)+'\n')
    let n=find(q.id),action=q.action||'list'
    if(q.id&&!n)fail('error.node')
    let list=trees(dir)
    let active=find(db.selected)
    const branch=current(cwd)
    if(action==='start'||action==='stop'){
      const bound=nodes.find(x=>x.sessions.some(s=>s.id===q.session&&s.host===host.name))
      n=bound||nodes.find(x=>x.branch===branch)
      if(!n&&branch&&action==='start'){
        const base=['main','master'].find(b=>probe(dir,'rev-parse','--verify',ref(b)))||branch
        n={id:randomUUID(),parent:'',name:branch,branch,base,created:now(),
          descriptionKey:base===branch?'md.root':'md.inferred',description:t(base===branch?'md.root':'md.inferred'),sessions:[],external:true}
        nodes.push(n)
      }
      if(n&&q.session){
        let s=n.sessions.find(s=>s.id===q.session&&s.host===host.name)
        if(!s)n.sessions.push(s={id:q.session,host:host.name,titleKey:q.title||n.pendingAt?undefined:'session.name',title:q.title||(n.pendingAt?'CLI · '+n.branch:t('session.name'))})
        if(n.pendingAt){n.stateKey='session.linked';n.state=t(n.stateKey);delete n.pendingAt}
        s.statusCode=action==='start'?'active':'completed'
        s.status=t('session.'+s.statusCode)
      }
    }
    if(['folder','branch','external'].includes(action)){
      let parent=n
      const b=action==='folder'?'':q.branch?.trim()
      if(action!=='folder')check(dir,b)
      const existing=b&&nodes.find(x=>x.branch===b)
      if(existing){
        if(action==='external')return {}
        fail('error.exists')
      }
      let ancestor=parent
      while(ancestor&&!ancestor.branch)ancestor=find(ancestor.parent)
      const base=q.base?.trim()||ancestor?.branch||branch
      if(action==='external'){
        if(!list.some(t=>t.branch===b))return {}
        parent=nodes.find(x=>x.branch===base)
      }
      if(action==='external')q.description=t('md.external')
      const name=q.name?.trim()||b
      if(!name||name.length>180||/[\r\n]/.test(name))throw Error(t('error.name'))
      n={id:randomUUID(),parent:parent?.id||'',name,branch:b,base:b?base:'',created:now(),
        descriptionKey:action==='external'?'md.external':undefined,description:q.description||'',sessions:[],external:action==='external'}
      if(b){
        if(action==='branch'){
          check(dir,base)
          const wt=mkdir(path.join(home,'worktrees'))
          add(dir,n,path.join(wt,n.id))
          list=trees(dir)
        }
        n.path=list.find(t=>t.branch===b)?.path
        n.fork=probe(dir,'merge-base',ref(base),ref(b))
      }
      nodes.push(n)
      save()
    }
    if(['retry','attach','handoff'].includes(action)&&!n?.branch)fail('error.node')
    if(action==='attach'){
      if(!q.session||nodes.some(x=>x.sessions.some(s=>s.id===q.session&&s.host===host.name)))fail('error.input')
      n.sessions.push({host:host.name,id:q.session,title:q.title||n.name,statusCode:'linked',status:t('session.linked')})
      delete n.pendingAt
      n.stateKey='session.linked';n.state=t(n.stateKey)
    }
    let handoff
    if(action==='handoff'){
      n.path=list.find(x=>x.branch===n.branch)?.path
      if(!n.path)fail('error.checkout')
      handoff=host.handoff(n)
    }
    if(n?.branch&&['branch','external','retry'].includes(action)&&!n.sessions.length){
      n.path=list.find(t=>t.branch===n.branch)?.path
      if(!n.path)fail('error.checkout')
      if(n.pendingAt&&Date.now()-n.pendingAt<120000)fail('error.pending')
      n.stateKey='session.unknown';n.state=t(n.stateKey)
      save()
      let result
      try{result=q.handoffOnly?host.handoff(n):await host.createSession(n,{language})}catch{result={messageKey:'session.failed'}}
      n.stateKey=result.messageKey;n.state=t(n.stateKey)
      if(result.pendingAt)n.pendingAt=result.pendingAt
      if(result.session)n.sessions.push({...result.session,host:host.name,statusCode:'created',status:t('session.created')})
      if(result.prompt)handoff=result
      save()
    }
    if(['edit','archive','delete'].includes(action)){
      if(!n)fail('error.node')
      if(action==='edit'){delete n.descriptionKey;n.description=q.description||''}
      if(action==='archive')n.archived=q.archived??!n.archived
      if(action==='delete'){
        if(children(n.id).length)throw Error(t('error.children'))
        nodes.splice(nodes.indexOf(n),1)
        n=find(n.parent)
      }
    }
    if(!['start','stop','external'].includes(action)){
      if(action!=='list')db.selected=n?.id||''
      active=find(db.selected)
    }else active=n
    const affected=new Set()
    const targets=[n]
    if(action==='stop')targets.push(nodes.find(x=>x.branch===branch))
    for(const target of targets){
      for(let x=target;x&&!affected.has(x);x=find(x.parent))affected.add(x)
    }
    const all=action==='refresh'||db.renderLanguage!==language||!safe(md())
    const line=x=>[x.name,x.archived?'['+t('md.archive')+']':'',x.branch&&((x.base||'?')+' → '+x.branch),x.status,x.description,x.summary].filter(Boolean).join(' · ')
    function outline(id,level=0){
      if(level>nodes.length)fail('error.index')
      return children(id).flatMap(x=>['  '.repeat(level)+'- ['+x.name+']('+path.relative(folder(find(id)),md(x)).split(path.sep).join('/')+') '+line(x),...outline(x.id,level+1)])
    }
    function render(x){
      const dest=md(x)
      const old=safe(dest)?fs.readFileSync(dest,'utf8'):''
      write(dest,markdown(x,dir,outline(x?.id||'').join('\n'),old))
    }
    if(!['list','select'].includes(action)||all){
      const updates=all?nodes:affected
      for(const x of updates){
        if(x.branch)try{refresh(dir,x,list)}catch(e){x.status=t('error.read')+' '+e.message}
      }
      for(const x of updates)render(x)
      render()
      db.renderLanguage=language
    }
    save()
    const doc=md(active)
    const readme=safe(doc)?fs.readFileSync(doc,'utf8').slice(0,90000):t('md.refresh')
    return {language,manual:config.language,host:host.name,handoff,root:dir,current:branch,selected:active?.id||'',doc,readme,
      nodes:nodes.map(({changes,...rest})=>rest)}
  }finally{fs.rmdirSync(lock)}
}
