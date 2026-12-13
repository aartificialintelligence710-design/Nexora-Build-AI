import test from 'node:test'
import assert from 'node:assert/strict'
import {pipeline,worker} from './pipeline.js'
import {build,gate} from './engine.js'
import {verify} from './review.js'
test('automatic repair and independent postconditions',async()=>{
 const {files,report}=await pipeline(build('Local','local','Website'),'Website',true)
 assert.deepEqual(verify(files),[])
 assert.ok(report.attempts[0].changes.includes('Content policy'))
 assert.equal(report.gate,'Blocked')
 assert.equal(gate([{name:'Build',status:'Passed'}],[]),'Blocked')
 const next=await pipeline(files,'Website',true)
 assert.equal(next.report.sha256,report.sha256)
 assert.equal(next.report.attempts.length,0)
})
test('incomplete worker, interrupted worker and tampered evidence stay blocked',async()=>{
 const files={'a.js':'throw Error("must remain inert")'}
 await assert.rejects(worker({files,kind:'Import'},1))
 for(const runner of [async()=>{throw Error()},async()=>({files,report:{sha256:'wrong'}})]){
 const {report}=await pipeline(files,'Import',false,runner)
 assert.equal(report.gate,'Blocked');assert.equal(report.tests[0].status,'Incomplete')
 }
})
test('import preserves original text and redacts findings',async()=>{
 const files={'index.html':'<html><head></head></html>','input.js':'const apiKey="synthetic-only-value"'}
 const r=await pipeline(files,'Import',false)
 assert.deepEqual(files,r.files);assert.ok(r.report.findings.some(x=>x.severity==='High'))
 assert.ok(!JSON.stringify(r.report).includes('synthetic-only-value'))
})
test('constrained design fields cannot substitute executable source',()=>{
 const files=build('Shop','bookings','Records',{fields:[{type:'script',label:'<tag>'}],headline:'<script>',layout:'cards'})
 assert.match(files['index.html'],/&lt;script&gt;/)
 assert.match(files['app.js'],/"type":"text"/)
 assert.match(files['start.cjs'],/UPDATE tasks/)
})
