import {HostAdapter} from './base.mjs'
import {t} from '../locale.mjs'
export class Antigravity extends HostAdapter{
  constructor(){super('antigravity',null,['run_command'])}
  getUiMetadata(){
    return {'com.google.antigravity/ui':{entrypoints:[{type:'global',title:t('app.title')},{type:'aux_pane',title:t('app.title'),tabKey:'resourceUri'}]}}
  }
  getCapabilities(){return {...super.getCapabilities(),native:false,global:true,auxPane:true}}
  // Purely read-only observer: never inject prompts into AI conversations.
  formatHookResponse(){return {}}
}
