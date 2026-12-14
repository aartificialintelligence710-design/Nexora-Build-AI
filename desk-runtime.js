// This first-party module is shared verbatim with exported desks. The only
// variable input is a JSON specification. Field names never become SQL.
export function openDesk(require, spec, filename=':memory:') {
 const {DatabaseSync}=require('node:sqlite')
 const {randomBytes,createHash,scrypt,timingSafeEqual}=require('node:crypto')
 const derive=require('node:util').promisify(scrypt)
 const db=new DatabaseSync(filename)
 const hash=s=>createHash('sha256').update(s).digest('hex')
 const one=(q,...p)=>db.prepare(q).get(...p)
 const many=(q,...p)=>db.prepare(q).all(...p)
 const run=(q,...p)=>db.prepare(q).run(...p)
 const bad=(status=400)=>{throw Object.assign(Error('Request rejected'),{status})}
 const {fields,stages}=spec
 if(!Array.isArray(fields)||fields.length<2||fields.length>8||!Array.isArray(stages)||stages.length<2||stages.length>6)bad()
 const schema=hash(JSON.stringify({fields,stages}))
 if(db.prepare('PRAGMA user_version').get().user_version>1)throw Error('Unsupported database version')
 db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=1500')
 const transaction=fn=>{
  db.exec('BEGIN IMMEDIATE')
  try{const value=fn();db.exec('COMMIT');return value}
  catch(e){db.exec('ROLLBACK');throw e}
 }
 transaction(()=>{
  db.exec(
   'CREATE TABLE IF NOT EXISTS model(id INTEGER PRIMARY KEY CHECK(id=1),digest TEXT NOT NULL);'+
   'CREATE TABLE IF NOT EXISTS members(id INTEGER PRIMARY KEY,handle TEXT UNIQUE NOT NULL,salt TEXT NOT NULL,verifier BLOB NOT NULL);'+
   'CREATE TABLE IF NOT EXISTS sessions(digest TEXT PRIMARY KEY,owner INTEGER NOT NULL REFERENCES members ON DELETE CASCADE,expires INTEGER NOT NULL);'+
   'CREATE TABLE IF NOT EXISTS items(id INTEGER PRIMARY KEY AUTOINCREMENT,owner INTEGER NOT NULL REFERENCES members ON DELETE CASCADE,revision INTEGER NOT NULL DEFAULT 1,state INTEGER NOT NULL DEFAULT 0 CHECK(state BETWEEN 0 AND '+(stages.length-1)+'),payload TEXT NOT NULL CHECK(json_valid(payload)),UNIQUE(owner,id));'+
   'CREATE TABLE IF NOT EXISTS timeline(owner INTEGER NOT NULL,item INTEGER NOT NULL,revision INTEGER NOT NULL,kind TEXT NOT NULL,note TEXT NOT NULL,created TEXT DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(owner,item,revision),FOREIGN KEY(owner,item) REFERENCES items(owner,id) ON DELETE CASCADE);'+
   'CREATE INDEX IF NOT EXISTS by_state ON items(owner,state,id);CREATE INDEX IF NOT EXISTS expiry ON sessions(expires);PRAGMA user_version=1;')
  run('INSERT OR IGNORE INTO model VALUES(1,?)',schema)
  if(one('SELECT digest FROM model').digest!==schema)throw Error('Different schema. Select a new folder.')
 })
 const clean=(s,max)=>typeof s==='string'&&s.trim()&&s.length<=max&&s.isWellFormed()?s.trim():bad()
 const valid=(data)=>{
  if(!Array.isArray(data)||data.length!==fields.length)bad()
  return data.map((s,i)=>{
   const value=clean(s,160)
   switch(fields[i].type){
    case 'text':break
    case 'email':if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))bad();break
    case 'number':if(!/^(0|[1-9]\d{0,8})(\.\d{1,2})?$/.test(value))bad();break
    case 'date':if(!/^\d{4}-\d\d-\d\d$/.test(value)||!Number.isFinite(Date.parse(value))||new Date(value).toISOString().slice(0,10)!==value)bad();break
    default:bad()
   }
   return value
  })
 }
 const fieldsFor=new Map(Object.entries({
  register:['handle','passphrase'],login:['handle','passphrase'],logout:[],list:[],
  add:['values'],edit:['id','revision','values'],move:['id','revision','state'],
  comment:['id','revision','note'],history:['id'],remove:['id','revision']
 }))
 let attempts=0,until=0
 async function dispatch(input,token=''){
  if(!input||typeof input!=='object'||Array.isArray(input))bad()
  const {action,id,revision}=input,required=fieldsFor.get(action)
  if(!required||required.length+1!==Object.keys(input).length||!required.every(k=>Object.hasOwn(input,k)))bad()
  run('DELETE FROM sessions WHERE expires<=?',Date.now())
  if(action==='login'||action==='register'){
   if(Date.now()>=until){attempts=0;until=Date.now()+60000}
   if(++attempts>20)bad(429)
   const handle=clean(input.handle,40).toLowerCase()
   if(!/^[a-z0-9][a-z0-9_-]{2,39}$/.test(handle)||typeof input.passphrase!=='string'||input.passphrase.length<12||input.passphrase.length>128)bad()
   const member=one('SELECT * FROM members WHERE handle=?',handle)
   const salt=member?.salt||randomBytes(16).toString('hex')
   const verifier=await derive(input.passphrase,salt,64)
   let owner
   if(action==='register'&&!member){
    owner=run('INSERT OR IGNORE INTO members(handle,salt,verifier) VALUES(?,?,?)',handle,salt,verifier).changes?one('SELECT id FROM members WHERE handle=?',handle).id:bad(409)
   }else if(action==='login'&&member&&timingSafeEqual(verifier,member.verifier))owner=member.id
   else bad(401)
   const issued=randomBytes(32).toString('hex')
   run('INSERT INTO sessions VALUES(?,?,?)',hash(issued),owner,Date.now()+8*3600000)
   return {issued,body:{handle}}
  }
  const digest=hash(token)
  const user=one('SELECT owner,handle FROM sessions JOIN members ON members.id=sessions.owner WHERE digest=? AND expires>?',digest,Date.now())
  if(!user)bad(401)
  const {owner,handle}=user
  if(action==='logout'){run('DELETE FROM sessions WHERE digest=?',digest);return {issued:'',body:{}}}
  if(action==='list')return {body:{handle,rows:many('SELECT id,revision,state,payload FROM items WHERE owner=? ORDER BY id DESC',owner).map(({payload,...row})=>({...row,values:JSON.parse(payload)}))}}
  if(action!=='add'&&(!Number.isSafeInteger(id)||id<1))bad()
  return transaction(()=>{
   let item=id,version=1,note=''
   if(action==='add'){
    if(one('SELECT count(*) AS n FROM items WHERE owner=?',owner).n>=500)bad(409)
    item=run('INSERT INTO items(owner,payload) VALUES(?,?)',owner,JSON.stringify(valid(input.values))).lastInsertRowid
   }else{
    const current=one('SELECT revision,state FROM items WHERE owner=? AND id=?',owner,id)
    if(!current)bad(404)
    if(action==='history')return {body:many('SELECT revision,kind,note,created FROM timeline WHERE owner=? AND item=? ORDER BY revision DESC LIMIT 100',owner,id)}
    if(revision!==current.revision)bad(409)
    if(action==='remove'){
     run('DELETE FROM items WHERE owner=? AND id=?',owner,id)
     return {body:{removed:id}}
    }
    version=current.revision+1
    if(action==='move'){
     const next=input.state
     if(!Number.isInteger(next)||next<0||next>=stages.length||Math.abs(next-current.state)!==1)bad()
     run('UPDATE items SET state=? WHERE owner=? AND id=?',next,owner,id)
     note=stages[current.state]+' → '+stages[next]
    }
    if(action==='edit')run('UPDATE items SET payload=? WHERE owner=? AND id=?',JSON.stringify(valid(input.values)),owner,id)
    if(action==='comment')note=clean(input.note,500)
    run('UPDATE items SET revision=? WHERE owner=? AND id=?',version,owner,id)
   }
   run('INSERT INTO timeline(owner,item,revision,kind,note) VALUES(?,?,?,?,?)',owner,item,version,action,note)
   return {body:{id:item,revision:version}}
  })
 }
 return {dispatch,close:()=>db.close()}
}

