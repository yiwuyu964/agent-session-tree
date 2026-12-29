import path from 'node:path'
import {t} from './locale.mjs'
const marker='<!-- session-tree:notes -->'
export function markdown(x,dir,outline,old){
  // Keep everything from the first standalone marker, including its original EOL.
  const match=/^<!-- session-tree:notes -->[ \t]*\r?$/m.exec(old)
  const suffix=match?old.slice(match.index):marker+'\n'+(old||'## '+t('md.notes')+'\n')
  const clean=v=>String(v??'').replaceAll(marker,'&lt;!-- session-tree:notes --&gt;')
  const body=['# '+(x?.name||path.basename(dir)),x?x.description:dir]
  if(x)body.push(t('md.time')+' '+x.created+(x.archived?' · '+t('md.archive'):''))
  if(x&&(x.kind!=='folder'||x.sessions.length))body.push('## '+t('md.sessions'),
    x.sessions.map(s=>'- '+[s.host,s.title,s.id,s.status].join(' · ')).join('\n')||t('md.none'))
  body.push('## '+t('md.localTree'),outline||t('md.none'))
  return body.map(clean).join('\n\n')+'\n\n'+suffix
}
