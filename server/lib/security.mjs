import fs from 'node:fs'
import path from 'node:path'
import {fail} from './locale.mjs'
export function local(p,real=true){
  if(typeof p!=='string'||!path.isAbsolute(p)||/^[/\\]{2}|(?:^|[/\\])\.\.(?:[/\\]|$)|\0/.test(p)||
    (process.platform==='win32'&&!/^[a-z]:[/\\]/i.test(p)))fail('error.path')
  const abs=path.normalize(p)
  if(!real)return abs
  let resolved
  try{resolved=fs.realpathSync.native(abs)}catch{fail('error.path')}
  if(/^[/\\]{2}/.test(resolved)||path.relative(resolved,abs)!=='')fail('error.path')
  return resolved
}
export function safe(file){
  const st=fs.lstatSync(file,{throwIfNoEntry:false})
  if(st?.isSymbolicLink())fail('error.path')
  return st
}
