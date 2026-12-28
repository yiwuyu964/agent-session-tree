import {execFileSync} from 'node:child_process'
import path from 'node:path'
export function git(dir,...args){
  const env={...process.env,GIT_TERMINAL_PROMPT:'0',GIT_OPTIONAL_LOCKS:'0'}
  for(const k of Object.keys(env)) if(/^(ANTIGRAVITY_|GIT_(DIR|WORK_TREE|INDEX_FILE|COMMON_DIR)$)/i.test(k)) delete env[k]
  try{
    return execFileSync('git',['-c','core.quotepath=false','-c','core.fsmonitor=false','-c','core.hooksPath=NUL',...args],
      {cwd:dir,env,encoding:'utf8',stdio:['ignore','pipe','pipe'],windowsHide:true,timeout:20000,maxBuffer:8388608}).trimEnd()
  } catch(e){throw Error((e.stderr||e.message).trim().slice(0,700))}
}
export function probe(...args){try{return git(...args)}catch{return ''}}
export const current=dir=>probe(dir,'symbolic-ref','--short','HEAD')
export const ref=name=>'refs/heads/'+name
export function check(dir,b){
  if(!b||b.startsWith('-')||!probe(dir,'check-ref-format','--branch',b) || b.includes('@{')) throw Error('无效分支名')
}
export function trees(dir){
  return git(dir,'worktree','list','--porcelain','-z').split('\0\0').map(row=>{
    const fields=row.split('\0')
    return {path:path.resolve(fields[0].slice(9)),branch:fields.find(x=>x.startsWith('branch refs/heads/'))?.slice(18)}
  })
}
export function root(dir){
  if(!probe(dir,'rev-parse','--show-toplevel')) throw Error('请选择本地 Git 工作区，确认已安装 Git 并信任该仓库')
  if(!probe(dir,'rev-parse','--verify','HEAD')) throw Error('请先创建首次提交')
  return trees(dir)[0].path
}
export function add(dir,n,target){
  check(dir,n.branch)
  if(probe(dir,'rev-parse','--verify',ref(n.branch))) throw Error('该 Git 分支已存在')
  if(!probe(dir,'rev-parse','--verify',ref(n.base))) throw Error('基线必须是已有本地分支')
  git(dir,'worktree','add','-b',n.branch,target,ref(n.base))
}
export function refresh(dir,n,list){
  n.path=list.find(t=>t.branch===n.branch)?.path||''
  const b=ref(n.branch),a=ref(n.base)
  n.head=probe(dir,'rev-parse','--verify',b)
  n.changes=''
  if(!n.head){n.status='分支已删除';n.summary='';return}
  const status=n.path?git(n.path,'status','--short','--untracked-files=normal'):''
  n.status=!n.path?'未检出':status?'有改动':'干净'
  const fork=probe(dir,'merge-base',a,b)
  n.fork ||= fork
  const log=fork?git(dir,'log','-50','--format=%h %s',a+'..'+b):'基线不可用'
  const stat=(cwd,...range)=>git(cwd,'diff','--no-ext-diff','--no-textconv','--stat',...range,'--')
  const diff=fork?stat(dir,fork,b):''
  const local=status?stat(n.path,'HEAD'):''
  n.changes=['提交（最近 50 条）',log||'无','相对当前分叉点',diff||'无','未提交（含未跟踪清单）',local,status||'无'].join('\n').slice(0,24000)
  n.summary=[log.split('\n')[0],diff.split('\n').pop(),status&&status.split('\n').length+' 项本地变更'].filter(Boolean).join(' · ')||'无差异'
}
