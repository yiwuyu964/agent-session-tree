import {HostAdapter} from './base.mjs'
export class Generic extends HostAdapter{
  constructor(){super('generic',null,['shell','command','bash','Bash','run_command','exec_command'])}
}
