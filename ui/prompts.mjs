export function promptManager({$,t,request,copy,button,context}){
  const keys=['sync','links','organize','search','describe','archive']
  let list=[],revision,editId,dragId,pending=false,confirmation
  const form=$('promptForm')
  const status=(s,bad=false)=>{
    $('promptStatus').textContent=s
    $('promptStatus').className=bad?'error':''
  }
  function options(){
    const sel=$('prompts')
    sel.replaceChildren(new Option(t('ui.prompts'),''))
    sel.title=t('ui.prompts')
    sel.setAttribute('aria-label',sel.title)
    for(const item of list.filter(p=>p.favorite))sel.add(new Option('★ '+item.label,'custom:'+item.id))
    for(const k of keys)sel.add(new Option(t('prompt.'+k+'.label'),'builtin:'+k))
    for(const item of list.filter(p=>!p.favorite))sel.add(new Option((item.category?item.category+' / ':'')+item.label,'custom:'+item.id))
    sel.add(new Option(t('ui.managePrompts'),'__manage__'))
    sel.value=''
  }
  function accept(data){
    if(Array.isArray(data.customPrompts)&&$('customPrompts').hidden){
      list=data.customPrompts;revision=data.promptRevision
    }
  }
  function reset(){
    form.reset();editId=null;confirmation=null
    $('resetPrompt').hidden=true
    $('savePrompt').textContent=t('ui.promptAdd')
  }
  async function change(action,args={}){
    if(pending)return
    pending=true
    $('customPrompts').inert=true
    try{
      const result=await request({action,...args,promptRevision:revision})
      if(result?.isError||!result?.structuredContent?.prompts)throw Error(result?.content?.[0]?.text||t('error.request'))
      list=result.structuredContent.prompts
      revision=result.structuredContent.promptRevision
      if(!['movePrompt','prompts'].includes(action))reset()
      $('exchange').hidden=true
      render()
      status(action==='prompts'?'':t('ui.saved'))
    }catch(e){status(e.message,true)}
    finally{pending=false;$('customPrompts').inert=false}
  }
  function expand(value){
    const vars=context()
    return value.replace(/\{\{(workspace|folder|session_title)\}\}/g,(_,k)=>vars[k]||'')
  }
  function ask(label,fn){
    confirmation=fn
    $('exchangeOk').textContent=t('ui.done')
    $('download').hidden=true
    $('importFile').hidden=true
    $('exchange').hidden=false
    $('jsonText').hidden=true
    $('exchange').querySelector('small').textContent=label
  }
  function render(){
    options()
    if($('customPrompts').hidden)return
    $('savePrompt').textContent=t(editId?'ui.save':'ui.promptAdd')
    const box=$('customPromptList')
    box.replaceChildren()
    if(!list.length)box.textContent=t('ui.promptEmpty')
    list.forEach((item,i)=>{
      const row=document.createElement('div'),label=document.createElement('strong')
      label.title=item.text
      label.textContent=(item.favorite?'★ ':'')+(item.category?item.category+' / ':'')+item.label
      row.append(label)
      const move=position=>change('movePrompt',{id:item.id,position})
      row.draggable=true
      row.ondragstart=e=>{dragId=item.id;e.dataTransfer.setData('text/plain',item.id)}
      row.ondragend=()=>dragId=null
      row.ondragover=e=>{if(dragId)e.preventDefault()}
      row.ondrop=e=>{
        e.preventDefault()
        if(dragId&&dragId!==item.id)change('movePrompt',{id:dragId,position:i})
        dragId=null
      }
      button(row,t('ui.copy'),()=>copy(expand(item.text),t('ui.promptCopied')))
      button(row,t('ui.edit'),()=>{
        editId=item.id
        $('promptLabel').value=item.label;$('promptText').value=item.text
        $('favorite').checked=!!item.favorite;$('category').value=item.category||''
        $('savePrompt').textContent=t('ui.save')
        $('resetPrompt').hidden=false
        $('promptLabel').focus()
      })
      if(i)button(row,'↑',()=>move(i-1)).title=t('ui.up')
      if(i<list.length-1)button(row,'↓',()=>move(i+1)).title=t('ui.down')
      button(row,t('ui.delete'),()=>ask(t('ui.deleteConfirm')+' '+item.label,()=>change('deletePrompt',{id:item.id})),'danger')
      box.append(row)
    })
  }
  $('prompts').onchange=async()=>{
    const v=$('prompts').value
    $('prompts').value=''
    if(v==='__manage__'){
      $('customPrompts').hidden=false
      await change('prompts')
      $('promptLabel').focus()
      return
    }
    const value=v.startsWith('builtin:')?t('prompt.'+v.slice(8)+'.text'):list.find(p=>p.id===v.slice(7))?.text
    if(value)await copy(expand(value),t('ui.promptCopied'))
  }
  $('closePrompts').onclick=()=>{$('customPrompts').hidden=true;$('exchange').hidden=true;reset()}
  $('resetPrompt').onclick=reset
  form.onsubmit=e=>{
    e.preventDefault()
    change(editId?'editPrompt':'addPrompt',{id:editId||undefined,name:$('promptLabel').value,text:$('promptText').value,
      favorite:$('favorite').checked,category:$('category').value.trim()})
  }
  $('exchangeCancel').onclick=()=>{$('exchange').hidden=true;confirmation=null}
  $('exchangeOk').onclick=()=>confirmation?.()
  $('restore').onclick=()=>ask(t('ui.restoreConfirm'),()=>change('restorePrompts',{confirm:true}))
  $('import').onclick=()=>{
    ask(t('ui.importHint'),()=>{
      try{change('importPrompts',{items:JSON.parse($('jsonText').value)})}
      catch{status(t('error.promptData'),true)}
    })
    $('jsonText').hidden=false;$('jsonText').readOnly=false;$('jsonText').value=''
    $('importFile').hidden=false
    $('importFile').value=''
    $('jsonText').focus()
  }
  $('export').onclick=()=>{
    const json=JSON.stringify(list,null,2)
    ask(t('ui.export'),()=>copy(json))
    $('exchangeOk').textContent=t('ui.copy')
    $('download').hidden=false
    $('jsonText').hidden=false;$('jsonText').readOnly=true;$('jsonText').value=json
    $('jsonText').select()
  }
  $('download').onclick=()=>{
    const link=document.createElement('a')
    link.href=URL.createObjectURL(new Blob([$('jsonText').value],{type:'application/json'}))
    link.download='session-tree-prompts.json'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),10000)
  }
  $('importFile').onchange=async()=>{
    const file=$('importFile').files[0]
    if(!file)return
    $('jsonText').value=''
    try{
      if(file.size>1048576)throw Error()
      const raw=new TextDecoder('utf8',{fatal:true}).decode(await file.arrayBuffer())
      if(!$('importFile').hidden&&$('importFile').files[0]===file)$('jsonText').value=raw
    }catch{status(t('error.promptData'),true)}
  }
  return {accept,render}
}
