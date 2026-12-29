import en from '../shared/i18n/en-US.json'
import zh from '../shared/i18n/zh-CN.json'
import {translator,resolveLanguage} from '../shared/i18n/index.mjs'
import {connect} from './transport.mjs'
import {sessionUrl,threadUrl} from '../shared/codex-link.mjs'

let codexPanel=false,hostOpenLink=null
const $=id=>document.getElementById(id)
let data,mode,busy=false,send,language,t,pendingLanguage,follow=false,probing=false,defaultHost='generic',refreshSeconds=10
const collapsed=new Set()
const intervalOptions=[0,5,10,30,60]
let revision=0,savingInterval=false
function renderIntervalOptions(){
  const sel=$('interval')
  sel.replaceChildren()
  sel.title=t('ui.autoRefresh')
  sel.setAttribute('aria-label',t('ui.autoRefresh'))
  for(const sec of intervalOptions){
    sel.add(new Option(sec===0?t('ui.refreshOff'):sec+'s',String(sec)))
  }
  sel.value=String(refreshSeconds)
}
const key=p=>'agent-session-tree:'+p
function pref(p){try{const v=localStorage.getItem(key(p));return ['en-US','zh-CN'].includes(v)?v:undefined}catch{}}
function remember(p,l){try{localStorage.setItem(key(p),l)}catch{}}

function translate(l){
  language=l;t=translator({'en-US':en,'zh-CN':zh},l)
  document.documentElement.lang=l
  document.title=t('app.title')
  document.querySelectorAll('[data-t]').forEach(el=>el.textContent=t(el.dataset.t))
  document.querySelectorAll('[data-p]').forEach(el=>el.placeholder=t(el.dataset.p))
  $('more').title=t('ui.more');$('more').setAttribute('aria-label',t('ui.more'))
  $('refresh').prepend(icon('refresh'))
  renderIntervalOptions()
  if(mode)formLabels()
}
function message(s,error=false){$('message').className=error?'error':'';$('message').textContent=s}
translate(resolveLanguage(navigator.language))
for(const h of ['antigravity','claude','codex','deepseek-harness','generic'])$('host').add(new Option(h,h))

async function openConversation(nodeId,s){
  if(!s)return
  if(codexPanel&&threadUrl(s)){
    try{
      const r=await send({action:'openCodexThread',id:nodeId,session:s.id})
      if(!r.structuredContent?.success)throw Error()
      message(t('ui.threadSent'))
      return
    }catch{message(t('error.request'),true);return}
  }
  await copy(s.title||s.id,t('ui.titleCopied'))
}

async function call(action,args={},automatic=false){
  if(busy)return
  const workspace=automatic?undefined:action==='refresh'||!data?$('path').value.trim():data.root
  if((!automatic&&!workspace)||!send)return message(t('ui.path'),true)
  busy=true
  revision++
  $('interval').disabled=true
  message('')
  document.querySelectorAll('button').forEach(b=>b.disabled=true)
  const timer=setTimeout(()=>message(t('ui.pending')),450)
  try{
    const r=await send({workspace,action,browser:navigator.language,preference:pendingLanguage||(workspace?pref(workspace):undefined),host:$('host').value,...args})
    if(r.isError||!r.structuredContent)throw Error(r.content?.[0]?.text||t('error.request'))
    if(data?.root!==r.structuredContent.root){
      collapsed.clear()
      $('docs').open=$('sessions').open=false
    }
    data=r.structuredContent
    if(intervalOptions.includes(data.refreshInterval)&&data.refreshInterval!==refreshSeconds){
      refreshSeconds=data.refreshInterval
      scheduleAutoRefresh()
    }
    translate(data.language)
    pendingLanguage=undefined
    if(data.manual)remember(data.root,data.manual)
    if(action==='select')$('docs').open=$('sessions').open=false
    render(action==='language')
    message(data.warning||(action==='refresh'&&args.manual?t('ui.refreshDone'):''),!!data.warning)
  }catch(e){message(e.message,true)}
  finally{clearTimeout(timer);busy=false;$('interval').disabled=savingInterval;document.querySelectorAll('button').forEach(b=>b.disabled=false)}
}

