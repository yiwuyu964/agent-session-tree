import path from 'node:path'
import os from 'node:os'
import {HostAdapter,launch,locate} from './base.mjs'
import {t} from '../locale.mjs'
export class Antigravity extends HostAdapter{
  constructor(){super('antigravity',locate(path.join(os.homedir(),'.gemini','bin','agy'))||'agy',['run_command'])}
  getUiMetadata(){
    return {'com.google.antigravity/ui':{entrypoints:[{type:'global',title:t('app.title')},{type:'aux_pane',title:t('app.title'),tabKey:'resourceUri'}]}}
  }
  getCapabilities(){return {...super.getCapabilities(),native:true,global:true,auxPane:true}}
  formatHookResponse(systemMessage){return {injectSteps:[{systemMessage:{systemMessage}}]}}
  async cli(n){
    const exe=locate(this.cli),info=this.handoff(n)
    if(!exe||process.env.SESSION_TREE_DISABLE_CLI==='1'||process.env.SESSION_TREE_AUTO_START==='0')return info
    return launch(n,exe,['--new-project','--print-timeout','120s','-p',info.prompt])
  }
  async createSession(n,{rpcOnly=false}={}){
    const {ANTIGRAVITY_LS_ADDRESS:addr,ANTIGRAVITY_CSRF_TOKEN:token,ANTIGRAVITY_PROJECT_ID:projectId}=process.env
    if(!addr||!token||!projectId)return rpcOnly?{messageKey:'session.missing'}:this.cli(n)
    if(!/^(localhost|127\.0\.0\.1|\[::1\]):\d+$/i.test(addr))return {messageKey:'session.failed'}
    const title=n.branch+' · '+n.name
    try{
      const res=await fetch('http://'+addr+'/product.v1.ConversationService/CreateConversation',{
        method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),
        headers:{'Content-Type':'application/json','Connect-Protocol-Version':'1','x-antigravity-csrf-token':token},
        body:JSON.stringify({projectId,title,tags:['agent-session-tree',n.branch],prompt:[{text:this.handoff(n).prompt}]})
      })
      if(res.ok){
        const r=await res.json()
        const id=r.conversationId||r.conversation?.conversationId||r.conversation?.id||r.id
        if(typeof id==='string'&&id)return {messageKey:'session.linked',session:{id,title,mode:'native'}}
      }
    }catch{}
    return {messageKey:'session.unknown'}
  }
}
