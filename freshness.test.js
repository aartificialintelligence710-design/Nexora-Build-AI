import test from 'node:test'
import assert from 'node:assert/strict'
import {currentPolicy,bindReview,freshness} from './freshness.js'
import {authentic,signingKey,seal,publicKey} from './evidence.js'
import {hash} from './engine.js'
test('signature authenticity and review freshness are independent',()=>{
 const files={'app.js':'// inert'}
 const report={tests:[],blockers:[],project:'abc',version:1,sha256:hash(JSON.stringify(files))}
 const policy=currentPolicy({})
 assert.ok(policy)
 bindReview(report,policy,currentPolicy({}),1000)
 const key=signingKey(true)
 const sealed=seal(report,key)
 assert.equal(freshness(sealed,policy,1001),null)
 assert.match(freshness(sealed,currentPolicy({NEXORA_DESK_WINDOWS:'1'}),1001),/runtime changed/)
 assert.match(freshness(sealed,{...policy,feed:'new'},1001),/subset changed/)
 assert.match(freshness(sealed,{...policy,rules:'new'},1001),/rules or runtime/)
 assert.match(freshness(sealed,policy,999),/clock/)
 assert.match(freshness(sealed,policy,sealed.policy.expires),/expired/)
 assert.equal(authentic(sealed,files,publicKey(key),'abc',1),true)
 assert.equal(authentic({...sealed,policy:{...sealed.policy,expires:1000000000}},files,publicKey(key),'abc',1),false)
 assert.match(freshness({},policy),/not recorded/)
})
test('review environment failure or drift during work forces a blocked result',()=>{
 const start=currentPolicy({})
 for(const end of [null,{...start,feed:'new'},{...start,runtime:'changed'}]){
  const report={tests:[],blockers:[],gate:'Eligible for review'}
  bindReview(report,start,end)
  assert.equal(report.policy,null)
  assert.equal(report.gate,'Blocked')
  assert.equal(report.tests[0].status,'Incomplete')
 }
})
