import {HostAdapter} from './base.mjs'
export class DeepSeek extends HostAdapter{
  constructor(){super('deepseek-harness',process.env.SESSION_TREE_CLI_CMD,['shell','command','bash','Bash','run_command'])}
}
