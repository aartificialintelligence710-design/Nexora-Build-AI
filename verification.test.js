import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {verification,relay} from './verification.js'
function setup(t){
 const db=new DatabaseSync(':memory:')
 t.after(()=>db.close())
 db.exec(readFileSync('schema.sql','utf8'))
 db.exec("INSERT INTO users(email) VALUES('one@example.invalid'),('two@example.invalid');INSERT INTO sessions VALUES('a',1,99999999),('b',2,99999999),('c',1,99999999)")
 return db
}
test('verification binds address, session, tenant and code, stores digest and rejects replay',async t=>{
 const db=setup(t)
 const sent=[]
 const mail=verification(db,async(to,code)=>sent.push({to,code}),()=>100)
 const pending=await mail.issue(1,'a')
 assert.deepEqual(pending,{enabled:true,pending:true,verified:false})
 const [{to,code}]=sent
 assert.equal(to,'one@example.invalid')
 assert.equal(code.length,24)
 assert.ok(!JSON.stringify(db.prepare('SELECT * FROM challenges').get()).includes(code))
 assert.throws(()=>mail.confirm(2,'b',code),{status:403})
 assert.throws(()=>mail.confirm(1,'c',code),{status:403})
 assert.throws(()=>mail.confirm(2,'a',code),{status:401})
 assert.equal(mail.confirm(1,'a',code).verified,true)
 assert.throws(()=>mail.confirm(1,'a',code),{status:403})
 assert.equal(mail.state(1,'c').verified,true)
 db.exec("UPDATE users SET email='new@example.invalid' WHERE id=1")
 assert.equal(mail.state(1,'a').verified,false)
})
test('expiry, attempt cap, invalidation on logout, send throttling and delivery failure',async t=>{
 const db=setup(t)
 let now=100,code
 const mail=verification(db,async(to,text)=>code=text,()=>now)
 await mail.issue(1,'a')
 await assert.rejects(mail.issue(1,'a'),{status:429})
 for(let i=0;i<5;i++)assert.throws(()=>mail.confirm(1,'a','bad'),{status:403})
 assert.throws(()=>mail.confirm(1,'a',code),{status:403})
 now+=61000
 await mail.issue(1,'a')
 now+=600000
 assert.throws(()=>mail.confirm(1,'a',code),{status:403})
 await mail.issue(1,'a')
 now+=61000
 await assert.rejects(mail.issue(1,'a'),{status:429})
 db.exec("DELETE FROM sessions WHERE token='a'")
 assert.equal(db.prepare('SELECT count(*) n FROM challenges').get().n,0)
 await assert.rejects(verification(db,null,()=>now).issue(2,'b'),{status:503})
 const broken=verification(db,async()=>{throw Error('sensitive error')},()=>now)
 await assert.rejects(broken.issue(2,'b'),{status:503,message:'Email delivery unavailable'})
 assert.equal(broken.state(2,'b').pending,false)
})
test('relay is off by default and sends only the operator-defined protocol to injected transport',async()=>{
 assert.equal(relay({}),null)
 const settings={NEXORA_VERIFY_TOKEN:'X'.repeat(32),NEXORA_VERIFY_RELAY:'https://relay.invalid/send'}
 assert.throws(()=>relay({...settings,NEXORA_VERIFY_RELAY:'http://relay.invalid/send'}))
 let count=0
 const deliver=relay(settings,async(url,opts)=>{
  assert.equal(url.href,settings.NEXORA_VERIFY_RELAY)
  assert.equal(opts.redirect,'error')
  assert.deepEqual(JSON.parse(opts.body),{to:'one@example.invalid',code:'sample',ttlSeconds:600})
  count++
  return new Response(null,{status:202})
 })
 await deliver('one@example.invalid','sample')
 assert.equal(count,1)
})
