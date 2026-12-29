import {build} from 'esbuild'
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
const ui=fileURLToPath(new URL('../ui/',import.meta.url))
const read=name=>fs.readFileSync(ui+name,'utf8')
const out=await build({entryPoints:[ui+'app.mjs'],nodePaths:[fileURLToPath(new URL('./node_modules/',import.meta.url))],
  bundle:true,charset:'utf8',platform:'browser',format:'iife',minify:true,write:false,target:'es2020'})
const html=read('source.html').replace('<style>',()=>'<style>'+read('styles.css')).replace('<script>',()=>'<script>'+out.outputFiles[0].text.replaceAll('</script','<\\/script'))
fs.writeFileSync(ui+'app.html',html)
