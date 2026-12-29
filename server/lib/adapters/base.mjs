import path from 'node:path'
import fs from 'node:fs'
import {spawn} from 'node:child_process'
import {t} from '../locale.mjs'
import {local} from '../security.mjs'
export function locate(cmd){
  if(!cmd)return
  const dirs=path.isAbsolute(cmd)?['']:(process.env.PATH||'').split(path.delimiter).filter(p=>path.isAbsolute(p))
  for(const d of dirs)for(const ext of process.platform==='win32'?['.exe','','.cmd']:['']){
    const file=path.join(d,cmd+ext)
    try{fs.accessSync(file,fs.constants.X_OK);if(fs.statSync(file).isFile())return file}catch{}
  }
}
const quote=s=>"'"+s.replaceAll("'",process.platform==='win32'?"''":"'\\''")+"'"
export function launch(n,exe,args){
  const env={...process.env}
  for(const k of Object.keys(env))if(/^(ANTIGRAVITY_|GIT_|SESSION_TREE_)/i.test(k))delete env[k]
  return new Promise(resolve=>{
    const p=spawn(exe,args,{cwd:local(n.path),env,windowsHide:true,detached:true,stdio:'ignore',shell:false})
    p.once('error',()=>resolve({messageKey:'session.failed'}))
    p.once('spawn',()=>{p.unref();resolve({messageKey:'session.pending',pendingAt:Date.now()})})
  })
}
export class HostAdapter{
  constructor(name,cli,tools){Object.assign(this,{name,cli,tools})}
  detectHost(context){return context.host===this.name}
  getCapabilities(){return {host:this.name,mcpTools:true,handoff:true,cli:!!locate(this.cli),tools:this.tools,native:false}}
  getUiMetadata(){return {}}
  handoff(n){
    const prompt=t('session.prompt')+'\n'+t('hook.warning')+'\n'+JSON.stringify({branch:n.branch,base:n.base,path:n.path,description:n.description})
    const exe=locate(this.cli)
    let args=[]
    if(this.name==='deepseek-harness'){
      try{args=JSON.parse(process.env.SESSION_TREE_CLI_ARGS||'[]')}catch{return {prompt,messageKey:'session.handoff'}}
      if(!Array.isArray(args)||args.some(x=>typeof x!=='string'))return {prompt,messageKey:'session.handoff'}
    }
    const win=process.platform==='win32'
    const launchCommand=exe?[(win?'Set-Location -LiteralPath ':'cd -- ')+quote(n.path),(win?'& ':'')+[exe,...args].map(quote).join(' ')].join('\n'):undefined
    return {messageKey:'session.handoff',prompt,launchCommand,args}
  }
  async createSession(n){
    const info=this.handoff(n),exe=locate(this.cli)
    if(process.env.SESSION_TREE_AUTO_START==='1'&&process.env.SESSION_TREE_DISABLE_CLI!=='1'&&exe&&info.launchCommand&&!/\.(cmd|bat)$/i.test(exe)){
      const flags=this.name==='claude'?['-p']:this.name==='codex'?['exec']:info.args
      return {...info,...await launch(n,exe,[...flags,info.prompt])}
    }
    return info
  }
  parseHookEvent(e={},env=process.env){
    const a=e.toolCall?.args||e.tool_input||e.args||e.tool?.args||{}
    const tool=e.toolCall?.name||e.tool_name||e.tool?.name||e.tool||env.SESSION_TREE_TOOL
    const event=e.hook_event_name||e.event||env.SESSION_TREE_EVENT
    const action=({PostToolUse:'external',SessionStart:'start',Stop:'stop'})[event]||event
    const result=e.tool_response||e.result
    const exit=e.exitCode??e.exit_code??result?.exit_code??env.SESSION_TREE_EXIT_CODE
    return {action,cwd:a.Cwd||e.cwd||e.workspacePaths?.[0]||env.SESSION_TREE_CWD||env.SESSION_TREE_WORKSPACE,
      session:e.conversationId||e.session_id||e.sessionId||env.SESSION_TREE_SESSION_ID||env.ANTIGRAVITY_CONVERSATION_ID,
      command:a.CommandLine||a.command||e.command||env.SESSION_TREE_COMMAND,
      success:this.tools.includes(tool)&&!e.error&&!result?.is_error&&!result?.interrupted&&e.success!==false&&(!exit||Number(exit)===0)&&!/exit code[: ]+[1-9]/i.test(result||'')}
  }
  formatHookResponse(context){return {additionalContext:context}}
}
