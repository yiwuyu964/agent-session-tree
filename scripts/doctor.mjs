import {execFileSync} from 'node:child_process'
import {pathToFileURL} from 'node:url'
import {t} from '../server/lib/locale.mjs'
export function doctor(){
  if(+process.versions.node.split('.')[0]<18)throw Error(t('install.node'))
  try{return execFileSync('git',['--version'],{encoding:'utf8'}).trim()}catch{throw Error(t('install.node'))}
}
if(import.meta.url===pathToFileURL(process.argv[1]).href)console.log(t('install.test'),process.version,doctor())
