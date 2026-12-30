import {fail,t} from './locale.mjs'
import {normalizeSessionId} from './security.mjs'
export function shortTitle(input,limit=48){
  if(typeof input!=='string')return ''
  const chars=Array.from(input.replace(/\s+/g,' ').trim())
  return chars.length>limit?chars.slice(0,limit-1).join('')+'…':chars.join('')
}
export async function history({preview=false}={}){
  const {ANTIGRAVITY_LS_ADDRESS:addr,ANTIGRAVITY_CSRF_TOKEN:token,ANTIGRAVITY_PROJECT_ID:projectId}=process.env
  if(!addr||!token||!projectId)fail('error.historyEnv')
  if(!/^(localhost|127\.0\.0\.1|\[::1\]):\d+$/i.test(addr))fail('error.access')
  const items=new Map(),seen=new Set()
  let pageToken=''
  do{
    if(seen.has(pageToken)||seen.size>=1000)fail('error.pagination')
    seen.add(pageToken)
    const body={projectId,pageSize:100,includeArchived:false}
    if(pageToken)body.pageToken=pageToken
    const res=await fetch('http://'+addr+'/product.v1.ConversationService/ListConversations',{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(preview?4000:8000),
      headers:{'Content-Type':'application/json','Connect-Protocol-Version':'1','x-antigravity-csrf-token':token},
      body:JSON.stringify(body)
    })
    if(!res.ok)throw Error(t('error.request')+' HTTP '+res.status)
    const data=await res.json()
    for(const c of data.conversations??[]){
      const id=normalizeSessionId(c?.id)
      if(!id||c.annotations?.archived)continue
      if((c.metadata?.projectId||c.projectId||projectId)!==projectId)continue
      items.set(id,{id,title:shortTitle(c.annotations?.title||c.state?.summary,60),
        status:c.state?.runState==='RUN_STATE_RUNNING'?'active':'completed'})
    }
    pageToken=data.nextPageToken||''
    if(typeof pageToken!=='string')fail('error.pagination')
  }while(pageToken&&!preview)
  return [...items.values()]
}
