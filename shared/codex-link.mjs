const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i
export function sessionUrl(session){
  if(!session||typeof session.id!=='string'||!session.id.trim())return null
  const id=session.id.trim()
  if(session.host==='codex'&&id.length===36&&uuid.test(id))return 'codex://threads/'+id
  if(session.host==='antigravity'&&id.length===36&&uuid.test(id))return 'conversation://'+id
  return null
}
export function threadUrl(session){
  return session?.host==='codex'?sessionUrl(session):null
}
