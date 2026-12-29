import {Antigravity} from './antigravity.mjs'
import {Claude} from './claude.mjs'
import {Codex} from './codex.mjs'
import {DeepSeek} from './deepseek-harness.mjs'
import {Generic} from './generic.mjs'
const types={antigravity:Antigravity,claude:Claude,codex:Codex,'deepseek-harness':DeepSeek,generic:Generic}
export const hosts=Object.keys(types)
export function detectHost(client='',event={},env=process.env){
  if(hosts.includes(env.SESSION_TREE_HOST))return env.SESSION_TREE_HOST
  if(/antigravity/i.test(client)||env.ANTIGRAVITY_LS_ADDRESS||env.ANTIGRAVITY_PROJECT_ID||event.toolCall?.name==='run_command')return 'antigravity'
  if(/claude/i.test(client)||env.CLAUDECODE||env.CLAUDE_PROJECT_DIR||event.tool_name==='Bash')return 'claude'
  if(/codex|chatgpt/i.test(client)||env.CODEX_THREAD_ID)return 'codex'
  if(/deepseek|dsh/i.test(client)||env.DSH_HOME)return 'deepseek-harness'
  return 'generic'
}
export function adapter(name=detectHost()){return new (hosts.includes(name)?types[name]:Generic)()}
