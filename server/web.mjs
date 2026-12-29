import http from 'node:http'
import {randomBytes,webcrypto} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {StreamableHTTPServerTransport} from '@modelcontextprotocol/sdk/server/streamableHttp.js'
import {html,makeServer} from './lib/tools.mjs'
import {execute} from './lib/core.mjs'
import {t} from './lib/locale.mjs'
import {detectHost} from './lib/adapters/index.mjs'
import {root} from './lib/git.mjs'
import {local} from './lib/security.mjs'
// Node 18 does not expose Web Crypto globally by default. The SDK uses it for HTTP request IDs.
globalThis.crypto??=webcrypto
export async function listen(dir,port=0){
  const workspace=root(local(dir)),token=randomBytes(32).toString('hex')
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
        const instance=makeServer(workspace)
        res.on('close',()=>instance.close())
        await instance.connect(transport)
        return await transport.handleRequest(req,res)
      }
      if(req.url!=='/action'||req.headers.origin!=='http://'+host)return reject()
      let body=''
      req.setEncoding('utf8')
      for await(const chunk of req){body+=chunk;if(body.length>32000)return reject(413)}
      const q=JSON.parse(body)
      if(q.workspace&&q.workspace!==workspace)return reject()
      const result=await execute(q,workspace,detectHost())
      res.setHeader('Content-Type','application/json')
      res.end(JSON.stringify(result))
    }catch{if(!res.headersSent)reject(400);else res.end()}
  })
  await new Promise((resolve,reject)=>server.once('error',reject).listen(port,'127.0.0.1',resolve))
  return {server,url:'http://127.0.0.1:'+server.address().port,token}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const args=process.argv.slice(2)
  const {url,token}=await listen(args.includes('--workspace')?args[args.indexOf('--workspace')+1]:process.env.SESSION_TREE_WORKSPACE||process.cwd(),Number(process.env.SESSION_TREE_WEB_PORT||0))
  console.log(t('web.url'),url+'/#'+token)
}
