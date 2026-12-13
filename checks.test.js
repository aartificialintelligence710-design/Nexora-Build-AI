import test from 'node:test'
import assert from 'node:assert/strict'
import {pipeline,worker} from './pipeline.js'
import {build,gate} from './engine.js'
import {verify} from './review.js'
test('automatic repair and independent postconditions',async()=>{
 const {files,report}=await pipeline(build('Local','local','Website'),'Website',true)
 assert.deepEqual(verify(files),[])
 assert.ok(report.attempts[0].changes.includes('Content policy'))
 assert.ok(report.tests.some(t=>t.name==='Rechecked repair · Content policy'&&t.status==='Passed'))
 assert.equal(report.gate,'Blocked')
 assert.equal(gate([{name:'Build',status:'Passed'}],[]),'Blocked')
 const next=await pipeline(files,'Website',true)
 assert.equal(next.report.sha256,report.sha256)
 assert.equal(next.report.attempts.length,0)
})
test('failed independent confirmation rolls back proposed repair',async()=>{
 const original=build('Workshop','classes','Website')
 const result=await pipeline(original,'Website',true,worker,async()=>{throw Error('Unavailable')})
 assert.deepEqual(result.files,original)
 assert.equal(result.report.attempts[0].accepted,false)
 assert.ok(result.report.tests.some(t=>t.name==='Repair confirmation'&&t.status==='Incomplete'))
 assert.equal(result.report.gate,'Blocked')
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
 assert.match(files['index.html'],/&lt;tag&gt;<input required type="text"/)
 assert.match(files['app.js'],/"type":"text"/)
 assert.match(files['start.cjs'],/UPDATE tasks/)
})

import {generate} from './provider.js'
import {options,sandbox} from './sandbox.js'
test('container policy and fail closed without runtime',async()=>{
 assert.throws(()=>options('node:latest','test'))
 const args=options('node@sha256:'+'a'.repeat(64),'test')
 for(const flag of ['--network=none','--read-only','--user=65534:65534','--cap-drop=ALL','--pull=never'])assert.ok(args.includes(flag))
 assert.equal(await sandbox({},'Tasks',''),'Incomplete')
})
test('local adapters with synthetic HTTP responses',async()=>{
 for(const provider of ['Ollama','Local compatible']){
 const config={provider,model:'fixture'}
 const copy={headline:'Inventory',fields:[{label:'Product',type:'text'}]}
 const payload=provider==='Ollama'?{response:JSON.stringify(copy),eval_count:3}:{choices:[{message:{content:JSON.stringify(copy)}}],usage:{total_tokens:3}}
 const result=await generate('stock',new AbortController().signal,'Records',config,async(url,opts)=>{
 assert.equal(new URL(url).hostname,'127.0.0.1')
 assert.equal(opts.redirect,'error')
 return Response.json(payload)
 })
 assert.deepEqual(result,{copy,tokens:3})
 await assert.rejects(generate('stock',new AbortController().signal,'Records',config,async()=>Response.json({response:'{}'})))
 }
})

import {unpack} from './archive.js'
import {zip} from './zip.js'
test('ZIP round trip, truncation, duplicate names, path and CRC checks',()=>{
 const files={'main.js':'// example','about.txt':'Café'}
 const z=zip(files)
 assert.deepEqual(unpack(z),files)
 assert.throws(()=>unpack(z.subarray(0,z.length-1)))
 assert.throws(()=>unpack(zip({'../test.txt':'sample'})))
 assert.throws(()=>unpack(zip({'a.js':'','A.js':''})))
 z[38]^=1
 assert.throws(()=>unpack(z))
})
