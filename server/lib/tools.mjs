import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js'
import {RootsListChangedNotificationSchema} from '@modelcontextprotocol/sdk/types.js'
import {registerAppResource,registerAppTool,RESOURCE_MIME_TYPE} from '@modelcontextprotocol/ext-apps/server'
import {z} from 'zod'
import fs from 'node:fs'
import {panelAction,panelSchema,promptActions} from './panel.mjs'
import {adapter,detectHost} from './adapters/index.mjs'
import {t} from './locale.mjs'
import {resolveWorkspace,rememberWorkspace} from './workspace.mjs'
import {directory} from './mode.mjs'
import {fields,operations,reply,error,execute} from './core.mjs'
import {syncCodex} from './codex-history.mjs'
export const html=fs.readFileSync(new URL('../../ui/app.html',import.meta.url),'utf8')
const uri='ui://session-tree/app.html'
export function makeServer(fixed,fixedHost){
  const server=new McpServer({name:'agent-session-tree',version:'2.1.1'})
  let connectionHost=fixedHost
  const host=()=>connectionHost??=detectHost(server.server.getClientVersion()?.name)
  let revision=0,pending
  async function listRoots(){
    for(;;){
      const version=revision
      const request=pending??=server.server.listRoots({},{timeout:3000})
      try{
        const result=await request
        if(version===revision)return result
      }finally{if(pending===request)pending=undefined}
    }
  }
  server.server.setNotificationHandler(RootsListChangedNotificationSchema,async()=>{
    revision++
    pending=undefined
    if(!fixed&&!process.env.SESSION_TREE_WORKSPACE&&server.server.getClientCapabilities()?.roots)
      await listRoots()
  })
  async function handle(q,panel=false){
    try{
      q={...q,host:host()}
      if(panel&&['copy',...promptActions].includes(q.action))return panelAction(q,'',host())
      if(q.action==='capabilities'&&!['antigravity','codex'].includes(host()))return execute(q,fixed||process.env.SESSION_TREE_WORKSPACE,host())
      const {dir,remember,scope,recent}=await resolveWorkspace(server,host(),fixed,q.workspace,{
        manual:panel&&q.action==='refresh'&&!q.pinned,
        probeOnly:panel&&q.action==='capabilities',listRoots
      })
      if(q.action==='codexSync'){
        let sourceDir=dir
        if(q.workspace){try{sourceDir=directory(q.workspace)}catch{}}
        const summary=await syncCodex(sourceDir)
        return reply(t('ui.codexSynced',{count:summary.count}),{...summary,root:dir,success:true})
      }
      const result=await (panel?panelAction:execute)(q,dir,host())
      if(panel&&!result.isError&&result.structuredContent?.root){
        result.structuredContent.recent=[dir,...(recent||[]).filter(p=>p!==dir)]
        result.structuredContent.fixed=!!(fixed||process.env.SESSION_TREE_WORKSPACE)
      }
      if(remember&&!result.isError&&!await rememberWorkspace(dir,{},scope))result.structuredContent.warning=t('error.workspaceCache')
      return result
    }catch(e){return error(e)}
  }
  registerAppResource(server,t('app.title'),uri,{mimeType:RESOURCE_MIME_TYPE},async()=>({
    contents:[{uri,mimeType:RESOURCE_MIME_TYPE,text:html,_meta:{ui:{prefersBorder:false,csp:{connectDomains:[],resourceDomains:[]}}}}]
  }))
  registerAppTool(server,'open_session_tree',{title:t('app.title'),description:t('tool.open'),inputSchema:{workspace:fields.workspace},
    _meta:{ui:{resourceUri:uri},...adapter().getUiMetadata()}},async q=>{
    const r=await handle({...q,action:'list'})
    return r.isError?reply(r.content[0].text,{host:host(),workspace:'',warning:r.content[0].text}):
      reply(r.content[0].text,{host:host(),workspace:r.structuredContent.root,explicit:!!q.workspace,language:r.structuredContent.language})
  })
  registerAppTool(server,'session_tree_action',{description:t('tool.action'),_meta:{ui:{visibility:['app']}},inputSchema:panelSchema.shape},q=>handle(q,true))
  if(process.env.SESSION_TREE_HOST==='codex'&&process.env.SESSION_TREE_CLIENT!=='chatgpt'&&!fixed){
    server.registerTool('session_tree_sync_codex',{description:t('tool.codexSync'),inputSchema:{workspace:fields.workspace}},
      q=>handle({...q,action:'codexSync'}))
  }
  for(const [name,action] of Object.entries(operations)){
    const inputSchema={...fields}
    if(['get','update','move','archive','restore','remove'].includes(name))inputSchema.id=z.string().min(1)
    const required={folder:'name',language:'language',attach:'session'}[action]
    if(required)inputSchema[required]=fields[required].unwrap()
    server.registerTool('session_tree_'+name,{description:t('tool.'+name),inputSchema},q=>handle({...q,action,archived:action==='archive'?true:undefined}))
  }
  return server
}