function text(value){const el=document.createElement('span');el.textContent=value;return el}
function icon(name){
  const paths={
    refresh:'M20 10a8 8 0 1 0-2 8 M20 4v6h-6',
    folder:'M3 6a2 2 0 0 1 2-2h5l3 3h6a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z',
    chat:'M7 18l-4 3V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2Z',
    arrow:'M9 6l6 6-6 6',
    jump:'M6 18 18 6 M7 6h11v11',
    move:'M4 12h16 M14 6l6 6-6 6'
  }
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  const p=document.createElementNS(svg.namespaceURI,'path')
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true')
  p.setAttribute('d',paths[name]);svg.append(p);return svg
}
function button(parent,label,fn,cls=''){
  const b=document.createElement('button')
  b.type='button';b.className=cls;b.textContent=label
  b.onclick=e=>{e.stopPropagation();$('menu').open=false;fn()}
  parent.append(b)
  return b
}
const current=()=>data.nodes.find(x=>x.id===data.selected)

function primarySession(n){
  if(!n?.sessions?.length)return null
  return n.sessions[n.sessions.length-1]
}

function tree(){
  const {nodes,selected,root}=data
  $('tree').replaceChildren()
  function item(p,x){
    const id=x?.id||'',children=nodes.filter(y=>y.parent===id)
    const row=document.createElement('div')
    row.className='node'+(id===selected?' selected':'')
    p.append(row)
    const box=document.createElement('div')
    if(children.length){
      box.className='children';box.hidden=collapsed.has(id)
      p.append(box)
      const toggle=button(row,'',()=>{
        box.hidden=!box.hidden
        box.hidden?collapsed.add(id):collapsed.delete(id)
        toggle.setAttribute('aria-expanded',String(!box.hidden))
      },'arrow')
      toggle.append(icon('arrow'));toggle.setAttribute('aria-label',t('ui.toggle'))
      toggle.setAttribute('aria-expanded',String(!box.hidden))
    }else{const space=text('');space.className='spacer';row.append(space)}
    const name=x?.name||root.split(/[\\/]/).pop()||root
    const isFolder=!x||x.kind==='folder'
    const s=primarySession(x)
    const pick=button(row,'',()=>call('select',{id}),'pick')
    pick.append(icon(isFolder?'folder':'chat'),text(name))
    pick.title=name
    if(id===selected)pick.setAttribute('aria-current','true')
    if(x?.archived){
      const badge=document.createElement('small')
      badge.textContent=t('md.archive')
      pick.append(badge)
    }else if(isFolder&&children.length){
      const count=document.createElement('small')
      count.textContent=children.length
      pick.append(count)
    }else if(s&&codexPanel&&threadUrl(s)){
      pick.append(icon('jump'))
    }
    for(const child of children)item(box,child)
  }
  item($('tree'))
  $('empty').hidden=nodes.length>0
}

function populateMoveTargets(nodeId){
  const select=$('parentSelect')
  select.replaceChildren()
  select.add(new Option(t('ui.rootFolder'),''))
  const excluded=new Set([nodeId])
  let added=true
  while(added){
    added=false
    for(const item of data.nodes){
      if(excluded.has(item.parent)&&!excluded.has(item.id)){excluded.add(item.id);added=true}
    }
  }
  function addFolders(parentId,prefix=''){
    for(const item of data.nodes.filter(x=>x.parent===parentId&&!excluded.has(x.id))){
      if(item.kind==='folder')select.add(new Option(prefix+item.name,item.id))
      addFolders(item.id,prefix+item.name+' / ')
    }
  }
  addFolders('')
  select.value=current()?.parent||''
}

function formLabels(){
  $('descriptionLabel').textContent=t('ui.description')
  $('description').placeholder=t('ui.optional')
  $('description').required=false
  $('formTitle').textContent=t('ui.'+mode)
  $('submit').textContent=t('ui.'+(mode==='folder'?'create':mode==='edit'?'save':mode))
  $('submit').className=mode==='delete'?'danger':'primary'
  const hint={delete:'localRemove'}[mode]
  $('hint').textContent=hint?t('ui.'+hint):''
}

function open(type){
  mode=type
  $('form').reset();$('host').value=defaultHost
  const visible={
    folder:['name','description'],
    move:['parentSelect'],
    edit:['name','description'],
    attach:['sessionId','sessionTitle','host'],
    delete:[]
  }[mode]
  for(const el of $('form').querySelectorAll('input,textarea,select')){
    el.parentElement.hidden=!visible.includes(el.id)
    el.required=visible.includes(el.id)&&(['sessionId'].includes(el.id)||el.id==='name'&&['folder','edit'].includes(mode))
  }
  const label=$('name').previousElementSibling
  label.dataset.t=mode==='folder'?'ui.folderName':'ui.name'
  label.textContent=t(label.dataset.t)
  $('name').placeholder=$('name').required?'':t('ui.optional')
  if(mode==='edit'){$('description').value=current().description||'';$('name').value=current().name||''}
  if(mode==='move')populateMoveTargets(current().id)
  formLabels()
  $('form').hidden=false
  $(visible[0]||'cancel').focus()
}

