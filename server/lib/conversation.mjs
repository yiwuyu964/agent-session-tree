import {Antigravity} from './adapters/antigravity.mjs'
import {t} from './locale.mjs'
const legacy=async p=>{const r=await p;return {...r,state:t(r.messageKey)}}
export const create=n=>legacy(new Antigravity().createSession(n,{rpcOnly:true}))
export const startCli=n=>legacy(new Antigravity().cli(n))
