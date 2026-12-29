import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('../',import.meta.url))
const version=JSON.parse(fs.readFileSync(path.join(root,'plugin.json'))).version
const out=path.resolve(root,'../releases/agent-session-tree-v'+version+'.zip')
fs.mkdirSync(path.dirname(out),{recursive:true})
if(fs.existsSync(out))throw Error(out)
execFileSync('git',['archive','--format=zip','--prefix=agent-session-tree/','-o',out,'HEAD'],{cwd:root})
console.log(out)
