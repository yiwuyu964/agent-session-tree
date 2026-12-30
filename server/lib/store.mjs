import fs from 'node:fs'
import path from 'node:path'
import {randomUUID} from 'node:crypto'
import {setTimeout as sleep} from 'node:timers/promises'
import {workspaceRoot as root} from './mode.mjs'
import {current} from './git.mjs'
import {safe,local,normalizeSessionId} from './security.mjs'
import {t,locale,choose,legacy,fail} from './locale.mjs'
import {languages} from '../../shared/i18n/index.mjs'
import {markdown} from './markdown.mjs'
import {adapter} from './adapters/index.mjs'

function mkdir(p){if(!safe(p))fs.mkdirSync(p,{recursive:true});return p}
function write(file,data){
  if(safe(file)&&fs.readFileSync(file,'utf8')===data)return
  const temp=file+'.'+randomUUID()
  try{
    fs.writeFileSync(temp,data,{flag:'wx'})
    fs.renameSync(temp,file)
  }finally{try{fs.unlinkSync(temp)}catch{}}
}
const now=()=>new Date().toISOString()

export function operate(cwd,q={}){
  return locale.run(choose(null,q.browser),()=>mutate(local(cwd),q))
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
  let moved
  try{
    if(!safe(ignore))write(ignore,'*\n')
    const cfg=path.join(home,'config.json')
    const config=safe(cfg)?JSON.parse(fs.readFileSync(cfg,'utf8')):{}
    if(!config||typeof config!=='object'||Array.isArray(config))fail('error.index')
    const allowedIntervals=[0,5,10,30,60]
    let configChanged=false
    if(q.action==='language'){
      if(!languages.includes(q.language))fail('error.input')
      config.language=q.language
      configChanged=true
    }
    if(q.action==='interval'){
      if(!allowedIntervals.includes(q.interval))fail('error.input')
      config.refreshInterval=q.interval
      configChanged=true
    }
    const refreshInterval=allowedIntervals.includes(config.refreshInterval)?config.refreshInterval:10
    const remember=!config.language&&languages.includes(q.preference)
    if(remember){config.language=q.preference;configChanged=true}
    const language=choose(config.language,q.browser)
    locale.enterWith(language)

    const host=adapter(q.host)
    const file=path.join(home,'tree.json')
    const db=safe(file)?JSON.parse(fs.readFileSync(file,'utf8')):{version:2,nodes:[]}
    const nodes=db?.nodes
    if(!Array.isArray(nodes)||![1,2].includes(db.version??1))fail('error.index')
    db.dismissed??=[]
    if(!Array.isArray(db.dismissed)||db.dismissed.some(x=>typeof x!=='string'))fail('error.index')
    const migrating=db.version!==2

    const ids=new Set()
    for(const x of nodes){
      if(!x||typeof x.id!=='string'||!/^[a-f0-9-]{36}$/.test(x.id)||ids.has(x.id.slice(0,13)))fail('error.index')
      ids.add(x.id.slice(0,13))
      x.kind??=x.branch?'branch':'folder'
      if(!['branch','folder','session'].includes(x.kind))fail('error.index')
      x.parent??=''
      x.path??=dir
      x.sessions??=[]
      if(!Array.isArray(x.sessions))fail('error.index')
      for(const s of x.sessions){
        if(!s||typeof (s.id??s.conversationId)!=='string')fail('error.index')
        s.host??='antigravity'
        s.id??=s.conversationId
        const key=legacy(s.status,['session.active','session.completed','session.created','session.linked'])
        if(key)s.statusCode??=key.slice(8)
        if(s.statusCode)s.status=t('session.'+s.statusCode)
        if(s.titleKey)s.title=t(s.titleKey)
      }
      if(x.descriptionKey)x.description=t(x.descriptionKey)
    }

    const find=id=>nodes.find(x=>x.id===id)
    const children=id=>nodes.filter(x=>x.parent===id)
    const save=()=>write(file,JSON.stringify(db,null,2)+'\n')
    const folder=(n,create=true)=>{
      const parts=[]
      while(n){
        if(!/^[a-f0-9-]{36}$/.test(n.id)||parts.includes(n.id.slice(0,13)))fail('error.index')
        parts.unshift(n.id.slice(0,13))
        n=find(n.parent)
      }
      return parts.reduce((p,id)=>create?mkdir(path.join(p,id)):path.join(p,id),home)
    }
    const md=n=>path.join(folder(n),'README.md')
    for(const x of nodes){
      if(x.parent&&!find(x.parent))fail('error.index')
      folder(x,false)
    }
    for(const x of nodes){
      safe(md(x))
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

    let unpacked=false
    for(const x of [...nodes]){
      if(x.sessions.length>1){
        const bundled=x.sessions
        x.kind='folder'
        x.sessions=[]
        for(const s of bundled){
          const cleanTitle=(s.title||'').trim()
          const displayName=cleanTitle||t('session.name')+' · '+s.id.slice(0,8)
          const item={...s,title:displayName}
          delete item.titleKey
          nodes.push({
            id:randomUUID(),
            kind:'session',
            path:dir,
            parent:x.id,
            name:displayName,
            autoTitle:!cleanTitle||!!s.titleKey||undefined,
            description:'',
            created:x.created||now(),
            sessions:[item]
          })
        }
        unpacked=true
      }
    }
    let n=find(q.id),action=q.action||'list'
    if(q.id&&!n)fail('error.node')
    if(action==='search'){
      const term=q.query.trim().toLowerCase()
      const matches=nodes.filter(x=>{
        const fields=[x.name,x.description,x.summary,...x.sessions.flatMap(s=>[s.title,s.id,s.summary])]
        if(fields.some(v=>typeof v==='string'&&v.toLowerCase().includes(term)))return true
        const p=md(x)
        if(!safe(p))return false
        const doc=fs.readFileSync(p,'utf8')
        const notes=doc.split(/^<!-- session-tree:notes -->[ \t]*\r?$/m).slice(1).join('\n')
        return notes.toLowerCase().includes(term)
      }).map(x=>x.id)
      return {matches}
    }
    if(configChanged)write(cfg,JSON.stringify(config,null,2)+'\n')
    let active=find(db.selected)
    // Purely read-only Git branch display (never mutates Git or fails on non-Git dirs).
    const branch=safe(path.join(dir,'.git'))?current(dir):''
    let changed=unpacked
    const normDismissed=k=>{
      const i=k.indexOf(':')
      if(i<0)return k
      const id=normalizeSessionId(k.slice(i+1))
      return id?k.slice(0,i+1)+id:k
    }

    function upsertSession(rawId,title,statusCode){
      const sessionId=normalizeSessionId(rawId)
      if(!sessionId)return null
      const key=host.name+':'+sessionId
      if(db.dismissed.some(k=>normDismissed(k)===key))return null
      const existing=nodes.find(x=>x.sessions.some(s=>normalizeSessionId(s.id)===sessionId&&s.host===host.name))
      if(existing){
        const s=existing.sessions.find(s=>normalizeSessionId(s.id)===sessionId&&s.host===host.name)
        const nextStatus=statusCode||s.statusCode||'linked'
        if(s.statusCode!==nextStatus){
          s.statusCode=nextStatus
          s.status=t('session.'+nextStatus)
          changed=true
        }
        if(title&&existing.kind==='session'&&existing.autoTitle){
          existing.name=title
          delete existing.autoTitle
          s.title=title
          delete s.titleKey
          changed=true
        }
        return existing
      }
      const cleanTitle=(title||'').trim()
      const displayName=cleanTitle||t('session.name')+' · '+sessionId.slice(0,8)
      const created={
        id:randomUUID(),
        kind:'session',
        path:dir,
        parent:'',
        name:displayName,
        autoTitle:!cleanTitle||undefined,
        description:'',
        created:now(),
        sessions:[{
          id:sessionId,
          host:host.name,
          title:displayName,
          statusCode:statusCode||'active',
          status:t('session.'+(statusCode||'active'))
        }]
      }
      nodes.push(created)
      changed=true
      return created
    }

    if(action==='collect'||action==='stop'){
      const activeSession=normalizeSessionId(q.session)
      const list=Array.isArray(q.discovered)?q.discovered:[]
      for(const item of list){
        const itemId=normalizeSessionId(item?.id)
        if(itemId&&itemId!==activeSession)upsertSession(itemId,item.title,item.status||'completed')
      }
      if(activeSession)n=upsertSession(activeSession,q.title,action==='stop'?'completed':'active')
      if(!changed&&!migrating&&safe(file)&&db.renderLanguage===language&&safe(md()))return {
        root:dir,current:branch,language,refreshInterval,nodes,selected:active?.id||'',
        readme:safe(md(active))?fs.readFileSync(md(active),'utf8'):'',
        doc:path.relative(dir,md(active))
      }
    }

    if(action==='folder'){
      const parent=n?.kind==='folder'?n:find(n?.parent)
      const name=q.name?.trim()
      if(!name||name.length>180||/[\r\n]/.test(name))fail('error.name')
      n={id:randomUUID(),kind:'folder',parent:parent?.id||'',name,path:dir,created:now(),description:q.description||'',sessions:[]}
      nodes.push(n)
      changed=true
    }

    if(action==='move'){
      if(!n)fail('error.node')
      const targetId=q.parent||''
      if(targetId){
        const target=find(targetId)
        if(!target||target.kind!=='folder')fail('error.moveTarget')
        for(let p=target;p;p=find(p.parent)){
          if(p.id===n.id)fail('error.moveCycle')
        }
      }
      if(n.parent!==targetId){
        const from=folder(n)
        const to=path.join(folder(find(targetId)),n.id.slice(0,13))
        if(safe(to))fail('error.moveConflict')
        fs.renameSync(from,to)
        moved={from,to}
        n.parent=targetId
        changed=true
      }
    }

    if(action==='attach'){
      const sessionId=normalizeSessionId(q.session)
      if(!sessionId||nodes.some(x=>x.sessions.some(s=>normalizeSessionId(s.id)===sessionId&&s.host===host.name)))fail('error.input')
      db.dismissed=db.dismissed.filter(k=>normDismissed(k)!==host.name+':'+sessionId)
      if(n&&n.kind==='branch'&&!n.sessions.length){
        n.sessions.push({host:host.name,id:sessionId,title:q.title?.trim()||n.name,statusCode:'linked',status:t('session.linked')})
      }else{
        const parentId=n?.kind==='folder'?n.id:(n?.parent||'')
        const displayName=q.title?.trim()||t('session.name')+' · '+sessionId.slice(0,8)
        n={id:randomUUID(),kind:'session',path:dir,parent:parentId,name:displayName,description:'',created:now(),
          sessions:[{host:host.name,id:sessionId,title:displayName,statusCode:'linked',status:t('session.linked')}]}
        nodes.push(n)
      }
      changed=true
    }

    if(['edit','archive','delete'].includes(action)){
      if(!n)fail('error.node')
      if(action==='edit'){
        if(q.name!==undefined){
          if(!q.name.trim()||q.name.length>180||/[\r\n]/.test(q.name))fail('error.name')
          n.name=q.name.trim()
          delete n.autoTitle
        }
        if(q.description!==undefined){delete n.descriptionKey;n.description=q.description}
        changed=true
      }
      if(action==='archive'){n.archived=q.archived??!n.archived;changed=true}
      if(action==='delete'){
        if(children(n.id).length)fail('error.children')
        for(const s of n.sessions||[]){
          const sid=normalizeSessionId(s.id)
          if(!sid)continue
          const k=(s.host||host.name)+':'+sid
          if(!db.dismissed.some(x=>normDismissed(x)===k))db.dismissed.push(k)
        }
        nodes.splice(nodes.indexOf(n),1)
        n=find(n.parent)
        changed=true
      }
    }

    if(!['collect','stop','interval'].includes(action)){
      if(!['list','refresh','language'].includes(action)||q.id!==undefined)db.selected=n?.id||''
      active=find(db.selected)
    }else active=n||active

    const affected=new Set()
    for(let p=n;p;p=find(p.parent))affected.add(p)
    const rerender=db.renderLanguage!==language||!safe(md())
    const all=['refresh','language','move'].includes(action)||rerender||migrating||unpacked||!!q.discovered?.length
    const targets=all?nodes:[...affected]
    const tree=(id,depth=0)=>children(id).map(c=>{
      const tag=c.kind==='folder'?'['+t('md.folder')+']':c.sessions.length?'['+c.sessions.length+']':''
      return '  '.repeat(depth)+'- '+c.name+(tag?' '+tag:'')+(c.archived?' ('+t('md.archive')+')':'')+'\n'+tree(c.id,depth+1)
    }).join('')

    if(all||changed||!safe(file)){
      for(const x of targets){
        const p=md(x)
        write(p,markdown(x,dir,tree(x.id).trimEnd(),safe(p)?fs.readFileSync(p,'utf8'):''))
      }
      if(all||changed||!safe(md())){
        const p=md()
        write(p,markdown(null,dir,tree('').trimEnd(),safe(p)?fs.readFileSync(p,'utf8'):''))
      }
      db.renderLanguage=language
    }
    if(all||changed||action==='select'||!safe(file))save()
    moved=null

    const doc=md(active)
    return {
      root:dir,current:branch,language,refreshInterval,manual:q.action==='language'?language:undefined,
      nodes,selected:active?.id||'',
      readme:safe(doc)?fs.readFileSync(doc,'utf8'):t('md.refresh'),
      doc:path.relative(dir,doc)
    }
  } finally {
    try{if(moved)fs.renameSync(moved.to,moved.from)}
    finally{fs.rmdirSync(lock)}
  }
}
