import {execFileSync} from 'node:child_process'
import {local} from './security.mjs'

// Fixed read-only command. Do not expose an arbitrary Git command runner.
export function current(dir){
  const env={...process.env,GIT_TERMINAL_PROMPT:'0',GIT_OPTIONAL_LOCKS:'0'}
  for(const k of Object.keys(env))if(/^(ANTIGRAVITY_|GIT_(DIR|WORK_TREE|INDEX_FILE|COMMON_DIR|CONFIG_.*)$)/i.test(k))delete env[k]
  try{
    return execFileSync('git',['symbolic-ref','--short','HEAD'],{cwd:local(dir),env,encoding:'utf8',
      stdio:['ignore','pipe','ignore'],windowsHide:true,timeout:2500,maxBuffer:65536}).trimEnd()
  }catch{return ''}
}
