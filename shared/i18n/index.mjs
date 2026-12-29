export const languages=['en-US','zh-CN']
export function resolveLanguage(...values){
  for(const value of values){
    if(/^zh(?:[-_]|$)/i.test(value))return languages[1]
    if(/^en(?:[-_]|$)/i.test(value))return languages[0]
  }
  return languages[0]
}
export function translator(dict,lang){
  return (key,params={})=>(dict[lang]?.[key]??dict['en-US'][key]??key)
    .replace(/\{(\w+)\}/g,(m,k)=>params[k]??m)
}
