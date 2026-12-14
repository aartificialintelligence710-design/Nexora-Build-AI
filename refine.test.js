import test from 'node:test'
import assert from 'node:assert/strict'
import {build} from './engine.js'
import {refine,reviseIntro} from './refine.js'
test('local AI rewrite accepts display text only and preserves unrelated files',()=>{
 const files={...build('Summer','stock','Records'),'notes.txt':'Keep me'}
 const copy={headline:'Sun & sand',description:'<em>Sale</em> $&',script:'unexpected'}
 const changed=reviseIntro(files,copy)
 assert.ok(changed['index.html'].includes('<h1>Sun &amp; sand</h1><p>&lt;em&gt;Sale&lt;/em&gt; $&amp;</p>'))
 for(const [file,text] of Object.entries(files))if(file!=='index.html')assert.equal(changed[file],text)
 assert.throws(()=>reviseIntro({...files,'index.html':files['index.html'].repeat(2)},copy))
 assert.throws(()=>reviseIntro(files,{headline:'Only'}))
})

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
