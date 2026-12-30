import {syncCodex} from '../server/lib/codex-history.mjs'
import {workspaceRoot} from '../server/lib/mode.mjs'
import {t} from '../server/lib/locale.mjs'
try{
  const i=process.argv.indexOf('--workspace')
  const dir=workspaceRoot(i<0?process.cwd():process.argv[i+1])
  console.log(JSON.stringify(await syncCodex(dir)))
}catch{console.error(t('error.codexHistory'));process.exitCode=1}
