import fs from 'node:fs'
import path from 'node:path'
import {randomUUID} from 'node:crypto'
import {setTimeout as sleep} from 'node:timers/promises'
import {probe,root,current,trees,add,check,ref,refresh} from './git.mjs'
import {create,startCli} from './conversation.mjs'

function safe(file){
  const st=fs.lstatSync(file,{throwIfNoEntry:false})
  if(st?.isSymbolicLink()) throw Error('拒绝链接路径 '+file)
  return st
}
function mkdir(p){if(!safe(p))fs.mkdirSync(p,{recursive:true});return p}
function write(file,data){
  safe(file)
  const temp=file+'.'+randomUUID()
  fs.writeFileSync(temp,data,{flag:'wx'})
  fs.renameSync(temp,file)
}
const now=()=>new Date().toISOString()
const note='\n<!-- session-tree:notes -->\n'
export async function operate(cwd,q={}){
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
    if(!current||current.sessions.some(s=>s.status==='本轮结束'))break
  }
  return mutate(cwd,{action:'list'})
}
async function mutate(cwd,q={}){
  const dir=root(cwd), home=mkdir(path.join(dir,'.agent-session'))
  const ignore=path.join(home,'.gitignore')
  const lock=path.join(home,'.lock')
  for(let i=0;;i++){
    try{fs.mkdirSync(lock);break}catch(e){
      if(e.code!=='EEXIST'||i>=160)throw Error('索引锁忙，请稍后重试。进程异常退出后可检查 '+lock)
      await sleep(100)
    }
  }
  try{
    if(!safe(ignore))write(ignore,'*\n')
    else if(!probe(dir,'check-ignore','--no-index','.agent-session/tree.json'))
      throw Error('请在仓库 .gitignore 加入 /.agent-session/')
    const file=path.join(home,'tree.json')
    const db=safe(file)?JSON.parse(fs.readFileSync(file,'utf8')):{version:1,nodes:[]}
    const nodes=db.nodes
    for(const item of nodes){
      if(item.pendingAt&&Date.now()-item.pendingAt>=120000){
        item.state='CLI 尚未回填，请核对 agy conversations list 后再重试'
        delete item.pendingAt
      }
    }
    const find=id=>nodes.find(x=>x.id===id)
    const children=id=>nodes.filter(x=>x.parent===id)
    const save=()=>write(file,JSON.stringify(db,null,2)+'\n')
    const folder=n=>{
      const parts=[]
      while(n){
        if(!/^[a-f0-9-]{36}$/.test(n.id)||parts.includes(n.id)) throw Error('索引路径或层级异常')
        parts.unshift(n.id.slice(0,13))
        n=find(n.parent)
      }
      return parts.reduce((p,id)=>mkdir(path.join(p,id)),home)
    }
    const md=n=>path.join(folder(n),'README.md')
    let n=find(q.id),action=q.action||'list'
    if(q.id&&!n)throw Error('节点不存在，请刷新')
    let list=trees(dir)
    let active=find(db.selected)
    const branch=current(cwd)
    if(action==='start'||action==='stop'){
      const bound=nodes.find(x=>x.sessions.some(s=>s.id===q.session))
      n=bound||nodes.find(x=>x.branch===branch)
      if(!n&&branch&&action==='start'){
        const base=['main','master'].find(b=>probe(dir,'rev-parse','--verify',ref(b)))||branch
        n={id:randomUUID(),parent:'',name:branch,branch,base,created:now(),
          description:base===branch?'工作区基线':'自动关联，基线按本地主分支推断',sessions:[],external:true}
        nodes.push(n)
      }
      if(n&&q.session){
        let s=n.sessions.find(s=>s.id===q.session)
        if(!s)n.sessions.push(s={id:q.session,title:q.title||(n.pendingAt?'CLI · '+n.branch:'工作区会话')})
        if(n.pendingAt){n.state='已关联 CLI 会话';delete n.pendingAt}
        s.status=action==='start'?'已启动':'本轮结束'
      }
    }
    if(['folder','branch','external'].includes(action)){
      let parent=n
      const b=action==='folder'?'':q.branch?.trim()
      if(action!=='folder')check(dir,b)
      const existing=b&&nodes.find(x=>x.branch===b)
      if(existing){
        if(action==='external')return {}
        throw Error('分支节点已存在')
      }
      let ancestor=parent
      while(ancestor&&!ancestor.branch)ancestor=find(ancestor.parent)
      const base=q.base?.trim()||ancestor?.branch||branch
      if(action==='external'){
        if(!list.some(t=>t.branch===b))return {}
        parent=nodes.find(x=>x.branch===base)
      }
      const name=q.name?.trim()||b
      if(!name||name.length>180||/[\r\n]/.test(name))throw Error('请填写有效名称')
      n={id:randomUUID(),parent:parent?.id||'',name,branch:b,base:b?base:'',created:now(),
        description:q.description||'',sessions:[],external:action==='external'}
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
    if(action==='retry'&&!n?.branch)throw Error('请选择分支')
    if(n?.branch&&['branch','external','retry'].includes(action)&&!n.sessions.length){
      n.path=list.find(t=>t.branch===n.branch)?.path
      if(!n.path)throw Error('分支未检出，请先恢复工作树')
      if(n.pendingAt&&Date.now()-n.pendingAt<120000)throw Error('会话启动中，请先刷新并核对会话列表')
      n.state='请求已发起，重试前请核对宿主'
      save()
      let result=await create(n)
      if(result.state.startsWith('未创建：缺少')&&process.env.SESSION_TREE_DISABLE_CLI!=='1'){
        result=await startCli(n)
        if(result.pendingAt)n.pendingAt=result.pendingAt
      }
      n.state=result.state
      if(result.session)n.sessions.push(result.session)
      save()
    }
    if(['edit','archive','delete'].includes(action)){
      if(!n)throw Error('请选择节点')
      if(action==='edit')n.description=q.description||''
      if(action==='archive')n.archived=!n.archived
      if(action==='delete'){
        if(children(n.id).length)throw Error('请先处理子节点')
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
    const all=action==='refresh'||!safe(md())
    const line=x=>[x.name,x.archived?'[归档]':'',x.branch&&((x.base||'?')+' → '+x.branch),x.status,x.description,x.summary].filter(Boolean).join(' · ')
    function outline(id,level=0){
      if(level>nodes.length)throw Error('索引存在循环')
      return children(id).flatMap(x=>['  '.repeat(level)+'- ['+x.name+']('+path.relative(folder(find(id)),md(x)).split(path.sep).join('/')+') '+line(x),...outline(x.id,level+1)])
    }
    function render(x){
      const dest=md(x)
      const old=safe(dest)?fs.readFileSync(dest,'utf8').replace(/\r\n/g,'\n'):''
      const notes=old.includes(note)?old.slice(old.lastIndexOf(note)+note.length):old||'## 手工备注\n'
      const body=['# '+(x?.name||path.basename(dir)),x?x.description:dir]
      if(x)body.push('节点时间 '+x.created+(x.archived?' · 已归档':''))
      if(x?.branch)body.push('## 分支信息','分支 '+x.branch+' · '+x.status,'Worktree '+(x.path||'未检出'),
        '父分支 '+(x.base||'未知'),'首次记录的 merge-base '+(x.fork||'未知'),
        (x.external?'发现时间 ':'创建时间 ')+x.created,'## 改动摘要',x.summary||'',x.changes||'',
        '## Agent 会话',x.sessions.map(s=>'- '+s.title+' · '+s.id+' · '+s.status).join('\n')||x.state||'无')
      body.push('## 子目录与分支拓扑',outline(x?.id||'').join('\n')||'无')
      write(dest,body.join('\n\n')+'\n'+note+notes)
    }
    if(!['list','select'].includes(action)||all){
      const updates=all?nodes:affected
      for(const x of updates){
        if(x.branch)try{refresh(dir,x,list)}catch(e){x.status='读取失败 '+e.message}
      }
      for(const x of updates)render(x)
      render()
    }
    save()
    const doc=md(active)
    const readme=safe(doc)?fs.readFileSync(doc,'utf8').slice(0,90000):'请刷新以生成文档'
    return {root:dir,current:branch,selected:active?.id||'',doc,readme,
      nodes:nodes.map(({changes,...rest})=>rest)}
  }finally{fs.rmdirSync(lock)}
}
