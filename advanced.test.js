import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {DatabaseSync} from 'node:sqlite'
import {inspect} from './engine.js'
import studio from './test-studio.cjs'
import {models,askSource} from './coding-model.js'
import {changes,applyOperations,contextFor,validateSource} from './changes.js'
import {develop,reviewSource} from './specialists.js'

const operation=(path,content,action='create')=>({path,content,action})
const response=(...operations)=>({summary:'Project source',criteria:['Inspect both pages on mobile'],dependencies:[],operations})
const source=response(operation('index.html','<title>Home</title><meta name="viewport"><a href="info.html">Visit</a>'),operation('info.html','<h1>Second page</h1>'),operation('app.mjs','export const data = 3; throw Error("inert")'))
const brief='Create a studio.'
const signal=AbortSignal.timeout(90000)
test('capability clues never turn headings into passing acceptance tests and removed test sources are reported',async()=>{
 const files={'index.html':'<h1>API, database and roles</h1>','unit.test.mjs':'export const total = 2'}
 const {report}=await reviewSource(files,null,{},false,'Full-stack database with roles and automated tests')
 assert.equal(report.source.coverage.filter(x=>x.missing).length,3)
 assert.equal(report.source.coverage.find(x=>x.name==='Automated tests').missing,false)
 assert.ok(report.tests.some(t=>t.name.startsWith('Automated tests')&&t.status==='Incomplete'))
 const result=await reviewSource({'index.html':files['index.html']},report,{})
 assert.ok(result.report.change.regressions.some(t=>t.includes('Automated tests')))
})
test('local resources require both the named file and an existing fragment',()=>{
 const status=ref=>inspect({'index.html':'<a href="'+ref+'">Open</a>','about.html':"<h2 id='work'>Work</h2>"},'Source').tests.find(t=>t.name==='Local resources').status
 assert.equal(status('about.html?view=1#work'),'Passed')
 assert.equal(status('about.html#missing'),'Failed')
 assert.equal(status('missing.html#work'),'Failed')
})
test('coding profiles, source scope and dependency boundaries',()=>{
 assert.deepEqual(models({LOCAL_CODING_MODEL:'nexora-qwen,code-a,code-b',OLLAMA_CODING_MODEL:'acme:8b'}).map(x=>x.model),['code-a','code-b','acme:8b'])
 const files={'src/main.js':'export const x = 5','README.md':'notes'}
 assert.deepEqual(contextFor(files,['README.md']),{'README.md':'notes'})
 for(const p of ['../x.js','C:/x.js','build/x.js','src/MAIN.js','src/main.js','README.md/foo.js','a.png'])assert.throws(()=>applyOperations(files,[operation(p,'data')]))
 assert.throws(()=>applyOperations(files,[operation('src/main.js','replacement','modify')],['README.md']))
 assert.throws(()=>contextFor({'config.js':'const password="synthetic-only"'},['config.js']))
 assert.throws(()=>validateSource({'web/package.json':'{"dependencies":{"a":"file:elsewhere"}}'}))
 assert.throws(()=>applyOperations({},[operation('index.html','index.html content')]))
 assert.throws(()=>validateSource({'nested/theme.css':'body {color:blue;'}))
 assert.doesNotThrow(()=>validateSource({'good.css':'body{content:"{"} /* } */'}))
 assert.equal(changes(files,files).length,0)
})
test('independent review flags unsafe form and install hooks despite server entry',async()=>{
 const {report}=await reviewSource({'start.cjs':'const a=0','index.html':'<form method="post"></form><form><input type="password"></form>','package.json':'{"scripts":{"install":"fixture"}}'},null,{mode:'recheck'})
 assert.ok(report.findings.some(f=>f.title==='Review password form submission'))
 assert.ok(report.findings.some(f=>f.title==='Install hook declared'))
 assert.equal(report.gate,'Blocked')
})
test('transport contracts for all six adapters with synthetic responses',async()=>{
 const content=JSON.stringify(source)
 for(const [provider,body] of Object.entries({
  Gemini:{candidates:[{content:{parts:[{text:content}]}}]},
  Claude:{content:[{type:'text',text:content}]},
  Ollama:{response:content},OpenAI:null,OpenRouter:null,'Local compatible':null
 })){
  const key=provider==='Ollama'||provider==='Local compatible'?undefined:'synthetic-provider-marker'
  const got=await askSource({provider,model:'coding',key},'Developer','draft',{brief},signal,async(url,params)=>{
   assert.equal(params.redirect,'error')
   assert.equal(new URL(url).protocol,key?'https:':'http:')
   assert.ok(params.body.includes('operations'))
   assert.ok(!params.body.includes('synthetic-provider-marker'))
   return Response.json(body||{choices:[{message:{content}}]})
  })
  assert.deepEqual(got.value,source)
 }
 await assert.rejects(askSource({model:'code',provider:'Local compatible'},'Developer','draft',{},signal,async()=>Response.json({choices:[{message:{content},finish_reason:'length'}]})))
})
test('direct requests retry invalid structure once, never fall back to a compiler',async()=>{
 let n=0
 const result=await develop({mode:'direct',brief,signal,ask:async()=>({tokens:2,value:++n===1?{}:source})})
 assert.equal(result.trace.calls,2)
 assert.equal(result.files['info.html'],'<h1>Second page</h1>')
 await assert.rejects(develop({mode:'direct',brief,signal,ask:async()=>({tokens:1,value:{}})}))
 await assert.rejects(reviewSource({'bad.js':'const x = ;'},null,{}))
})
test('multi-role handoffs, scoped files and rollback on new security findings with synthetic model replies',async()=>{
 const reply={summary:'Review',concerns:[],recommendations:[]}
 const roles=[]
 const tasks=['Frontend','Database','Backend'].map((role,i)=>({role,goal:'Write file',paths:[['index.html','schema.sql','api.js'][i]]}))
 const ask=async(c,role,type,data)=>{
  roles.push(role)
  assert.ok(!JSON.stringify(data).includes('unshared'))
  const patch=(...operations)=>({summary:role,operations})
  const value={
   Product:{summary:'Requirements',criteria:['Home page'],risks:[]},
   Architecture:{summary:'Plan',dependencies:[],tasks},
   Database:patch(operation('schema.sql','CREATE TABLE a (id integer);')),
   Backend:patch(operation('api.js','export const x = 42;')),
   Frontend:patch(operation('index.html','<h1>Home</h1>')),
   'Functional QA':patch(operation('test/a.js','throw Error("test not run")')),
   'Security review':{...reply,concerns:['Review transport']},
   'Security repair':patch(operation('api.js','export const rejectUnauthorized=false','modify'))
  }[role]||reply
  return {value,tokens:4}
 }
 const {files,trace}=await develop({mode:'team',brief,signal,base:{'other.txt':'unshared'},ask})
 assert.equal(files['other.txt'],'unshared')
 assert.equal(files['api.js'],'export const x = 42;')
 assert.ok(trace.notes.some(x=>x.reverted))
 assert.deepEqual(roles,['Product','Architecture','Design','Database','Backend','Frontend','Functional QA','Security review','Security repair','Independent critique','Performance'])
 assert.equal(trace.tokens,roles.length*4)
})
test('signed draft API with owner binding, explicit approval, deletion, rollback, stale and replay checks',async t=>{
 const credentials={email:'advanced@example.test',password:'synthetic test password'}
 const port=4178,origin='http://127.0.0.1:'+port
 const app=studio(port,credentials)
 t.after(()=>app.stop())
 await once(app.cp.stdout,'data')
 let cookie=''
 async function api(action,b={},status=200){
  const r=await fetch(origin+'/api',{headers:{origin,cookie,'content-type':'application/json'},method:'POST',body:JSON.stringify({action,...b})})
  const body=await r.json()
  assert.equal(r.status,status,action+' '+(body.error||''))
  if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0]
  return body
 }
 await api('login',credentials)
 const opts={mode:'exchange',name:'Example',brief,response:source}
 await api('sourcePropose',{...opts,mode:'direct',model:'unavailable'},409)
 await api('sourcePropose',{...opts,response:{}},422)
 const {id:draft}=await api('sourcePropose',opts)
 assert.equal((await api('home')).projects.length,0)
 const owner=cookie
 await api('register',{email:'second@example.test',password:credentials.password})
 await api('sourceOpen',{draft},404)
 cookie=owner
 const initial=await api('sourceOpen',{draft})
 const digest=initial.report.sha256
 assert.equal(initial.report.gate,'Blocked')
 assert.equal(initial.report.source.mode,'exchange')
 await api('sourceAccept',{draft,digest},409)
 const acceptance={draft,digest,confirm:true}
 const {id}=await api('sourceAccept',acceptance)
 await api('sourceAccept',acceptance,404)
 await api('deploy',{id},403)
 await api('rebuild',{id,v:1,brief},409)
 const update={id,v:1,brief:'Retire the second page',mode:'exchange',selected:['index.html'],response:response(operation('index.html','<h1>Hello</h1>','modify'),operation('info.html','','delete'))}
 await api('sourcePropose',update,422)
 update.selected.push('info.html')
 const pack=await api('sourceRequest',update)
 assert.ok(!pack.prompt.includes('throw Error'))
 const {id:next}=await api('sourcePropose',update)
 const {id:stale}=await api('sourcePropose',update)
 const item=await api('sourceOpen',{draft:next})
 assert.ok(item.report.change.regressions.length)
 const save={draft:next,digest:item.report.sha256,confirm:true}
 await api('sourceAccept',save,409)
 await api('sourceAccept',{...save,deleted:['info.html']})
 await api('sourceOpen',{draft:stale},409)
 await api('sourceDiscard',{draft:stale})
 assert.equal((await api('open',{id})).files['app.mjs'],initial.files['app.mjs'])
 const restored=await api('restore',{id,v:2,from:1})
 assert.deepEqual(restored.files,initial.files)
 assert.equal(restored.integrity,'Signature verified')
 assert.equal(restored.report.gate,'Blocked')
 const {id:tamper}=await api('sourcePropose',opts)
 const db=new DatabaseSync(app.DB)
 db.prepare("UPDATE source_drafts SET name='altered' WHERE id=?").run(tamper)
 db.close()
 await api('sourceOpen',{draft:tamper},409)
})
