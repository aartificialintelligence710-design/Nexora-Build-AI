import test from 'node:test'
import assert from 'node:assert/strict'
import {pipeline,worker} from './pipeline.js'
import {patch,verify} from './review.js'
const original={'index.html':'<!doctype html><html><head></head><body><h1>Pottery &amp; clay</h1><a target="_blank" rel="external" href="guide.html">Guide</a></body></html>','guide.html':'<p>Guide</p>'}
test('new HTML repairs require independent confirmation and a stable second pass',async()=>{
 const scan=await pipeline(original,'Import',false)
 assert.deepEqual(scan.files,original)
 const fixed=await pipeline(original,'Import',true)
 assert.deepEqual(verify(fixed.files),[])
 assert.match(fixed.files['index.html'],/<title>Pottery &amp; clay<\/title>/)
 assert.match(fixed.files['index.html'],/rel="external noopener noreferrer"/)
 for(const change of ['Page title','UTF-8 declaration','New window link policy']){
  assert.ok(fixed.report.tests.some(t=>t.name==='Rechecked repair · '+change&&t.status==='Passed'))
 }
 assert.equal(fixed.report.gate,'Blocked')
 assert.deepEqual(patch(fixed.files),fixed.files)
 const replay=await pipeline(fixed.files,'Import',true)
 assert.deepEqual(replay.report.attempts,[])
 assert.equal(replay.report.sha256,fixed.report.sha256)
 const refused=await pipeline(original,'Import',true,worker,async(p,...args)=>{
  const result=await worker(p,...args)
  result.tests=result.tests.filter(t=>!t.name.includes('window link'))
  return result
 })
 assert.deepEqual(refused.files,original)
 assert.equal(refused.report.attempts[0].accepted,false)
})
test('ambiguous raw text remains intact and broken navigation requires review',async()=>{
 const fragment='<script type="application/json">{"content":"literal"}</script><a target="_blank" href="#nowhere">Link</a><p id="one"></p><p id="one"></p>'
 const result=await pipeline({'index.html':'<html><head></head><body>'+fragment+'</body></html>'},'Import',true)
 assert.ok(result.files['index.html'].includes(fragment))
 assert.ok(verify(result.files).includes('New window link policy'))
 for(const title of ['Duplicate element ID','Unresolved fragment link'])assert.ok(result.report.findings.some(f=>f.title===title))
 assert.equal(result.report.gate,'Blocked')
})
