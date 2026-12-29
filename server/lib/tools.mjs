import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js'
import {registerAppResource,registerAppTool,RESOURCE_MIME_TYPE} from '@modelcontextprotocol/ext-apps/server'
import {z} from 'zod'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {adapter,detectHost} from './adapters/index.mjs'
import {t} from './locale.mjs'
import {local,safe} from './security.mjs'
import {root} from './git.mjs'
import {fields,operations,schema,reply,error,execute} from './core.mjs'
export const html=fs.readFileSync(new URL('../../ui/app.html',import.meta.url),'utf8')
const uri='ui://session-tree/app.html'
export function makeServer(fixed){
  const server=new McpServer({name:'agent-session-tree',version:'2.0.0'})
  const host=()=>detectHost(server.server.getClientVersion()?.name)
  const data=process.env.SESSION_TREE_DATA
  const cache=data&&path.isAbsolute(data)?path.join(data,'workspace.json'):null
  async function resolve(requested,manual){
    const pin=fixed||process.env.SESSION_TREE_WORKSPACE
    let allowed=pin?[local(pin)]:[]
    if(!pin&&server.server.getClientCapabilities()?.roots){
      const roots=(await server.server.listRoots({}, {timeout:3000})).roots
      allowed=roots.filter(x=>x.uri.startsWith('file:')).map(x=>local(fileURLToPath(x.uri)))
    }
    if(!allowed.length&&!manual)allowed=[local(process.cwd())]
    let dir=requested|| (allowed.length===1?allowed[0]:undefined)
    if(!dir&&manual&&cache&&safe(cache))dir=JSON.parse(fs.readFileSync(cache,'utf8')).root
    if(!dir)throw Error(t('ui.path'))
    const target=root(local(dir))
    if(allowed.length&&!allowed.some(p=>{try{return path.relative(root(p),target)===''}catch{return false}}))throw Error(t('error.path'))
    return target
  }
  async function handle(q,manual=false){
    try{
      const dir=q.action==='capabilities'?fixed||process.env.SESSION_TREE_WORKSPACE:await resolve(q.workspace,manual)
      const result=await execute(q,dir,host())
      if(cache&&manual&&q.action==='refresh'&&!result.isError){
        fs.mkdirSync(data,{recursive:true})
        if(!safe(cache)||fs.lstatSync(cache).isFile())fs.writeFileSync(cache,JSON.stringify({root:dir}))
      }
      return result
    }catch(e){return error(e)}
  }
  registerAppResource(server,t('app.title'),uri,{mimeType:RESOURCE_MIME_TYPE},async()=>({
    contents:[{uri,mimeType:RESOURCE_MIME_TYPE,text:html,_meta:{ui:{prefersBorder:false,csp:{connectDomains:[],resourceDomains:[]}}}}]
  }))
  registerAppTool(server,'open_session_tree',{title:t('app.title'),description:t('tool.open'),inputSchema:{workspace:fields.workspace},
    _meta:{ui:{resourceUri:uri},...adapter().getUiMetadata()}},async q=>{
    const r=await handle({...q,action:'list'},!q.workspace&&host()==='antigravity')
    return r.isError?reply(r.content[0].text,{host:host(),workspace:'',warning:r.content[0].text}):
      reply(r.content[0].text,{host:host(),workspace:r.structuredContent.root,language:r.structuredContent.language})
  })
  registerAppTool(server,'session_tree_action',{description:t('tool.action'),_meta:{ui:{visibility:['app']}},inputSchema:schema.shape},q=>handle(q,host()==='antigravity'))
  for(const [name,action] of Object.entries(operations)){
    const inputSchema={...fields}
    if(['get','update','archive','restore','remove','attach_session','retry_session','handoff'].includes(name))inputSchema.id=z.string().min(1)
    const required={folder:'name',branch:'branch',language:'language',edit:'description',attach:'session'}[action]
    if(required)inputSchema[required]=fields[required].unwrap()
    server.registerTool('session_tree_'+name,{description:t('tool.'+name),inputSchema},q=>handle({...q,action,archived:action==='archive'?true:undefined}))
  }
  return server
}
