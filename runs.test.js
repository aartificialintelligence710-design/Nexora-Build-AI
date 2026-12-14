import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {once} from 'node:events'
import {runJournal} from './runs.js'
import testStudio from './test-studio.cjs'
test('run journal recovers interrupted work without replay, bounds history and cascades erasure',()=>{
 const db=new DatabaseSync(':memory:')
 db.exec(readFileSync('schema.sql','utf8'))
 db.exec("INSERT INTO users(email) VALUES('first'),('second')")
 const jobs=runJournal(db),id=randomUUID()
 const first=jobs.start(1,id,'Desk','new',new AbortController())
 assert.throws(()=>jobs.start(1,randomUUID(),'Desk','new',new AbortController()),{status:429})
 first.step('Product',1)
 const recovered=runJournal(db)
 assert.equal(recovered.status(1,id).state,'Interrupted')
 assert.throws(()=>recovered.start(1,id,'Desk','new',new AbortController()),{status:409})
 for(let i=0;i<52;i++){
  const job=recovered.start(1,randomUUID(),'Desk','new',new AbortController())
  job.finish('Failed');job.release()
 }
 assert.equal(db.prepare('SELECT count(*) n FROM build_runs').get().n,50)
 db.exec('DELETE FROM users')
 assert.equal(db.prepare('SELECT count(*) n FROM build_runs').get().n,0)
 db.close()
})
test('HTTP cancellation, tenant binding, stale job and saved report match',async t=>{
 const credentials={email:'test@example.invalid',password:'disposable-only'}
 const {cp,stop}=testStudio('3893',credentials)
 t.after(stop)
 await once(cp.stdout,'data')
 const origin='http://127.0.0.1:3893'
 const call=async(cookie,action,args={})=>{
  const res=await fetch(origin+'/api',{method:'POST',headers:{cookie,origin,'content-type':'application/json'},body:JSON.stringify({action,...args})})
  return {status:res.status,data:await res.json(),cookie:res.headers.get('set-cookie')?.split(';')[0]}
 }
 const alice=(await call('','login',credentials)).cookie
 const bob=(await call('','register',{...credentials,email:'other@example.invalid'})).cookie
 const job=randomUUID()
 const args={job,name:'Synthetic',brief:'A private work brief',kind:'Desk'}
 const task=call(alice,'new',args)
 let progress
 for(let i=0;i<50;i++){
  progress=await call(alice,'runStatus',{job})
  if(progress.status===200)break
  await new Promise(resolve=>setTimeout(resolve,10))
 }
 assert.equal(progress.data.state,'Running')
 assert.equal((await call(bob,'runStatus',{job})).status,404)
 assert.equal((await call(bob,'cancelRun',{job})).status,404)
 assert.equal((await call(alice,'cancelRun',{job})).status,200)
 assert.equal((await task).status,409)
 assert.equal((await call(alice,'runStatus',{job})).data.state,'Cancelled')
 assert.equal((await call(alice,'home')).data.projects.length,0)
 assert.equal((await call(alice,'new',args)).status,409)
 const next=randomUUID()
 const saved=await call(alice,'new',{...args,job:next})
 assert.equal(saved.status,200)
 const state=(await call(alice,'runStatus',{job:next})).data
 assert.equal(state.state,'Saved')
 assert.deepEqual(state.steps,saved.data.report.timings)
 assert.equal(state.completed,13)
 assert.equal(JSON.stringify(state).includes('private work brief'),false)
 assert.deepEqual((await call(bob,'runs')).data,[])
 assert.equal((await call(alice,'deploy',{id:saved.data.id})).status,403)
})
