import {z} from 'zod'
import {adapter,hosts} from './adapters/index.mjs'
import {t,locale,choose} from './locale.mjs'
import {operate} from './store.mjs'
import {languages} from '../../shared/i18n/index.mjs'
export const operations={list:'list',get:'select',create_folder:'folder',create_branch:'branch',refresh:'refresh',update:'edit',archive:'archive',restore:'restore',remove:'delete',readme:'select',attach_session:'attach',retry_session:'retry',handoff:'handoff',set_language:'language',capabilities:'capabilities'}
const field=z.string().max(240).optional()
export const fields={workspace:z.string().optional(),id:field,name:field,base:field,branch:field,session:field,title:field,
  description:z.string().max(3000).optional(),host:z.enum(hosts).optional(),language:z.enum(languages).optional(),
  browser:field,preference:z.enum(languages).nullish(),archived:z.boolean().optional()}
export const schema=z.object({...fields,action:z.enum([...new Set(Object.values(operations))])})
export const reply=(text,structuredContent={})=>({content:[{type:'text',text}],structuredContent})
export const error=e=>({...reply(e instanceof SyntaxError?t('error.index'):e.message,{success:false}),isError:true})
export async function execute(raw,workspace,host){
  const parsed=schema.safeParse(raw)
  if(!parsed.success)return error(Error(t('error.input')))
  const q=parsed.data
  q.host??=host
  q.handoffOnly=q.host!==host&&process.env.SESSION_TREE_AUTO_START!=='1'
  if(q.action==='capabilities'){
    const caps=adapter(q.host).getCapabilities()
    return reply('## '+t('tool.capabilities')+'\n\n'+JSON.stringify(caps),{...caps,workspace,success:true})
  }
  if(q.action==='restore'){q.action='archive';q.archived=false}
  try{
    const data=await operate(workspace,q)
    return locale.run(data.language,()=>reply([data.readme,data.handoff?.launchCommand,data.handoff?.prompt].filter(Boolean).join('\n\n'),{...data,success:true}))
  }catch(e){return error(e)}
}
