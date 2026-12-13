import test from 'node:test'
import testStudio from './test-studio.cjs'
import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {once} from 'node:events'
import {build,inspect,gate,repair,hash} from './engine.js'
test('clean and synthetic fixtures, repair and gate',()=>{
 const f=build('Garden','green garden','PWA')
 const r=inspect(f,'PWA')
 assert.equal(r.findings.length,0);assert.equal(r.gate,'Blocked')
 assert.ok(!r.tests.some(t=>t.status==='Failed'))
 assert.equal(inspect({'a.js':'const apiKey="synthetic-example"'},'Import').findings.length,1)
 assert.equal(gate([],[]),'Blocked')
 assert.equal(gate([{status:'Passed'}],[{severity:'High'}]),'Blocked')
 assert.match(repair({'index.html':'<head></head>'})['index.html'],/viewport/)
})
async function wait(proc,url){
 for(let i=0;i<50;i++){
 if(proc.exitCode!==null)throw Error('Child exited')
 try{await fetch(url);return}catch{await new Promise(r=>setTimeout(r,80))}
 }
 throw Error('timeout')
}
test('studio integration',async t=>{
 const credentials={email:'local@example.org',password:'test-only-long'}
 const {cp:proc,stop,DB}=testStudio('3891',credentials)
 t.after(stop)
 const origin='http://127.0.0.1:3891'
 await wait(proc,origin)
 let cookie=''
 async function call(action,data={},status=200,source=origin){
 const r=await fetch(origin+'/api',{method:'POST',headers:{origin:source,cookie,'content-type':'application/json'},body:JSON.stringify({action,...data})})
 assert.equal(r.status,status,action)
 if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0]
 return action==='export'&&status===200?Buffer.from(await r.arrayBuffer()):r.json()
 }
 await call('login',credentials)
 await call('admin');await call('home',{},403,'https://example.org')
 await call('provider',{provider:'OpenAI',model:'fixture',key:'synthetic-only-key',budget:0})
 assert.ok(!JSON.stringify(await call('home')).includes('synthetic-only-key'))
 await call('connection',{cloud:'OpenAI/fixture'},429)
 await call('forget')
 assert.equal((await call('home')).profile,undefined)
 await call('support',{message:'test'})
 await call('resolve',{ticket:1})
 assert.ok((await call('admin')).tickets[0].closed)
 await call('pricing',{plan:'Free',price:0,projects:6,scans:20})
 assert.equal((await call('home')).plans.Free,6)
 const input={kind:'Tasks',brief:'weekly tasks',name:'Orders'}
 await call('new',{...input,ai:true},503)
 await call('new',{...input,kind:'Import',files:{'../a.js':'x'}},400)
 const {id,files,report}=await call('new',input)
 assert.equal((await call('open',{id})).integrity,'Signature verified')
 assert.ok((await call('watch',{id,enabled:true})).watch)
 assert.equal(report.activity.length,13);assert.equal(report.gate,'Blocked');assert.equal(report.attempts[0].accepted,true)
 await call('deploy',{id},403)
 await call('save',{id,v:1,files:{...files,'index.html':'<head></head>'}})
 await call('repair',{id,v:2})
 await call('save',{id,v:1,files},409)
 const x=await call('restore',{id,v:3,from:1})
 assert.deepEqual(x.files,files);assert.equal(x.v,4)
 const z=await call('export',{id});assert.equal(z.readUInt32LE(),0x04034b50)
 assert.equal(hash(z),x.report.export.sha256)
 assert.equal(x.report.timings.length,13)
 assert.ok(x.report.tests.some(t=>t.name==='ZIP source round trip'&&t.status==='Passed'))
 const revised=await call('refine',{id,v:4,brief:'Make it teal'})
 assert.equal(revised.v,5)
 assert.equal(revised.files['start.cjs'],files['start.cjs'])
 assert.equal(revised.integrity,'Signature verified')
 const fixture=new DatabaseSync(DB)
 fixture.prepare("UPDATE versions SET report=json_remove(report,'$.signature') WHERE project=? AND v=4").run(id)
 fixture.close()
 for(const action of ['open','export'])await call(action,{id,v:4},409)
 await call('restore',{id,v:5,from:4},409)
 const imported=await call('new',{name:'Copy',brief:'Local review',kind:'Import',archive:z.toString('base64')})
 assert.deepEqual(imported.files,files)
 assert.equal(imported.report.attempts.length,0)
 await call('delete',{id:imported.id})
 await call('plan',{plan:'Agency'});assert.equal((await call('home')).user.plan,'Agency')
 assert.ok((await call('home')).events.some(x=>x.action==='export'))
 const next='a-new-long-password'
 await call('password',{current:'incorrect',next},401)
 await call('password',{current:credentials.password,next})
 await call('home',{},401)
 await call('login',credentials,401)
 credentials.password=next
 await call('login',credentials)
 const {code}=await call('issueCode',{current:credentials.password})
 credentials.password='another-test-password'
 await call('recover',{...credentials,code})
 await call('home',{},401)
 await call('recover',{...credentials,code},401)
 await call('login',credentials)
 await call('logout');await call('home',{},401)
 await call('register',{...credentials,email:'other@example.org'})
 await call('admin',{},400)
 await call('maintenance',{enabled:true},400)
 await call('pricing',{plan:'Free',projects:100,scans:100,price:0},400)
 for(const a of ['open','export','delete','restore'])await call(a,{id},404)
 await call('watch',{id,enabled:false},404)
 await call('erase',{confirm:'other@example.org'})
 await call('login',credentials);await call('delete',{id});assert.equal((await call('home')).projects.length,0)
})
test('trusted task template CRUD in disposable folder',async t=>{
 const path=mkdtempSync(join(tmpdir(),'nexora-'))
 for(const [name,s] of Object.entries(build('Tasks','daily','Tasks')))writeFileSync(join(path,name),s)
 const proc=spawn(process.execPath,['start.cjs'],{cwd:path,stdio:'inherit'})
 t.after(async()=>{if(proc.exitCode===null){const done=once(proc,'exit');proc.kill();await done}rmSync(path,{recursive:true,force:true})})
 const origin='http://127.0.0.1:4090'
 await wait(proc,origin)
 const send=async body=>(await fetch(origin+'/tasks',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)})).json()
 const rows=await send({title:'Order 4'})
 const ambiguous=await fetch(origin+'/tasks',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({title:'ambiguous',done:rows[0].id})})
 assert.equal(ambiguous.status,400)
 assert.equal((await send({}))[0].title,'Order 4')
 assert.deepEqual(await send({done:rows[0].id}),[])
})
