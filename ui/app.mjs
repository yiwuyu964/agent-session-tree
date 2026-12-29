import en from '../shared/i18n/en-US.json'
import zh from '../shared/i18n/zh-CN.json'
import {translator,resolveLanguage} from '../shared/i18n/index.mjs'
import {connect} from './transport.mjs'
const $=id=>document.getElementById(id)
let data,mode,busy=false,send,language,t,pendingLanguage
const collapsed=new Set()
const key=p=>'agent-session-tree:'+p
function pref(p){try{const v=localStorage.getItem(key(p));return ['en-US','zh-CN'].includes(v)?v:undefined}catch{}}
function remember(p,l){try{localStorage.setItem(key(p),l)}catch{}}
function translate(l){
  language=l;t=translator({'en-US':en,'zh-CN':zh},l)
  document.documentElement.lang=l
  document.title=t('app.title')
  document.querySelectorAll('[data-t]').forEach(el=>el.textContent=t(el.dataset.t))
  document.querySelectorAll('[data-p]').forEach(el=>el.placeholder=t(el.dataset.p))
  if(mode)$('submit').textContent=t(['retry','delete','branch'].includes(mode)?'confirm.'+mode:'ui.save')
}
function message(s,error=false){$('message').className=error?'error':'';$('message').textContent=s}
translate(resolveLanguage(navigator.language))
message(t('ui.path'))
for(const h of ['antigravity','claude','codex','deepseek-harness','generic'])$('host').add(new Option(h,h))
async function call(action,args={}){
  if(busy)return
  const workspace=action==='refresh'||!data?$('path').value.trim():data.root
  if(!workspace||!send)return message(t('ui.path'),true)
  busy=true
  message(t('ui.pending'))
  document.querySelectorAll('button').forEach(b=>b.disabled=true)
  try{
    const r=await send({workspace,action,browser:navigator.language,preference:pendingLanguage||pref(workspace),host:$('host').value,...args})
    if(r.isError||!r.structuredContent)throw Error(r.content?.[0]?.text||t('error.request'))
    data=r.structuredContent
    translate(data.language)
    pendingLanguage=undefined
    if(data.manual)remember(data.root,data.manual)
    render(action==='language')
    message(t('ui.ready',{branch:data.current||t('ui.detached'),count:data.nodes.length}))
  }catch(e){message(e.message,true)}
  finally{busy=false;document.querySelectorAll('button').forEach(b=>b.disabled=false)}
}
function button(parent,label,fn,active){
  const b=document.createElement('button')
  b.textContent=label;b.onclick=fn
  if(active)b.className='active'
  parent.append(b)
}
function render(preserve){
  const {nodes,root,selected,readme,doc,handoff}=data
  const n=nodes.find(x=>x.id===selected)
  $('path').value=root
  if(!preserve)$('form').hidden=true
  const tree=$('tree')
  tree.replaceChildren()
  function item(p,id,label){
    const children=nodes.filter(x=>x.parent===id)
    if(!children.length)return button(p,label,()=>call('select',{id}),id===selected)
    const group=document.createElement('details'), summary=document.createElement('summary'),box=document.createElement('div')
    group.open=!collapsed.has(id)
    group.ontoggle=()=>group.open?collapsed.delete(id):collapsed.add(id)
    button(summary,label,()=>call('select',{id}),id===selected)
    group.append(summary,box);p.append(group)
    for(const x of children)item(box,x.id,(x.archived?'['+t('md.archive')+'] ':'')+(x.branch?'⑂ ':'▸ ')+x.name+(x.branch?' · '+x.sessions.length:''))
  }
  item(tree,'',root.split(/[\\/]/).pop()||root)
  $('title').textContent=n?.name||t('ui.workspace')
  $('info').textContent=n?.branch?[n.base+' → '+n.branch,n.status,n.path].join(' · '):root
  $('session').textContent=n?.sessions.length?'':n?.state||''
  for(const s of n?.sessions||[]){
    const row=document.createElement('div')
    row.textContent=[s.host,s.title,s.status,s.id].join(' · ')+' '
    button(row,t('ui.sessionCopy'),()=>copy(s.id))
    $('session').append(row)
  }
  $('markdown').textContent=readme
  $('doc').textContent=doc
  $('transfer').hidden=!handoff
  $('output').value=[handoff?.launchCommand,handoff?.prompt].filter(Boolean).join('\n\n')
  if(n?.pendingAt){
    const snapshot=data
    setTimeout(()=>{if(snapshot===data&&!busy&&$('form').hidden)call('list')},3000)
  }
  const actions=$('actions')
  actions.replaceChildren()
  function open(type){
    mode=type
    $('form').reset();$('form').hidden=false
    $('name').hidden=!['folder','branch'].includes(type)
    $('branch').hidden=$('base').hidden=type!=='branch'
    $('sessionId').hidden=$('sessionTitle').hidden=type!=='attach'
    $('description').hidden=!['folder','branch','edit'].includes(type)
    if(type==='edit')$('description').value=n.description
    translate(language)
  }
  const add=(type,fn)=>button(actions,t('ui.'+type),fn||(()=>open(type)))
  add('folder');add('branch')
  if(n){
    add('edit')
    add(n.archived?'restore':'archive',()=>call('archive',{id:selected,archived:!n.archived}))
    if(n.branch){
      if(n.path)button(actions,t('ui.pathCopy'),()=>copy(n.path))
      add('attach');add('handoff',()=>call('handoff',{id:selected}))
      if(!n.sessions.length)add('retry')
    }
    add('delete')
  }
}
$('cancel').onclick=()=>$('form').hidden=true
$('form').onsubmit=e=>{
  e.preventDefault()
  call(mode,{id:data.selected,name:$('name').value,branch:$('branch').value,base:$('base').value,description:$('description').value,session:$('sessionId').value,title:$('sessionTitle').value})
}
async function copy(value){
  try{await navigator.clipboard.writeText(value);message(t('ui.copied'))}
  catch{$('transfer').hidden=false;$('output').value=value;$('output').select()}
}
$('copy').onclick=()=>copy($('output').value)
$('refresh').onclick=()=>call('refresh')
$('lang').onclick=()=>{
  const next=language==='zh-CN'?'en-US':'zh-CN'
  translate(next)
  if(data)call('language',{language:next,id:data.selected})
  else{pendingLanguage=next;message(t('ui.path'))}
}
connect((v,callServer,web)=>{
  send=callServer
  $('path').readOnly=web
  $('host').value=v.host||'generic'
  translate(resolveLanguage(v.language,navigator.language))
  $('path').value=v.workspace||''
  if(v.workspace)call('refresh')
  else message(v.warning||t('ui.path'))
}).catch(()=>message(t('error.request'),true))
