import path from 'node:path'
import {operate} from '../server/lib/store.mjs'
import {workspaceRoot} from '../server/lib/mode.mjs'
import {rememberWorkspace} from '../server/lib/workspace.mjs'
import {history} from '../server/lib/history.mjs'
import {fail} from '../server/lib/locale.mjs'
try{
  const args=process.argv.slice(2)
  const idx=args.indexOf('--workspace')
  const pin=process.env.SESSION_TREE_WORKSPACE
  const dir=workspaceRoot(idx<0?pin||process.cwd():args[idx+1])
  if(pin&&path.relative(workspaceRoot(pin),dir))fail('error.path')
  const discovered=await history()
  const result=await operate(dir,{action:'collect',host:'antigravity',discovered})
  if(!pin)await rememberWorkspace(dir)
  console.log(JSON.stringify({workspace:result.root,discovered:discovered.length,totalNodes:result.nodes.length}))
}catch(e){console.error(e.message);process.exitCode=1}
