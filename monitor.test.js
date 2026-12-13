import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {monitor} from './monitor.js'
import {seal,signingKey,publicKey} from './evidence.js'
import {hash} from './engine.js'
test('scheduled integrity check detects changed evidence and honors opt out',async t=>{
 const db=new DatabaseSync(':memory:')
 t.after(()=>db.close())
 db.exec(readFileSync('schema.sql','utf8'))
 db.exec("INSERT INTO users(id) VALUES(1);INSERT INTO projects VALUES('id',1,'Name','Website')")
 const key=signingKey(true)
 const files=JSON.stringify({'index.html':'hello'})
 const report=seal({sha256:hash(files),project:'id',version:1,tests:[],findings:[],originalHash:hash(files)},key)
 db.prepare('INSERT INTO versions VALUES(?,?,?,?,?)').run('id',1,'hello',files,JSON.stringify(report))
 const events=[]
 const job=monitor(db,publicKey(key),(owner,message)=>events.push([owner,message]))
 job.configure('id',true)
 const cancel=job.schedule(20)
 try{
 for(let n=0;n<30&&!events.length;n++)await wait(25)
 assert.match(job.status('id').result,/Signature verified/)
 assert.equal(events.length,1)
 db.exec("UPDATE versions SET files='{}'")
 assert.equal(job.tick(),undefined)
 assert.match(job.tick(job.status('id').due),/mismatched/)
 assert.equal(events.length,2)
 job.configure('id',false)
 assert.equal(job.status('id'),null)
 }finally{cancel()}
})
