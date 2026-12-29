import {execFileSync} from 'node:child_process'
import {t} from './locale.mjs'
import {local} from './security.mjs'
import path from 'node:path'
export function git(dir,...args){
  local(dir)
  const env={...process.env,LC_ALL:'C',GIT_TERMINAL_PROMPT:'0',GIT_OPTIONAL_LOCKS:'0'}
  for(const k of Object.keys(env)) if(/^(ANTIGRAVITY_|GIT_(DIR|WORK_TREE|INDEX_FILE|COMMON_DIR)$)/i.test(k)) delete env[k]
  try{
    return execFileSync('git',['-c','core.quotepath=false','-c','core.fsmonitor=false','-c','core.hooksPath='+ (process.platform==='win32'?'NUL':'/dev/null'),...args],
      {cwd:dir,env,encoding:'utf8',stdio:['ignore','pipe','pipe'],windowsHide:true,timeout:20000,maxBuffer:8388608}).trimEnd()
  } catch(e){throw Error((e.stderr||e.message).trim().slice(0,700))}
}
export function probe(...args){try{return git(...args)}catch{return ''}}
export const current=dir=>probe(dir,'symbolic-ref','--short','HEAD')
export const ref=name=>'refs/heads/'+name
export function check(dir,b){
  if(!b||b.startsWith('-')||!probe(dir,'check-ref-format','--branch',b) || b.includes('@{')) throw Error(t('error.branch'))
}
export function trees(dir){
  return git(dir,'worktree','list','--porcelain','-z').split('\0\0').filter(Boolean).map(row=>{
    const fields=row.split('\0')
    return {path:local(fields[0].slice(9),false),branch:fields.find(x=>x.startsWith('branch refs/heads/'))?.slice(18)}
  })
}
export function root(dir){
  if(!probe(dir,'rev-parse','--show-toplevel')) throw Error(t('error.git'))
  if(!probe(dir,'rev-parse','--verify','HEAD')) throw Error(t('error.commit'))
  return local(trees(dir)[0].path)
}
export function add(dir,n,target){
  check(dir,n.branch)
  if(probe(dir,'rev-parse','--verify',ref(n.branch))) throw Error(t('error.exists'))
  if(!probe(dir,'rev-parse','--verify',ref(n.base))) throw Error(t('error.base'))
  git(dir,'worktree','add','-b',n.branch,target,ref(n.base))
}
export function refresh(dir,n,list){
  n.path=list.find(t=>t.branch===n.branch)?.path||''
  const b=ref(n.branch),a=ref(n.base)
  n.head=probe(dir,'rev-parse','--verify',b)
  n.changes=''
  if(!n.head){n.status=t('git.deleted');n.summary='';return}
  const status=n.path?git(n.path,'status','--short','--untracked-files=normal'):''
  n.status=!n.path?t('git.absent'):status?t('git.dirty'):t('git.clean')
  const fork=probe(dir,'merge-base',a,b)
  n.fork ||= fork
  const log=fork?git(dir,'log','-50','--format=%h %s',a+'..'+b):t('git.missing')
  const stat=(cwd,...range)=>git(cwd,'diff','--no-ext-diff','--no-textconv','--stat',...range,'--')
  const diff=fork?stat(dir,fork,b):''
  const local=status?stat(n.path,'HEAD'):''
  n.changes=[t('git.log'),log||t('md.none'),t('git.diff'),diff||t('md.none'),t('git.local'),local,status||t('md.none')].join('\n').slice(0,24000)
  n.summary=[log.split('\n')[0],diff.split('\n').pop(),status&&t('git.count',{n:status.split('\n').length})].filter(Boolean).join(' · ')||t('git.same')
}
