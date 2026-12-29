import assert from 'node:assert/strict'
import {adapter,hosts,detectHost} from '../lib/adapters/index.mjs'
import * as git from '../lib/git.mjs'
import * as history from '../lib/conversation.mjs'
for(const host of hosts){
  const a=adapter(host)
  assert.equal(detectHost(host,{},{}),host)
  assert.equal(a.createSession,undefined)
  assert.deepEqual(a.formatHookResponse('do not inject'),{})
  assert.equal(a.getCapabilities().readOnly,true)
}
assert.deepEqual(Object.keys(git),['current'])
assert.deepEqual(Object.keys(history).sort(),['history','shortTitle'])
console.log('PASS 5a: all adapters read-only, no session launch or Git write exports')
