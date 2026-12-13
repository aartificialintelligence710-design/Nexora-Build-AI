import test from 'node:test'
import assert from 'node:assert/strict'
import {build} from './engine.js'
import {refine} from './refine.js'

test('bounded change requests preserve manual files and escape copy',()=>{
 const files={...build('Test','test','Records'),'extra.txt':'preserved'}
 const next=refine(files,'Change headline to <Morning> $&')
 assert.ok(next['index.html'].includes('&lt;Morning&gt; $&amp;'))
 assert.equal(next['extra.txt'],'preserved')
 assert.equal(next['start.cjs'],files['start.cjs'])
 const colored=refine(refine(next,'Make it teal'),'Switch to green')
 assert.ok(!colored['style.css'].includes('#036762'))
 assert.throws(()=>refine(files,'Use cards'))
 assert.throws(()=>refine(files,'Add authentication'))
})
