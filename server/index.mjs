import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js'
import {StdioServerTransport} from '@modelcontextprotocol/sdk/server/stdio.js'
import {registerAppResource,registerAppTool,RESOURCE_MIME_TYPE} from '@modelcontextprotocol/ext-apps/server'
import {z} from 'zod'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {operate} from './lib/store.mjs'
import {root} from './lib/git.mjs'

const server=new McpServer({name:'agent-session-tree',version:'1.0.0'})
const uri='ui://session-tree/app.html'
const html=fs.readFileSync(new URL('../ui/app.html',import.meta.url),'utf8')
registerAppResource(server,'分支会话树',uri,{mimeType:RESOURCE_MIME_TYPE},async()=>({
  contents:[{uri,mimeType:RESOURCE_MIME_TYPE,text:html,_meta:{ui:{prefersBorder:false,csp:{connectDomains:[],resourceDomains:[]}}}}]
}))
const data=process.env.SESSION_TREE_DATA
const cache=data&&path.isAbsolute(data)?path.join(data,'workspace.json'):null
async function workspace(){
  if(server.server.getClientCapabilities()?.roots){
    try{
      const roots=(await server.server.listRoots({}, {timeout:3000})).roots
      if(roots.length===1&&roots[0].uri.startsWith('file:'))return fileURLToPath(roots[0].uri)
      if(roots.length>1)return ''
    }catch{}
  }
  if(process.env.SESSION_TREE_WORKSPACE)return process.env.SESSION_TREE_WORKSPACE
  if(cache&&fs.existsSync(cache))return JSON.parse(fs.readFileSync(cache,'utf8')).root
  try{return root(process.cwd())}catch{return ''}
}
const reply=(text,structuredContent={})=>({content:[{type:'text',text}],structuredContent})
registerAppTool(server,'open_session_tree',{
  title:'分支会话树',description:'打开分支树。可指定可信本地 Git 工作区的绝对路径。',inputSchema:{workspace:z.string().optional()},
  _meta:{ui:{resourceUri:uri},'com.google.antigravity/ui':{entrypoints:[
    {type:'global',title:'分支会话树'},{type:'aux_pane',title:'分支会话树',tabKey:'resourceUri'}]}}
},async q=>{
  try{
    const dir=q.workspace||await workspace()
    if(!dir||!path.isAbsolute(dir))return reply('请在面板输入可信本地 Git 工作区绝对路径。',{workspace:''})
    const result=await operate(dir)
    return reply(result.root+'\n'+result.nodes.map(x=>x.name+' '+(x.status||'')).join('\n').slice(0,12000),{workspace:result.root})
  }catch(e){return reply(e.message,{workspace:'',warning:e.message})}
})
const field=z.string().max(240).optional()
registerAppTool(server,'session_tree_action',{
  description:'会话树面板操作',_meta:{ui:{visibility:['app']}},
  inputSchema:{workspace:z.string(),action:z.enum(['list','refresh','select','folder','branch','archive','delete','retry','edit']),
    id:field,name:field,branch:field,base:field,description:z.string().max(3000).optional()}
},async q=>{
  try{
    if(!path.isAbsolute(q.workspace)||/^[/\\]{2}/.test(q.workspace))throw Error('请输入本地绝对路径')
    const result=await operate(q.workspace,q)
    if(cache&&q.action==='refresh'){
      fs.mkdirSync(data,{recursive:true})
      fs.writeFileSync(cache,JSON.stringify({root:result.root}))
    }
    return reply(result.doc,result)
  }catch(e){return {isError:true,content:[{type:'text',text:e.message}]}}
})
await server.connect(new StdioServerTransport())
