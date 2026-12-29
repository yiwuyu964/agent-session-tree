import fs from 'node:fs'
import {AsyncLocalStorage} from 'node:async_hooks'
import {translator,languages,resolveLanguage} from '../../shared/i18n/index.mjs'
const dict=Object.fromEntries(languages.map(l=>[l,JSON.parse(fs.readFileSync(new URL('../../shared/i18n/'+l+'.json',import.meta.url),'utf8'))]))
export const locale=new AsyncLocalStorage()
export const choose=(manual,browser)=>resolveLanguage(manual,process.env.SESSION_TREE_LANG,browser,Intl.DateTimeFormat().resolvedOptions().locale)
export function t(k,p){return translator(dict,locale.getStore()||choose())(k,p)}
export const legacy=(value,keys)=>keys.find(k=>languages.some(l=>dict[l][k]===value))
export function fail(key){throw Object.assign(Error(t(key)),{key})}
