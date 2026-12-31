export class HostAdapter{
  constructor(name,cli,tools){Object.assign(this,{name,tools})}
  detectHost(context){return context.host===this.name}
  getCapabilities(){return {host:this.name,mcpTools:true,readOnly:true,tools:this.tools,native:false}}
  getUiMetadata(){return {}}
  formatHookResponse(){return {}}
  parseHookEvent(e={},env=process.env){
    const a=e.toolCall?.args||e.tool_input||e.args||e.tool?.args||{}
    const tool=e.toolCall?.name||e.tool_name||e.tool?.name||e.tool||env.SESSION_TREE_TOOL
    const event=e.hook_event_name||e.event||env.SESSION_TREE_EVENT
    const action=({PostToolUse:'external',SessionStart:'start',Stop:'stop'})[event]||event
    const result=e.tool_response||e.result
    const exit=e.exitCode??e.exit_code??result?.exit_code??env.SESSION_TREE_EXIT_CODE
    return {action,cwd:a.Cwd||e.cwd||e.workspacePaths?.[0]||env.SESSION_TREE_CWD||env.SESSION_TREE_WORKSPACE,
      session:e.conversationId||e.session_id||e.sessionId||env.SESSION_TREE_SESSION_ID||
        (this.name==='antigravity'?env.ANTIGRAVITY_CONVERSATION_ID:undefined),
      command:a.CommandLine||a.command||e.command||env.SESSION_TREE_COMMAND,
      success:this.tools.includes(tool)&&!e.error&&!result?.is_error&&!result?.interrupted&&e.success!==false&&(!exit||Number(exit)===0)&&!/exit code[: ]+[1-9]/i.test(result||'')}
  }
}
