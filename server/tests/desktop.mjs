import assert from 'node:assert/strict'
import {sessionUrl,threadUrl} from '../../shared/codex-link.mjs'
import {randomUUID} from 'node:crypto'
const id=randomUUID()
for(const invalid of [id+'?other',id+'#other',id+' /', 'file:///tmp', 'javascript:alert(1)',null,undefined]){
  assert.equal(sessionUrl({host:'antigravity',id:invalid}),null)
  assert.equal(threadUrl({host:'codex',id:invalid}),null)
}
assert.equal(threadUrl({host:'antigravity',id}),null)
assert.equal(sessionUrl({host:'antigravity',id}),'conversation://'+id)
console.log('PASS 5b: strict host and UUID links')
