import http from 'node:http'
import {randomBytes,webcrypto} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {StreamableHTTPServerTransport} from '@modelcontextprotocol/sdk/server/streamableHttp.js'
import {html,makeServer} from './lib/tools.mjs'
import {panelAction} from './lib/panel.mjs'
import {t} from './lib/locale.mjs'
import {detectHost} from './lib/adapters/index.mjs'
import {workspaceRoot as root} from './lib/mode.mjs'
import {local} from './lib/security.mjs'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {threadUrl} from '../shared/codex-link.mjs'
import {operate} from './lib/store.mjs'
import {recentCodex,rememberWorkspace} from './lib/workspace.mjs'
import {syncCodex} from './lib/codex-history.mjs'
async function openThread(url){
  const [cmd,args]=process.platform==='win32'
    ?['powershell.exe',['-NoProfile','-NonInteractive','-Command',"Start-Process -FilePath '"+url+"'"]]
    :[process.platform==='darwin'?'open':'xdg-open',[url]]
  await promisify(execFile)(cmd,args,{windowsHide:true,timeout:8000})
}
// Node 18 does not expose Web Crypto globally by default. The SDK uses it for HTTP request IDs.
globalThis.crypto??=webcrypto
export async function listen(dir,port=0,open=null,clipboard,follow=false){
  const initial=root(local(dir)),token=randomBytes(32).toString('hex')
  const platform=open?'codex':detectHost()
  const tracking=!!(follow&&open&&process.env.SESSION_TREE_HOST==='codex'&&!process.env.SESSION_TREE_WORKSPACE)
  if(tracking)await rememberWorkspace(initial)
  const server=http.createServer(async(req,res)=>{
    const host='127.0.0.1:'+server.address().port
    const reject=(status=403)=>{res.writeHead(status);res.end(t('error.access'))}
    res.setHeader('Cache-Control','no-store')
    res.setHeader('X-Frame-Options','DENY')
    res.setHeader('Referrer-Policy','no-referrer')
    if(req.headers.host!==host||req.headers.origin&&req.headers.origin!=='http://'+host)return reject()
    if(req.url==='/'&&req.method==='GET'){
      res.setHeader('Content-Type','text/html; charset=utf-8')
      return res.end(html)
    }
    if(req.headers.authorization!=='Bearer '+token||req.method!=='POST')return reject()
    try{
      if(req.url==='/mcp'){
        const transport=new StreamableHTTPServerTransport({sessionIdGenerator:undefined,enableJsonResponse:true})
        const instance=makeServer(initial,platform)
        res.on('close',()=>instance.close())
        await instance.connect(transport)
        return await transport.handleRequest(req,res)
      }
      if(req.url!=='/action'||req.headers.origin!=='http://'+host)return reject()
      let body=''
      req.setEncoding('utf8')
      for await(const chunk of req){body+=chunk;if(body.length>1048576)return reject(413)}
      const q=JSON.parse(body)
      const recent=tracking?[...new Set([...recentCodex(),initial])]:[initial]
      const workspace=q.workspace||recent[0]
      if(!recent.includes(workspace)||root(workspace)!==workspace||(q.repository&&q.repository!==workspace))return reject()
      if(q.action==='openCodexThread'){
        if(!open||!threadUrl({host:'codex',id:q.session}))return reject()
        const data=await operate(workspace,{action:'list',host:'codex'})
        const s=data.nodes.find(x=>x.id===q.id)?.sessions.find(x=>x.id===q.session&&x.host==='codex')
        const link=threadUrl(s)
        if(!link)return reject()
        await open(link)
        res.setHeader('Content-Type','application/json')
        return res.end(JSON.stringify({structuredContent:{success:true}}))
      }
      const synced=open&&q.action==='syncCodex'?await syncCodex(workspace):null
      const result=await panelAction(synced?{action:'list'}:q,workspace,platform,clipboard)
      if(!result.isError){
        if(tracking&&q.action==='refresh'&&q.workspace&&!q.pinned)await rememberWorkspace(workspace)
        Object.assign(result.structuredContent,{codexPanel:!!open,tracking,recent,synced})
      }
      res.setHeader('Content-Type','application/json')
      res.end(JSON.stringify(result))
    }catch{if(!res.headersSent)reject(400);else res.end()}
  })
  await new Promise((resolve,reject)=>server.once('error',reject).listen(port,'127.0.0.1',resolve))
  return {server,url:'http://127.0.0.1:'+server.address().port,token}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const args=process.argv.slice(2)
  const panel=args.includes('--codex-panel')
  if(panel)process.env.SESSION_TREE_HOST='codex'
  const dir=process.env.SESSION_TREE_WORKSPACE||(args.includes('--workspace')?args[args.indexOf('--workspace')+1]:process.cwd())
  const {url,token}=await listen(dir,Number(process.env.SESSION_TREE_WEB_PORT||0),panel?openThread:null,undefined,panel)
  console.log(t('web.url'),url+'/#'+token)
}
