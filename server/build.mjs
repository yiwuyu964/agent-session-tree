import {build} from 'esbuild'
import fs from 'node:fs'
const src=fs.readFileSync(new URL('../ui/source.html',import.meta.url),'utf8')
const [head,code]=src.split('<script type="module">')
const out=await build({stdin:{contents:code.split('</script>')[0],resolveDir:process.cwd()},bundle:true,
  platform:'browser',format:'iife',minify:true,write:false,target:'es2020'})
fs.writeFileSync(new URL('../ui/app.html',import.meta.url),head+'<script>'+out.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'</script></body></html>\n')
