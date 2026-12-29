import {spawn} from 'node:child_process'
import {z} from 'zod'
import {schema,reply,error,execute} from './core.mjs'
import {operate} from './store.mjs'
import {t} from './locale.mjs'
export function writeClipboard(text){
  if(typeof text!=='string'||!text||text.length>4000)return Promise.resolve(false)
  const [cmd,args]=process.platform==='win32'
    ?['powershell.exe',['-NoProfile','-NonInteractive','-Command','[Console]::InputEncoding=[System.Text.UTF8Encoding]::new($false);Set-Clipboard -Value ([Console]::In.ReadToEnd())']]
    :process.platform==='darwin'?['pbcopy',[]]:['xclip',['-selection','clipboard']]
  return new Promise(resolve=>{
    const p=spawn(cmd,args,{timeout:4000,windowsHide:true,stdio:['pipe','ignore','ignore']})
    p.once('error',()=>resolve(false))
    p.once('close',code=>resolve(code===0))
    p.stdin.once('error',()=>resolve(false))
    p.stdin.end(text,'utf8')
  })
}

export const panelSchema=z.object({...schema.shape,action:z.enum([...schema.shape.action.options,'copy','interval']),text:z.string().max(4000).optional(),interval:z.number().int().optional()})
export async function panelAction(raw,dir,host,clipboard=writeClipboard){
  const parsed=panelSchema.safeParse(raw)
  if(!parsed.success)return error(Error(t('error.input')))
  const q=parsed.data
  try{
    if(q.action==='copy'){
      const ok=await clipboard(q.text||'')
      return reply(ok?t('ui.copied'):t('error.request'),{copied:ok,success:ok})
    }
    if(q.action==='interval'){
      const data=await operate(dir,{action:'interval',interval:q.interval,browser:q.browser,host})
      return reply(String(data.refreshInterval),{...data,success:true})
    }
    return execute(q,dir,host)
  }catch(e){return error(e)}
}
