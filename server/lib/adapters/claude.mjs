import {HostAdapter} from './base.mjs'
export class Claude extends HostAdapter{
  constructor(){super('claude',process.env.SESSION_TREE_CLIENT==='desktop'?null:'claude',['Bash'])}
  formatHookResponse(additionalContext){return {hookSpecificOutput:{hookEventName:'SessionStart',additionalContext}}}
}
