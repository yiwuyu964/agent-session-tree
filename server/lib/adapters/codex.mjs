import {HostAdapter} from './base.mjs'
export class Codex extends HostAdapter{
  constructor(){super('codex',process.env.SESSION_TREE_CLIENT==='chatgpt'?null:'codex',['shell','shell_command','exec_command','Bash'])}
}