export function serveDesk(require,openDesk){
 const fs=require('node:fs')
 const spec=JSON.parse(fs.readFileSync('definition.json','utf8'))
 const app=openDesk(require,spec,'desk.db')
 const origin='http://127.0.0.1:4092'
 const addr=new URL(origin).host
 const routes=new Map([['/',['index.html','text/html']],['/app.js',['app.js','text/javascript']],['/style.css',['style.css','text/css']],['/definition.json',['definition.json','application/json']]])
 const cookie='desk_'+require('node:crypto').createHash('sha256').update(JSON.stringify(spec)).digest('hex').slice(0,20)
 const server=require('node:http').createServer(async(q,r)=>{
  r.setHeader('Content-Type','application/json; charset=utf-8')
  r.setHeader('X-Content-Type-Options','nosniff')
  r.setHeader('Cache-Control','no-store')
  r.setHeader('Referrer-Policy','no-referrer')
  r.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'")
  try{
   if(q.headers.host!==addr){r.writeHead(403);return r.end('{}')}
   if(q.method==='GET'&&routes.has(q.url)){
    const [file,type]=routes.get(q.url)
    r.setHeader('Content-Type',type+'; charset=utf-8')
    return r.end(fs.readFileSync(file))
   }
   if(q.method!=='POST'||q.url!=='/api'||q.headers.origin!==origin||q.headers['content-type']!=='application/json'){r.writeHead(403);return r.end('{}')}
   const raw=[]
   let size=0
   for await(const chunk of q){size+=chunk.length;if(size>12000){r.writeHead(413);return r.end('{}')}raw.push(chunk)}
   const token=(q.headers.cookie||'').split(/;\s*/).find(k=>k.startsWith(cookie+'='))?.slice(cookie.length+1)
   const {issued,body}=await app.dispatch(JSON.parse(Buffer.concat(raw).toString()),token)
   if(issued!==undefined)r.setHeader('Set-Cookie',cookie+'='+issued+'; HttpOnly; Path=/api; SameSite=Strict; Max-Age='+(issued?28800:0))
   r.end(JSON.stringify(body))
  }catch(e){r.writeHead([400,401,404,409,429].includes(e.status)?e.status:400);r.end('{}')}
 })
 server.requestTimeout=12000
 server.headersTimeout=8000
 server.maxConnections=32
 server.listen(4092,'127.0.0.1',()=>console.log('Open '+origin))
}
