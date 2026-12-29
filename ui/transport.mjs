import {App,applyHostStyleVariables,applyDocumentTheme} from '@modelcontextprotocol/ext-apps'
export async function connect(load){
  if(window===window.parent&&location.hostname==='127.0.0.1'&&location.hash){
    const token=location.hash.slice(1)
    const call=async args=>(await fetch('/action',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(args)})).json()
    const r=await call({action:'capabilities'})
    load(r.structuredContent||{},call,true)
    return
  }
  const app=new App({name:'agent-session-tree',version:'2.0.0'})
  function theme(ctx){if(ctx?.theme)applyDocumentTheme(ctx.theme);if(ctx?.styles?.variables)applyHostStyleVariables(ctx.styles.variables)}
  app.onhostcontextchanged=theme
  const call=args=>app.callServerTool({name:'session_tree_action',arguments:args})
  app.ontoolresult=r=>load(r.structuredContent||{},call,false)
  await app.connect()
  theme(app.getHostContext())
}
