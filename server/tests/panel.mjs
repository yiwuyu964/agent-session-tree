import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {listen} from '../web.mjs'
import {execute} from '../lib/core.mjs'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StreamableHTTPClientTransport} from '@modelcontextprotocol/sdk/client/streamableHttp.js'
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ast-web-'))
const value="中文 💡\n'$env:USERPROFILE' \"双引号\" "+String.fromCharCode(96)+"$(1+1)"
let copied
const {server,url,token}=await listen(dir,0,null,async text=>{copied=text;return true})
const headers={authorization:'Bearer '+token,origin:url,'content-type':'application/json'}
const post=async q=>(await fetch(url+'/action',{method:'POST',headers,body:JSON.stringify(q)})).json()
const client=new Client({name:'panel-test',version:'1'})
try{
  assert.ok((await post({action:'copy',text:value})).structuredContent.copied)
  assert.equal(copied,value)
  if(process.platform==='win32'){
    const src=fs.readFileSync(fileURLToPath(new URL('../lib/panel.mjs',import.meta.url)),'utf8')
    const command=src.match(/'-Command','([^']+)'/)[1]
    const mock='function Set-Clipboard {param([string]$Value) [Console]::Write([Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($Value)))};'
    const output=execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',mock+command],{input:value,encoding:'utf8',windowsHide:true})
    assert.equal(Buffer.from(output,'base64').toString(),value)
  }
  for(const interval of [5,10,30,60,0]){
    assert.equal((await post({action:'interval',interval})).structuredContent.refreshInterval,interval)
    assert.equal((await post({action:'list'})).structuredContent.refreshInterval,interval)
  }
  assert.ok((await post({action:'interval',interval:9})).isError)
  for(const action of ['copy','interval'])assert.ok((await execute({action},dir,'generic')).isError)
  await client.connect(new StreamableHTTPClientTransport(new URL(url+'/mcp'),{requestInit:{headers:{authorization:'Bearer '+token}}}))
  const {tools}=await client.listTools()
  const app=tools.find(x=>x.name==='session_tree_action')
  assert.deepEqual(app._meta.ui.visibility,['app'])
  for(const tool of tools.filter(x=>x!==app)){
    assert.ok(!tool.name.match(/_(copy|interval)$/))
    for(const key of ['interval','text','action'])assert.ok(!(key in tool.inputSchema.properties))
  }
  const outside=await fetch(url+'/action',{method:'POST',headers,body:JSON.stringify({action:'copy',workspace:path.dirname(dir),text:'denied'})})
  assert.equal(outside.status,403);assert.equal(copied,value)
  console.log('PASS 4: UTF-8 PowerShell input, Web copy and intervals, path pin, app-only visibility')
}finally{await client.close();server.close();server.closeAllConnections();fs.rmSync(dir,{force:true,recursive:true})}
