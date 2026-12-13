import {unpack} from './archive.js'
import {safeFile,uniquePaths} from './paths.js'
import {signingKey,publicKey,seal,authentic} from './evidence.js'
import http from 'node:http'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {randomBytes,randomUUID,scrypt,timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'
import {workflow} from './workflow.js'
import {hash} from './engine.js'
import {generate,configuration} from './provider.js'
import {zip} from './zip.js'
const port=Number(process.env.PORT||3787),host='127.0.0.1:'+port
const db=new DatabaseSync(process.env.DB||'studio.db')
db.exec(readFileSync('schema.sql','utf8'))
const key=signingKey(process.env.DB===':memory:'),issuer=publicKey(key)
const one=(q,...p)=>db.prepare(q).get(...p),all=(q,...p)=>db.prepare(q).all(...p),run=(q,...p)=>db.prepare(q).run(...p)
function event(owner,action){
 run('INSERT INTO events(owner,action) VALUES(?,?)',owner,action)
 run('DELETE FROM events WHERE owner=? AND id NOT IN (SELECT id FROM events WHERE owner=? ORDER BY id DESC LIMIT 250)',owner,owner)
}
const fail=(message='Invalid request',status=400)=>{throw {message,status}}
const str=(s,max)=>typeof s==='string'&&s.trim()&&s.length<=max?s.trim():fail()
const plans={Free:5,Starter:10,Professional:25,Business:50,Agency:100}
const pages=new Map([['/',['index.html','text/html']],['/ui.js',['ui.js','text/javascript']],['/ui.css',['ui.css','text/css']],['/logo.svg',['logo.svg','image/svg+xml']]])
let period=0,count=0,auth=0
function validate(files){
 if(!files||typeof files!=='object'||Array.isArray(files)||!Object.keys(files).length||Object.keys(files).length>25||Buffer.byteLength(JSON.stringify(files))>150000)fail('Use 1–25 text files under 150 KB total')
 if(!uniquePaths(Object.keys(files)))fail('Duplicate or conflicting file paths')
 for(const [f,s] of Object.entries(files))if(!safeFile(f)||typeof s!=='string'||s.includes('\0')||!s.isWellFormed())fail('Unsupported filename or content')
}
function snapshot(p,version){
 const x=one('SELECT * FROM versions WHERE project=? AND v=?',p.id,version)
 if(!x)fail('Version unavailable')
 const files=JSON.parse(x.files),report=JSON.parse(x.report)
 const integrity=authentic(report,files,issuer,p.id,x.v)?'Signature verified':report.signature?'Signature mismatch':'Legacy unsigned snapshot'
 if(integrity==='Signature mismatch')fail('Passport or source changed. Recover from a verified backup.',409)
 return {...p,v:x.v,brief:x.brief,files,report,integrity,history:all('SELECT v,brief FROM versions WHERE project=? ORDER BY v DESC',p.id)}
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
 if(q.method==='GET'&&pages.has(q.url)){const [file,type]=pages.get(q.url);r.setHeader('Content-Type',type+'; charset=utf-8');return r.end(readFileSync(file))}
 if(q.method!=='POST'||q.url!=='/api'||q.headers.origin!=='http://'+host||q.headers['content-type']!=='application/json')fail('Origin rejected',403)
 if(Date.now()>period){period=Date.now()+60000;count=auth=0}
 if(++count>180)fail('Slow down',429)
 let raw=''
 q.setEncoding('utf8')
 for await(const part of q){raw+=part;if(raw.length>180000)fail('Too large',413)}
 const b=JSON.parse(raw),a=b.action
 const token=hash(q.headers.cookie?.match(/(?:^|; )sid=([a-f0-9]{64})/)?.[1]||'')
 run('DELETE FROM sessions WHERE expires<=?',Date.now())
 if(['login','register'].includes(a)){
 if(++auth>12)fail('Try again in a minute',429)
 const email=str(b.email,160).toLowerCase()
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||typeof b.password!=='string'||b.password.length<12||b.password.length>128)fail('Enter an email and 12–128 character password')
 const u=one('SELECT * FROM users WHERE email=?',email),salt=u?.salt||randomBytes(16).toString('hex')
 const digest=await promisify(scrypt)(b.password,salt,64)
 let id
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
 const uid=user.id,admin=String(uid)===process.env.ADMIN_ID&&!!process.env.ADMIN_ID
 const list=()=>all('SELECT id,name,kind,max(v) AS v FROM projects JOIN versions ON project=id WHERE owner=? GROUP BY id ORDER BY projects.rowid DESC',uid)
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
 run('DELETE FROM sessions WHERE owner=?',uid)
 event(uid,'password changed')
 db.exec('COMMIT')
 }catch(e){db.exec('ROLLBACK');throw e}
 r.setHeader('Set-Cookie','sid=; Max-Age=0; Path=/; HttpOnly; SameSite=Strict')
 return send({})
 }
 if(a==='connection'){
 try{const result=await generate('Return headline Connection ready',new AbortController().signal,'Website')
 run('UPDATE users SET tokens=tokens+? WHERE id=?',result.tokens,uid)
 return send({tokens:result.tokens})}catch{fail('Local model unavailable or busy',503)}
 }
 if(a==='home')return send({events:all('SELECT action,created FROM events WHERE owner=? ORDER BY id DESC LIMIT 12',uid),user,admin,plans,projects:list(),model:configuration()?.model||null,provider:configuration()?.provider||null,ledger:all('SELECT plan,created FROM ledger WHERE owner=?',uid)})
 if(a==='admin'&&admin)return send({events:all('SELECT owner,action,created FROM events ORDER BY id DESC LIMIT 50'),users:all('SELECT id,email,plan,tokens FROM users'),projects:one('SELECT count(*) AS total FROM projects'),reports:one('SELECT count(*) AS total FROM versions'),tickets:all('SELECT * FROM tickets')})
 if(a==='support'){run('INSERT INTO tickets(owner,message) VALUES(?,?)',uid,str(b.message,1200));return send({})}
 if(a==='plan'&&Object.hasOwn(plans,b.plan)&&typeof b.plan==='string'){
 if(list().length>plans[b.plan])fail('Remove projects before downgrading')
 run('UPDATE users SET plan=? WHERE id=?',b.plan,uid);run('INSERT INTO ledger(owner,plan,created) VALUES(?,?,?)',uid,b.plan,new Date().toISOString());return send({})}
 if(a==='logout'||a==='erase'){
 if(a==='erase'&&b.confirm===user.email)run('DELETE FROM users WHERE id=?',uid)
 else if(a==='erase')fail()
 run('DELETE FROM sessions WHERE token=?',token);r.setHeader('Set-Cookie','sid=; Max-Age=0; Path=/; HttpOnly; SameSite=Strict');return send({})}
 const fresh=a==='new'
 let p=fresh?{id:randomUUID(),name:str(b.name,70),kind:b.kind}:one('SELECT id,name,kind FROM projects WHERE id=? AND owner=?',str(b.id,40),uid)
 if(!p)fail('Unavailable',404)
 const latest=fresh?0:one('SELECT max(v) AS v FROM versions WHERE project=?',p.id).v
 if(a==='deploy')fail('Production disabled. Required evidence and authorization incomplete.',403)
 if(a==='delete'){event(uid,'delete project');run('DELETE FROM projects WHERE id=?',p.id);return send({})}
 if(a==='open')return send(snapshot(p,b.v||latest))
 if(a==='export'){
 event(uid,'export');const x=snapshot(p,b.v||latest)
 r.setHeader('Content-Type','application/zip');return r.end(zip(x.files))}
 if(!fresh&&latest!==b.v)fail('Reopen the latest version before editing',409)
 if(latest>=100)fail('Version limit reached')
 let files,brief,tokens=0
 if(fresh||a==='rebuild'){
 brief=str(b.brief,1800)
 if(!['Website','PWA','Tasks','Records','Import'].includes(p.kind))fail()
 if(p.kind==='Import'){
 if(b.archive){try{files=unpack(Buffer.from(str(b.archive,160000),'base64'))}catch{fail('Invalid or unsupported ZIP. Try individual text files.')}}
 else files=b.files
 }

 }else if(a==='save'){files=b.files;brief='Source edit'}
 else if(a==='restore'){files=snapshot(p,b.from).files;brief='Restored v'+b.from}
 else if(a==='repair'||a==='review'){files=snapshot(p,latest).files;brief=a==='repair'?'Baseline hardening and retest':'New review'}
 else fail()
 if(fresh&&list().length>=plans[user.plan])fail('Project limit reached')
 const compile=(fresh||a==='rebuild')&&p.kind!=='Import'
 const ac=new AbortController()
 r.on('close',()=>ac.abort())
 let result
 try{
 result=await workflow({files,kind:p.kind,name:p.name,brief,compile,ai:b.ai===true,signal:ac.signal,validate,auto:a==='repair'||compile,previous:fresh?null:snapshot(p,latest).report})
 }catch(e){if(e.status)throw e;fail(compile&&b.ai?'Model or build unavailable. Retry without AI.':'Build interrupted',503)}
 files=result.files;tokens=result.tokens
 if(!one('SELECT token FROM sessions WHERE owner=? AND token=? AND expires>?',uid,token,Date.now()))fail('Session expired',401)
 if(!fresh&&one('SELECT max(v) AS v FROM versions WHERE project=?',p.id).v!==latest)fail('Project changed. Reload before editing.',409)
 if(fresh&&list().length>=plans[one('SELECT plan FROM users WHERE id=?',uid).plan])fail('Project limit reached')
 const report=seal({project:p.id,version:latest+1,...result.report},key)
 db.exec('BEGIN')
 try{
 if(fresh)run('INSERT INTO projects VALUES(?,?,?,?)',p.id,uid,p.name,p.kind)
 event(uid,a+' / '+p.kind+' / '+report.gate)
 run('INSERT INTO versions VALUES(?,?,?,?,?)',p.id,latest+1,brief,JSON.stringify(files),JSON.stringify(report))
 run('UPDATE users SET tokens=tokens+? WHERE id=?',tokens,uid);db.exec('COMMIT')
 }catch(e){db.exec('ROLLBACK');throw e}
 send(snapshot(p,latest+1))
 }catch(e){r.statusCode=e.status||400;send({error:e.status?e.message:'Request could not be processed'})}
}).listen(port,'127.0.0.1',()=>console.log('Nexora http://'+host))