function render(preserve){
  const {nodes,root,selected,readme,doc}=data
  const n=current()
  $('main').hidden=false
  $('branchBadge').textContent=data.current?('⎇ '+data.current):''
  $('branchBadge').hidden=!data.current
  $('empty').textContent=t('ui.organizerEmpty')
  $('picker').hidden=true
  $('path').value=root
  if(!preserve){$('form').hidden=true;mode=null}
  $('menu').open=false
  tree()
  $('title').textContent=n?.name||root.split(/[\\/]/).pop()
  $('info').textContent=n?.kind==='folder'?t('ui.infoFolder'):n?t('ui.localKind'):t('ui.workspace')
  $('info').title=root
  $('sessions').hidden=!n?.sessions?.length
  $('session').replaceChildren()
  for(const s of n?.sessions||[]){
    const row=document.createElement('div')
    row.textContent=[s.host,s.title,s.status].filter(Boolean).join(' · ')
    const code=document.createElement('small');code.textContent=s.id
    row.append(document.createElement('br'),code)
    if(codexPanel&&threadUrl(s))button(row,t('ui.openSession'),()=>openConversation(n.id,s))
    button(row,t('ui.copyTitle'),()=>copy(s.title||n.name,t('ui.titleCopied')))
    button(row,t('ui.sessionCopy'),()=>copy(s.id))
    $('session').append(row)
  }
  $('markdown').textContent=readme
  $('doc').textContent=doc
  const actions=$('actions'),options=$('options')
  actions.replaceChildren();options.replaceChildren()
  const s=primarySession(n)
  if(s&&n?.kind!=='folder'){
    if(codexPanel&&threadUrl(s)){
      button(actions,t('ui.openSession'),()=>openConversation(n.id,s),'primary').prepend(icon('jump'))
    }else{
      button(actions,t('ui.copyTitle'),()=>copy(s.title||n.name,t('ui.titleCopied')),'primary')
      button(actions,t('ui.sessionCopy'),()=>copy(s.id))
    }
    button(actions,t('ui.move'),()=>open('move')).prepend(icon('move'))
  }else{
    button(actions,t('ui.folder'),()=>open('folder'),'primary').prepend(icon('folder'))
    if(n)button(actions,t('ui.move'),()=>open('move')).prepend(icon('move'))
  }
  const add=(type,fn)=>button(options,t('ui.'+type),fn||(()=>open(type)),type==='delete'?'danger':'')
  if(n&&n.kind!=='folder')add('folder')
  if(n)add('edit')
  add('attach')
  add('pathCopy',()=>copy(root))
  if(!$('path').readOnly)add('switch',()=>{$('picker').hidden=false;$('path').select()})
  if(n){
    add(n.archived?'restore':'archive',()=>call('archive',{id:selected,archived:!n.archived}))
    if(!nodes.some(x=>x.parent===selected))add('delete')
  }
}

