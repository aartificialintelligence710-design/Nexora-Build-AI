import {unpack} from './archive.js'
import {refine,reviseIntro} from './refine.js'
import {monitor} from './monitor.js'
import {migrateLegacy,historical} from './legacy.js'
import {operatorProof} from './operator.js'
import {stripeSandbox,redeem} from './billing.js'
import {safeFile,uniquePaths} from './paths.js'
import {enabled,providers,lock,unlock} from './vault.js'
import {signingKey,publicKey,seal,authentic} from './evidence.js'
import http from 'node:http'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {randomBytes,randomUUID,scrypt,timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'
import {workflow} from './workflow.js'
import {codeActions,codingAPI,codingOptions,draftsFor} from './coding-api.js'
import {selectProject} from './routing.js'
import {runJournal} from './runs.js'
import {relay,verification} from './verification.js'
import {bindReview,currentPolicy,freshness} from './freshness.js'
import {hash} from './engine.js'
import {generate,configuration} from './provider.js'
import {zip} from './zip.js'
const port=Number(process.env.PORT||3787),host='127.0.0.1:'+port
const db=new DatabaseSync(process.env.DB||'studio.db')
db.exec(readFileSync('schema.sql','utf8'))
migrateLegacy(db)
const journal=runJournal(db)
const addresses=verification(db,relay())
const key=signingKey(process.env.DB===':memory:'),issuer=publicKey(key)
const payments=process.env.STRIPE_TEST_SECRET?stripeSandbox(process.env.STRIPE_TEST_SECRET):null
function currentPlan(uid){
 if(!payments)return one('SELECT plan FROM users WHERE id=?',uid)?.plan
 return one("SELECT plan FROM orders WHERE owner=? AND state='verified' AND expires>?",uid,Date.now())?.plan||'Free'
}
const one=(q,...p)=>db.prepare(q).get(...p),all=(q,...p)=>db.prepare(q).all(...p),run=(q,...p)=>db.prepare(q).run(...p)
// An unset or unregistered ID must never turn a future signup into an administrator.
const operator=/^[1-9]\d*$/.test(process.env.ADMIN_ID||'')?one('SELECT id FROM users WHERE id=?',process.env.ADMIN_ID)?.id:null
const proof=operatorProof(db,process.env.ADMIN_TOTP_SECRET,operator)
function event(owner,action){
 run('INSERT INTO events(owner,action) VALUES(?,?)',owner,action)
 run('DELETE FROM events WHERE owner=? AND id NOT IN (SELECT id FROM events WHERE owner=? ORDER BY id DESC LIMIT 250)',owner,owner)
}
const fail=(message='Invalid request',status=400)=>{throw {message,status}}
const watches=monitor(db,issuer,event,report=>freshness(report,currentPolicy()))
watches.schedule()
const str=(s,max)=>typeof s==='string'&&s.trim()&&s.length<=max?s.trim():fail()
function billing(){
 const tiers=all('SELECT * FROM pricing ORDER BY projects')
 return {tiers,plans:Object.fromEntries(tiers.map(x=>[x.plan,x.projects]))}
}
const pages=new Map([['/',['index.html','text/html']],['/ui.js',['ui.js','text/javascript']],['/ui.css',['ui.css','text/css']],['/logo.svg',['logo.svg','image/svg+xml']]])
pages.set('/operations.js',['operations.js','text/javascript'])
pages.set('/paths.js',['paths.js','text/javascript'])
pages.set('/routing.js',['routing.js','text/javascript'])
pages.set('/example.json',['examples/form-field.json','application/json'])
for(const file of ['source-ui.js','projection.js'])pages.set('/'+file,[file,'text/javascript'])
let period=0,count=0,auth=0
function validate(files){
 if(!files||typeof files!=='object'||Array.isArray(files)||!Object.keys(files).length||Object.keys(files).length>25||Buffer.byteLength(JSON.stringify(files))>150000)fail('Use 1–25 text files under 150 KB total')
 if(!uniquePaths(Object.keys(files)))fail('Duplicate or conflicting file paths')
 for(const [f,s] of Object.entries(files))if(!safeFile(f)||/(^|\/)(node_modules|vendor|dist|coverage|build)(\/|$)/i.test(f)||typeof s!=='string'||s.includes('\0')||!s.isWellFormed())fail('Unsupported filename or content')
}
function snapshot(p,version){
 const x=one('SELECT * FROM versions WHERE project=? AND v=?',p.id,version)
 if(!x)fail('Version unavailable')
 const files=JSON.parse(x.files),report=JSON.parse(x.report)
 const integrity=authentic(report,files,issuer,p.id,x.v)?'Signature verified':historical(db,x)?'Legacy unsigned snapshot':'Signature mismatch'
 if(integrity==='Signature mismatch')fail('Passport or source changed. Recover from a verified backup.',409)
 const outdated=freshness(report,currentPolicy())
 return {...p,v:x.v,brief:x.brief,files,report,integrity,outdated,history:all('SELECT v,brief FROM versions WHERE project=? ORDER BY v DESC',p.id)}
}
http.createServer(async(q,r)=>{
 r.setHeader('Content-Type','application/json')
 r.setHeader('Cache-Control','no-store')
 r.setHeader('X-Content-Type-Options','nosniff')
 r.setHeader('Referrer-Policy','no-referrer')
 r.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
 const send=x=>r.end(JSON.stringify(x))
 try{
 if(q.headers.host!==host)fail('Host rejected',403)
 if(q.method==='GET'&&q.url==='/passport-public.pem'){
 r.setHeader('Content-Type','application/octet-stream')
 r.setHeader('Content-Disposition','attachment; filename="passport-public.pem"')
 return r.end(issuer)
 }
 if(q.method==='GET'&&pages.has(q.url)){const [file,type]=pages.get(q.url);r.setHeader('Content-Type',type+'; charset=utf-8');return r.end(readFileSync(file))}
 if(q.method!=='POST'||q.url!=='/api'||q.headers.origin!=='http://'+host||q.headers['content-type']!=='application/json')fail('Origin rejected',403)
 if(Date.now()>period){period=Date.now()+60000;count=auth=0}
 if(++count>180)fail('Slow down',429)
 let raw=''
 q.setEncoding('utf8')
 for await(const part of q){raw+=part;if(raw.length>180000)fail('Too large',413)}
 const b=JSON.parse(raw),a=b.action
 const {plans,tiers}=billing()
 const maintenance=one("SELECT value FROM settings WHERE name='maintenance'")?.value==='on'
 const token=hash(q.headers.cookie?.match(/(?:^|; )sid=([a-f0-9]{64})/)?.[1]||'')
 run('DELETE FROM sessions WHERE expires<=?',Date.now())
 if(a==='recover'){
 if(++auth>12)fail('Try again in a minute',429)
 const email=str(b.email,160).toLowerCase(),code=str(b.code,64)
 if(typeof b.password!=='string'||b.password.length<12||b.password.length>128)fail('Choose a 12–128 character password')
 const salt=randomBytes(16).toString('hex')
 const digest=(await promisify(scrypt)(b.password,salt,64)).toString('hex')
 db.exec('BEGIN IMMEDIATE')
 try{
 const row=one('SELECT owner FROM recovery JOIN users ON owner=users.id WHERE email=? AND recovery.digest=? AND expires>?',email,hash(code),Date.now())
 if(!row)fail('Invalid or expired recovery code',401)
 run('DELETE FROM recovery WHERE owner=?',row.owner)
 run('DELETE FROM sessions WHERE owner=?',row.owner)
 run('UPDATE users SET salt=?,digest=? WHERE id=?',salt,digest,row.owner)
 event(row.owner,'recovered account')
 db.exec('COMMIT')
 }catch(e){db.exec('ROLLBACK');throw e}
 return send({})
 }
 if(['login','register'].includes(a)){
 if(++auth>12)fail('Try again in a minute',429)
 const email=str(b.email,160).toLowerCase()
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||typeof b.password!=='string'||b.password.length<12||b.password.length>128)fail('Enter an email and 12–128 character password')
 const u=one('SELECT * FROM users WHERE email=?',email),salt=u?.salt||randomBytes(16).toString('hex')
 const digest=await promisify(scrypt)(b.password,salt,64)
 let id
 if(a==='register'&&maintenance)fail('Registration paused',503)
 if(a==='register'&&!u)id=run('INSERT INTO users(email,salt,digest) VALUES(?,?,?)',email,salt,digest.toString('hex')).lastInsertRowid
 else if(a==='login'&&u&&timingSafeEqual(digest,Buffer.from(u.digest,'hex')))id=u.id
 else fail('Account or password unavailable',401)
 if(a==='login'&&!one('SELECT id FROM users WHERE id=? AND digest=?',id,u.digest))fail('Try again',401)
 event(id,a)
 const sid=randomBytes(32).toString('hex')
 run('INSERT INTO sessions VALUES(?,?,?)',hash(sid),id,Date.now()+28800000)
 r.setHeader('Set-Cookie','sid='+sid+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=28800')
 return send({})
 }
 const user=one('SELECT users.id,email,plan,tokens FROM users JOIN sessions ON users.id=sessions.owner WHERE token=?',token)
 if(!user)fail('Sign in first',401)
 const uid=user.id,operatorAccount=uid===operator
 const needsProof=operatorAccount&&!!proof&&!proof.active(token)
 const admin=operatorAccount&&!needsProof
 if(a==='unlock'&&operatorAccount&&proof){
 if(++auth>12)fail('Try again in a minute',429)
 if(!proof.confirm(token,b.code))fail('Invalid or previously used code',403)
 event(uid,'operator challenge passed')
 return send({})
 }
 if(needsProof&&['admin','maintenance','pricing','resolve'].includes(a))fail('Verify your authenticator code again',403)
 const periodKey=new Date().toISOString().slice(0,7)
 user.plan=currentPlan(uid)
 const ac=new AbortController()
 r.on('close',()=>ac.abort())
 if(a==='runStatus'||a==='cancelRun'){
 const id=str(b.job,36)
 return send(a==='runStatus'?journal.status(uid,id):journal.cancel(uid,id))
 }
 if(a==='runs')return send(journal.recent(uid))
 const profile=one('SELECT provider,model,budget FROM profiles WHERE owner=?',uid)
 const usage=one('SELECT scans,requests FROM usage WHERE owner=? AND period=?',uid,periodKey)||{scans:0,requests:0}
 function inference(){
 if(!b.cloud)return configuration()
 if(!enabled()||!profile||b.cloud!==profile.provider+'/'+profile.model)fail('Confirm the current provider and model',409)
 if(usage.requests>=profile.budget)fail('Monthly provider request limit reached',429)
 const {sealed}=one('SELECT sealed FROM profiles WHERE owner=?',uid)
 const key=unlock(sealed,JSON.stringify([uid,profile.provider,profile.model]))
 run('INSERT INTO usage(owner,period,requests) VALUES(?,?,1) ON CONFLICT(owner,period) DO UPDATE SET requests=requests+1',uid,periodKey)
 event(uid,'provider request / '+profile.provider)
 return {...profile,key}
 }
 if(maintenance&&!admin&&!['home','open','export','logout','erase','password','support','forget','delete'].includes(a))fail('Maintenance in progress. Your projects are read-only.',503)
 if(a==='provider'){
 if(!enabled())fail('Operator vault unavailable',503)
 const {provider,model,budget}=b
 if(!providers.includes(provider)||typeof model!=='string'||!/^[a-z0-9][a-z0-9._:/-]{0,119}$/i.test(model)||!Number.isInteger(budget)||budget<0||budget>100||typeof b.key!=='string'||!/^[!-~]{12,512}$/.test(b.key)||model.includes(b.key))fail('Check the provider, model, key and request limit')
 const sealed=lock(b.key,JSON.stringify([uid,provider,model]))
 run('INSERT OR REPLACE INTO profiles VALUES(?,?,?,?,?)',uid,provider,model,sealed,budget)
 event(uid,'provider saved / '+provider)
 return send({})
 }
 if(a==='sendVerification'){
 const outcome=await addresses.issue(uid,token)
 event(uid,'verification requested')
 return send(outcome)
 }
 if(a==='verifyEmail'){
 const outcome=addresses.confirm(uid,token,b.code)
 event(uid,'email confirmed')
 return send(outcome)
 }
 if(a==='forget'){
 run('DELETE FROM profiles WHERE owner=?',uid)
 event(uid,'provider removed')
 return send({})
 }
 const list=()=>all('SELECT id,name,kind,max(v) AS v FROM projects JOIN versions ON project=id WHERE owner=? GROUP BY id ORDER BY projects.rowid DESC',uid)
 if(codeActions.includes(a))return send(await codingAPI({db,one,run,all,uid,token,profile,admin,b,ac,journal,event,snapshot,key,issuer,str,fail,billing,currentPlan,periodKey,validate}))
 if(a==='billing'){
 const orders=all("SELECT id,plan,cents,state,expires FROM orders WHERE owner=? ORDER BY rowid DESC LIMIT 50",uid)
 return send({sandbox:!!payments,orders})
 }
 if(a==='cancelPlan'&&payments){
 run("UPDATE orders SET state='ended' WHERE owner=? AND state IN ('verified','pending')",uid)
 event(uid,'sandbox plan ended');return send({})
 }
 if(payments&&['checkout','redeem'].includes(a)){
 const live=()=>{if(!one('SELECT token FROM sessions WHERE token=? AND expires>?',token,Date.now()))fail('Sign in again',401)}
 if(a==='checkout'){
 const tier=tiers.find(x=>x.plan===b.plan)
 if(!tier||!tier.price||tier.plan==='Free'||list().length>tier.projects)fail('Check the plan and project limit')
 const order=await payments.create(tier.plan,tier.price*100,'http://'+host)
 live()
 run('INSERT INTO orders(id,owner,plan,cents,reference) VALUES(?,?,?,?,?)',order.id,uid,tier.plan,tier.price*100,order.reference)
 event(uid,'sandbox checkout');return send({url:order.url})
 }
 const order=one("SELECT * FROM orders WHERE owner=? AND id=? AND state='pending'",uid,str(b.order,250))
 if(!order)fail('Order unavailable',404)
 await payments.verify(order)
 live()
 if(list().length>plans[order.plan])fail('Project limit exceeded')
 redeem(db,order);event(uid,'verified sandbox checkout')
 return send({})
 }
 if(a==='issueCode'){
 if(++auth>12)fail('Try again in a minute',429)
 const old=one('SELECT salt,digest FROM users WHERE id=?',uid)
 if(typeof b.current!=='string'||b.current.length>128||!timingSafeEqual(await promisify(scrypt)(b.current,old.salt,64),Buffer.from(old.digest,'hex')))fail('Incorrect password',401)
 if(!one('SELECT token FROM sessions WHERE owner=? AND token=? AND expires>?',uid,token,Date.now()))fail('Sign in again',401)
 const code=randomBytes(24).toString('base64url')
 run('INSERT OR REPLACE INTO recovery VALUES(?,?,?)',uid,hash(code),Date.now()+90*86400000)
 event(uid,'issued recovery code')
 return send({code})
 }
 if(a==='password'){
 if(++auth>12)fail('Try again in a minute',429)
 if(typeof b.current!=='string'||b.current.length>128||typeof b.next!=='string'||b.next.length<12||b.next.length>128||b.current===b.next)fail('Choose a different 12–128 character password')
 const old=one('SELECT salt,digest FROM users WHERE id=?',uid)
 if(!timingSafeEqual(await promisify(scrypt)(b.current,old.salt,64),Buffer.from(old.digest,'hex')))fail('Incorrect password',401)
 const salt=randomBytes(16).toString('hex')
 const digest=(await promisify(scrypt)(b.next,salt,64)).toString('hex')
 if(!one('SELECT token FROM sessions WHERE token=? AND expires>?',token,Date.now()))fail('Sign in again',401)
 db.exec('BEGIN')
 try{
 run('UPDATE users SET salt=?,digest=? WHERE id=?',salt,digest,uid)
 run('DELETE FROM recovery WHERE owner=?',uid)
 run('DELETE FROM sessions WHERE owner=?',uid)
 event(uid,'password changed')
 db.exec('COMMIT')
 }catch(e){db.exec('ROLLBACK');throw e}
 r.setHeader('Set-Cookie','sid=; Max-Age=0; Path=/; HttpOnly; SameSite=Strict')
 return send({})
 }
 if(a==='connection'){
 const config=inference()
 try{const result=await generate('Return headline Connection ready',ac.signal,'Website',config)
 run('UPDATE users SET tokens=tokens+? WHERE id=?',result.tokens,uid)
 return send({tokens:result.tokens,fallback:result.fallback})}catch(e){if(e.status===429)throw e;fail('Model unavailable or busy',503)}
 }
 if(a==='home')return send({coding:codingOptions(profile),drafts:draftsFor(all,uid),verification:addresses.state(uid,token),maintenance,tiers,usage,providers,profile,vault:enabled(),events:all('SELECT action,created FROM events WHERE owner=? ORDER BY id DESC LIMIT 12',uid),user,admin,needsProof,plans,projects:list(),model:configuration()?.model||null,provider:configuration()?.provider||null,fallback:configuration()?.fallback||null,ledger:all('SELECT plan,created FROM ledger WHERE owner=? ORDER BY id DESC LIMIT 50',uid)})
 if(a==='admin'&&admin)return send({events:all('SELECT owner,action,created FROM events ORDER BY id DESC LIMIT 50'),users:all('SELECT id,email,plan,tokens,coalesce(scans,0) scans,coalesce(requests,0) requests FROM users LEFT JOIN usage ON owner=id AND period=?',periodKey),projects:one('SELECT count(*) AS total FROM projects'),reports:one('SELECT count(*) AS total FROM versions'),tickets:all('SELECT id,owner,message,closed FROM tickets LEFT JOIN resolutions ON ticket=id ORDER BY id DESC LIMIT 100'),memory:Math.round(process.memoryUsage().rss/1048576),uptime:Math.round(process.uptime())})
 if(admin&&a==='maintenance'&&typeof b.enabled==='boolean'){
 run("INSERT OR REPLACE INTO settings VALUES('maintenance',?)",b.enabled?'on':'off')
 event(uid,'maintenance '+(b.enabled?'on':'off'));return send({})
 }
 if(admin&&a==='resolve'&&Number.isSafeInteger(b.ticket)){
 run('INSERT OR IGNORE INTO resolutions VALUES(?,CURRENT_TIMESTAMP)',b.ticket)
 event(uid,'closed ticket '+b.ticket);return send({})
 }
 if(admin&&a==='pricing'&&typeof b.plan==='string'&&Object.hasOwn(plans,b.plan)){
 if(![b.price,b.projects,b.scans].every(v=>Number.isSafeInteger(v)&&v>=0&&v<=10000)||b.projects<1||b.projects>100||b.scans<1||(b.plan==='Free'&&b.price!==0))fail('Check price and limits')
 run('UPDATE pricing SET price=?,projects=?,scans=? WHERE plan=?',b.price,b.projects,b.scans,b.plan)
 event(uid,'updated terms / '+b.plan);return send({})
 }
 if(a==='support'){run('INSERT INTO tickets(owner,message) VALUES(?,?)',uid,str(b.message,1200));return send({})}
 if(!payments&&a==='plan'&&Object.hasOwn(plans,b.plan)&&typeof b.plan==='string'){
 if(list().length>plans[b.plan])fail('Remove projects before downgrading')
 run('UPDATE users SET plan=? WHERE id=?',b.plan,uid);run('INSERT INTO ledger(owner,plan,created) VALUES(?,?,?)',uid,b.plan,new Date().toISOString());return send({})}
 if(a==='logout'||a==='erase'){
 if(a==='erase'&&b.confirm===user.email)run('DELETE FROM users WHERE id=?',uid)
 else if(a==='erase')fail()
 run('DELETE FROM sessions WHERE token=?',token);r.setHeader('Set-Cookie','sid=; Max-Age=0; Path=/; HttpOnly; SameSite=Strict');return send({})}
 const fresh=a==='new'
 const routing=fresh&&b.kind==='Auto'?selectProject(str(b.brief,1800)):null
 if(routing)b.kind=routing.kind
 let p=fresh?{id:randomUUID(),name:str(b.name,70),kind:b.kind}:one('SELECT id,name,kind FROM projects WHERE id=? AND owner=?',str(b.id,40),uid)
 if(!p)fail('Unavailable',404)
 const latest=fresh?0:one('SELECT max(v) AS v FROM versions WHERE project=?',p.id).v
 if(a==='deploy')fail('Production disabled. Required evidence and authorization incomplete.',403)
 if(a==='delete'){event(uid,'delete project');run('DELETE FROM projects WHERE id=?',p.id);return send({})}
 if(a==='watch'&&typeof b.enabled==='boolean'){
 watches.configure(p.id,b.enabled)
 event(uid,b.enabled?'integrity enabled':'integrity disabled')
 return send({watch:watches.status(p.id)})
 }
 if(a==='open')return send({...snapshot(p,b.v||latest),watch:watches.status(p.id)})
 if(!fresh&&['rebuild','refine','rewrite','suggestIntro'].includes(a)&&snapshot(p,latest).report.source)fail('Use a source change for this version.',409)
 if(a==='suggestIntro'){
 if(maintenance&&!admin||p.kind==='Import'||b.v!==latest||!configuration()||b.cloud)fail('Local rewrite unavailable',409)
 const request=str(b.brief,500)
 const source=snapshot(p,latest)
 let proposal
 try{proposal=await generate(request,ac.signal,'Revision',configuration())}catch{fail('Local model unavailable. Retry or edit manually.',503)}
 if(ac.signal.aborted||!one('SELECT token FROM sessions WHERE owner=? AND token=? AND expires>?',uid,token,Date.now()))fail('Session expired',401)
 run('UPDATE users SET tokens=tokens+? WHERE id=?',proposal.tokens,uid)
 event(uid,'local introduction suggestion')
 reviseIntro(source.files,proposal.copy)
 return send({headline:proposal.copy.headline,description:proposal.copy.description,fallback:proposal.fallback})
 }
 if(a==='export'){
 event(uid,'export');const x=snapshot(p,b.v||latest)
 r.setHeader('Content-Type','application/zip');return r.end(zip(x.files))}
 if(!fresh&&latest!==b.v)fail('Reopen the latest version before editing',409)
 if(latest>=100)fail('Version limit reached')
 let files,brief,tokens=0
 if(fresh||a==='rebuild'){
 brief=str(b.brief,1800)
 if(!['Website','PWA','Tasks','Records','Desk','Import'].includes(p.kind))fail()
 if(p.kind==='Import'){
 if(b.archive){try{files=unpack(Buffer.from(str(b.archive,160000),'base64'))}catch{fail('Invalid or unsupported ZIP. Try individual text files.')}}
 else files=b.files
 }

 }else if(a==='refine'&&p.kind!=='Import'){
 brief=str(b.brief,500)
 files=refine(snapshot(p,latest).files,brief)
 }else if(a==='rewrite'&&p.kind!=='Import'){
 brief='Reviewed introduction'
 files=reviseIntro(snapshot(p,latest).files,{headline:str(b.headline,90),description:str(b.description,360)})
 }else if(a==='save'){files=b.files;brief='Source edit'}
 else if(a==='restore'){files=snapshot(p,b.from).files;brief='Restored v'+b.from}
 else if(a==='repair'||a==='review'){files=snapshot(p,latest).files;brief=a==='repair'?'Baseline hardening and retest':'New review'}
 else fail()
 if(fresh&&list().length>=plans[user.plan])fail('Project limit reached')
 const compile=(fresh||a==='rebuild')&&p.kind!=='Import'
 if(!compile)validate(files)
 if(usage.scans>=tiers.find(x=>x.plan===user.plan).scans)fail('Monthly review limit reached',429)
 const job=journal.start(uid,b.job,p.kind,a,ac)
 try{
 const config=compile&&b.ai===true?inference():null
 const policy=currentPolicy()
 run('INSERT INTO usage(owner,period,scans) VALUES(?,?,1) ON CONFLICT(owner,period) DO UPDATE SET scans=scans+1',uid,periodKey)
 let result
 try{
 result=await workflow({step:job.step,files,kind:p.kind,name:p.name,brief,compile,config,revise:a==='rewrite',ai:compile&&b.ai===true,signal:ac.signal,validate,auto:a==='repair'||compile,previous:fresh?null:snapshot(p,latest).report})
 }catch(e){if(e.status)throw e;fail(compile&&b.ai?'Model or build unavailable. Retry without AI.':'Build interrupted',503)}
 files=result.files;tokens=result.tokens
 if(ac.signal.aborted)fail('Build cancelled',409)
 if(!admin&&one("SELECT value FROM settings WHERE name='maintenance'")?.value==='on')fail('Maintenance in progress',503)
 if(!one('SELECT token FROM sessions WHERE owner=? AND token=? AND expires>?',uid,token,Date.now()))fail('Session expired',401)
 if(!fresh&&one('SELECT max(v) AS v FROM versions WHERE project=?',p.id).v!==latest)fail('Project changed. Reload before editing.',409)
 if(fresh&&list().length>=plans[currentPlan(uid)])fail('Project limit reached')
 bindReview(result.report,policy,currentPolicy())
 if(routing)result.report.selection=routing
 const report=seal({project:p.id,version:latest+1,...result.report},key)
 db.exec('BEGIN')
 try{
 if(fresh)run('INSERT INTO projects VALUES(?,?,?,?)',p.id,uid,p.name,p.kind)
 event(uid,a+' / '+p.kind+' / '+report.gate)
 run('INSERT INTO versions VALUES(?,?,?,?,?)',p.id,latest+1,brief,JSON.stringify(files),JSON.stringify(report))
 run('UPDATE users SET tokens=tokens+? WHERE id=?',tokens,uid)
 job.finish('Saved')
 db.exec('COMMIT')
 }catch(e){db.exec('ROLLBACK');throw e}
 send({...snapshot(p,latest+1),watch:watches.status(p.id)})
 }catch(e){
 job.finish(ac.signal.aborted?'Cancelled':'Failed')
 if(ac.signal.aborted)fail('Build cancelled',409)
 throw e
 }finally{job.release()}
 }catch(e){r.statusCode=e.status||400;send({error:e.status?e.message:'Request could not be processed'})}
}).listen(port,'127.0.0.1',()=>console.log('Nexora http://'+host))
