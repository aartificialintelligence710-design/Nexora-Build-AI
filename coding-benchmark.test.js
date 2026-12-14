import test from 'node:test'
import assert from 'node:assert/strict'
import {configuration,evaluateBrief,summarize} from './coding-benchmark.js'
import {briefs} from './coding-briefs.js'
test('reusable benchmark refuses cloud and installed lightweight model, keeps failed and identical drafts visible',async()=>{
 const env={LOCAL_CODING_MODEL:'code,nexora-qwen'}
 assert.throws(()=>configuration('Local compatible/nexora-qwen','direct',env))
 assert.throws(()=>configuration('OpenAI/code','direct',env))
 const p=configuration('Local compatible/code','direct',env)
 const signal=AbortSignal.timeout(30000)
 const rejected=await evaluateBrief(briefs[0],p,signal,async()=>({value:{},tokens:1}))
 assert.equal(rejected.result,'Rejected')
 assert.equal(rejected.calls,2)
 const ask=async(config,role,type,data)=>{
  assert.ok(data.brief.includes('Visual acceptance goals'))
  return {tokens:30,value:{summary:'Synthetic only',criteria:['Review'],dependencies:[],operations:[
   {path:'index.html',action:'create',content:'<h1>Example</h1>'},
   {path:'style.css',action:'create',content:'body{color:navy}'}
  ]}}
 }
 const results=[rejected]
 for(const b of briefs.slice(1,3))results.push(await evaluateBrief(b,p,signal,ask))
 const summary=summarize(results)
 assert.equal(summary[1].completion,'Unverified')
 assert.equal(summary[1].gate,'Blocked')
 assert.equal(summary[1].files,undefined)
 assert.deepEqual(summary[1].matchingTagSequences,['SaaS'])
 assert.equal(summary[2].tokens,30)
})