document.addEventListener('click',e=>{if(!$('menu').contains(e.target))$('menu').open=false})
document.addEventListener('keydown',e=>{if(e.key==='Escape'){$('menu').open=false;$('form').hidden=true;$('picker').hidden=!!data}})
$('cancel').onclick=()=>$('form').hidden=true
$('form').onsubmit=e=>{
  e.preventDefault()
  collapsed.delete(data.selected)
  if(mode==='move'){
    const parent=$('parentSelect').value
    collapsed.delete(parent)
    return call('move',{id:data.selected,parent})
  }
  const args={id:data.selected}
  for(const key of ['name','description','sessionId','sessionTitle']){
    if(!$(key).parentElement.hidden)args[({sessionId:'session',sessionTitle:'title'})[key]||key]=$(key).value.trim()
  }
  call(mode,args)
}
async function copy(value,customMsg){
  if(!value)return
  try{
    await navigator.clipboard.writeText(value)
    return message(customMsg||t('ui.copied'))
  }catch{}
  try{
    const el=document.createElement('textarea')
    el.value=value;el.setAttribute('readonly','');el.style.position='fixed';el.style.opacity='0'
    document.body.append(el);el.select()
    let ok
    try{ok=document.execCommand('copy')}finally{el.remove()}
    if(ok)return message(customMsg||t('ui.copied'))
  }catch{}
  if(send){
    try{
      const r=await send({action:'copy',text:value,workspace:data.root})
      if(r?.structuredContent?.copied)return message(customMsg||t('ui.copied'))
    }catch{}
  }
  message(value)
}
$('load').onclick=()=>call('refresh')
$('path').onkeydown=e=>{if(e.key==='Enter')call('refresh')}
function editing(){
  return savingInterval||$('menu').open||!$('form').hidden||(!$('picker').hidden&&(!!data||!!$('path').value||document.activeElement===$('path')))
}
async function followWorkspace(force=false){
  if(!follow||!send||document.hidden||busy||editing()||(!force&&probing))return
  if(force)return call('refresh',{manual:true},true)
  probing=true
  const snapshot=revision
  try{
    const r=await send({action:'capabilities'})
    if(snapshot!==revision||document.hidden||busy||editing())return
    if(r.isError)return message(r.content?.[0]?.text||t('error.request'),true)
    const next=r.structuredContent?.workspace
    if(next&&next!==data?.root)await call('refresh',{},true)
  }catch{message(t('error.request'),true)}
  finally{probing=false}
}
let poll,autoTimer
async function silentRefresh(){
  if(!send||document.hidden||busy||probing||editing()||$('menu').open)return
  if(!follow&&!data?.root)return
  probing=true
  const snapshot=revision
  try{
    const r=await send({workspace:follow?undefined:data.root,action:'list',browser:navigator.language})
    if(snapshot!==revision||document.hidden||busy||editing()||!refreshSeconds)return
    if(r.isError||!r.structuredContent)return
    if(data?.root!==r.structuredContent.root){
      collapsed.clear()
      $('docs').open=$('sessions').open=false
    }
    data=r.structuredContent
    if(intervalOptions.includes(data.refreshInterval)&&data.refreshInterval!==refreshSeconds){
      refreshSeconds=data.refreshInterval
      scheduleAutoRefresh()
    }
    translate(data.language)
    render(true)
  }catch{}
  finally{probing=false}
}
function scheduleAutoRefresh(){
  clearInterval(autoTimer)
  if(refreshSeconds>0&&!document.hidden)autoTimer=setInterval(()=>silentRefresh(),refreshSeconds*1000)
}
function scheduleFollow(){
  clearInterval(poll)
  if(follow&&!document.hidden)poll=setInterval(()=>followWorkspace(),2500)
  scheduleAutoRefresh()
}
window.addEventListener('focus',()=>followWorkspace())
document.addEventListener('visibilitychange',()=>{
  scheduleFollow()
  if(!document.hidden){followWorkspace();if(refreshSeconds>0)silentRefresh()}
})
$('interval').onchange=async()=>{
  const next=Number($('interval').value)
  if(!intervalOptions.includes(next))return
  if(!send||!data?.root||busy||savingInterval)return renderIntervalOptions()
  revision++
  savingInterval=true
  $('interval').disabled=true
  const workspace=data.root
  try{
    const r=await send({workspace,action:'interval',interval:next,browser:navigator.language})
    if(r.isError||r.structuredContent?.refreshInterval!==next)throw Error(t('error.request'))
    if(data.root===workspace){
      refreshSeconds=next
      data.refreshInterval=next
      scheduleAutoRefresh()
    }
  }catch{message(t('error.request'),true)}
  finally{savingInterval=false;$('interval').disabled=busy;renderIntervalOptions()}
}
$('refresh').onclick=()=>{
  if(!$('form').hidden){$('form').querySelector('input:required,textarea,select')?.focus();return}
  if(follow&&$('picker').hidden)return followWorkspace(true)
  call('refresh',{manual:true})
}
$('lang').onclick=()=>{
  const next=language==='zh-CN'?'en-US':'zh-CN'
  translate(next)
  if(data)call('language',{language:next,id:data.selected})
  else{pendingLanguage=next;message(t('ui.path'))}
}
connect((v,callServer,web,openLinkFn)=>{
  if(data&&editing())return
  follow=!web&&v.host==='antigravity'
  scheduleFollow()
  codexPanel=web&&v.codexPanel
  hostOpenLink=openLinkFn||null
  send=callServer
  $('path').readOnly=web
  $('host').value=defaultHost=v.host||'generic'
  translate(resolveLanguage(v.language,navigator.language))
  $('path').value=v.workspace||''
  if(v.workspace)call(follow&&v.explicit?'list':'refresh',{},follow&&!v.explicit)
  else message(v.warning||t('ui.path'))
}).catch(()=>message(t('error.request'),true))
