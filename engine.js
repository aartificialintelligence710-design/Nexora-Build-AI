import {designSheet} from './design.js'
import {normalize,schema,records} from './records.js'
import {createHash} from 'node:crypto'
import {Script} from 'node:vm'
import * as vm from 'node:vm'
export const hash=x=>createHash('sha256').update(x).digest('hex')
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export function build(name,brief,kind,copy={}){
 copy=normalize(copy)
 const tasks=kind==='Tasks'||kind==='Records', pwa=kind==='PWA'
 const cafe=/coffee|cafe|bakery/i.test(brief)
 const items=tasks?['Add a task','Mark it complete','Review your list']:cafe?['Morning espresso','Fresh pastries','Weekend brunch']:['Discover','Plan','Get started']
 const color=copy.accent||['green','red','purple','blue'].find(c=>brief.toLowerCase().includes(c))
 const accent=({green:'#106246',red:'#a22e26',purple:'#6134ac',blue:'#2148bb'})[color]||(cafe?'#833e20':'#153970')
 const title=escape(name)
 const files={'index.html':`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><link rel="stylesheet" href="style.css">${pwa?'<link rel="manifest" href="manifest.webmanifest">':''}</head>
<body><header><b>◆ &nbsp; ${title}</b><a href="#details">${tasks?'Tasks':'Explore'} ↓</a></header><main><h1>${escape(String(copy.headline||name).slice(0,100))}</h1><p>${escape(String(copy.description||brief).slice(0,400))}</p>
<section id="details">${tasks?'<form><input required maxlength="140" aria-label="Task" placeholder="New task"><button>Add task</button></form><ul></ul>':items.map((s,i)=>'<details><summary>0'+(i+1)+' &nbsp; '+escape(String(copy.items?.[i]||s).slice(0,60))+'</summary><p>'+escape(String(copy.details?.[i]||[brief,'Choose a time that works for you.','Contact '+name+' for availability.'][i]).slice(0,240))+'</p></details>').join('')}</section></main>${tasks||pwa?'<script src="app.js"></script>':''}</body></html>`,
 'style.css':`*{box-sizing:border-box}body{background:#faf8f2;color:${accent};margin:0 auto;width:min(88%,980px);font:18px/1.5 system-ui;overflow-wrap:anywhere}header,form{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:22px 0}header,details,li{border-bottom:1px solid}a{color:inherit}h1{font:normal clamp(46px,9vw,106px)/1 Georgia;letter-spacing:-.05em;margin:10vh 0 20px}p{max-width:600px}section{margin:7vh 0}summary,button{cursor:pointer}details,li{padding:20px 0}input,button{font:inherit;min-width:0;padding:10px}button{background:${accent};color:white;border:none}li button{margin-left:20px}`}
 if(tasks){
 files['app.js']=`async function sync(action={}) {
 const res=await fetch('/tasks',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(action)})
 if(!res.ok) return alert('Could not save task')
 const ul=document.querySelector('ul')
 ul.replaceChildren()
 for(const row of await res.json()){
 const li=document.createElement('li'), b=document.createElement('button')
 li.textContent=row.title
 b.textContent='Complete'
 b.onclick=()=>sync({done:row.id})
 li.append(b);ul.append(li)
 }
}
document.querySelector('form').onsubmit=e=>{e.preventDefault();const input=document.querySelector('input');if(input.value.trim())sync({title:input.value.trim()});input.value=''}
sync()`
 files['start.cjs']=`const db=new (require('node:sqlite').DatabaseSync)('tasks.db')
db.exec('CREATE TABLE IF NOT EXISTS tasks(id INTEGER PRIMARY KEY,title TEXT NOT NULL)')
require('node:http').createServer(async(q,r)=>{
 try{
 if(q.headers.host!=='127.0.0.1:4090')throw Error()
 if(q.url==='/tasks'&&q.method==='POST'&&q.headers.origin==='http://127.0.0.1:4090'&&q.headers['content-type']==='application/json'){
 let raw=''
 q.setEncoding('utf8')
 for await(const part of q){raw+=part;if(raw.length>1024)throw Error()}
 const x=JSON.parse(raw)
 if(!x||typeof x!=='object'||Array.isArray(x))throw Error()
 if(typeof x.title==='string'&&x.title.trim()&&x.title.length<=140&&Object.keys(x).length===1)db.prepare('INSERT INTO tasks(title) VALUES(?)').run(x.title);else if(Object.keys(x).length&&(!Number.isSafeInteger(x.done)||Object.keys(x).length!==1))throw Error()
 if(Number.isSafeInteger(x.done))db.prepare('DELETE FROM tasks WHERE id=?').run(x.done)
 r.setHeader('Content-Type','application/json')
 return r.end(JSON.stringify(db.prepare('SELECT * FROM tasks').all()))
 }
 const entry=new Map([['/',['index.html','text/html']],['/app.js',['app.js','text/javascript']],['/style.css',['style.css','text/css']]]).get(q.url)
 if(!entry)throw Error()
 r.setHeader('Content-Type',entry[1]);r.end(require('node:fs').readFileSync(entry[0]))
 }catch{r.writeHead(400);r.end()}
}).listen(4090,'127.0.0.1')`
 }
 files['style.css']+='\n'+designSheet(brief,kind,accent)+'\n'
 if(pwa){
 files['icon.svg']='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="'+accent+'"/><circle cx="50" cy="50" r="26" fill="white"/></svg>'
 files['manifest.webmanifest']=JSON.stringify({name,short_name:name.slice(0,12),start_url:'./',display:'standalone',icons:[{src:'icon.svg',sizes:'any',type:'image/svg+xml'}]})
 files['app.js']="if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js')"
 const release=hash(JSON.stringify(files)).slice(0,16)
 files['sw.js']=`self.oninstall=e=>e.waitUntil(caches.open('site-${release}').then(c=>c.addAll(['./','style.css','app.js','icon.svg','manifest.webmanifest'])))
self.onfetch=e=>e.respondWith(fetch(e.request).catch(()=>caches.open('site-${release}').then(c=>c.match(e.request))))`
 }
 if(copy.layout==='cards'&&!tasks)files['style.css']+='section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr));gap:14px}details{padding:24px;background:white;border-radius:18px}'
 if(kind==='Records')return records(files,schema(brief,copy))
 return files
}
export function inspect(files,kind){
 const findings=[],tests=[]
 const check=(name,ok)=>tests.push({name,status:ok?'Passed':'Failed'})
 for(const [file,s] of Object.entries(files)){
 if(/\.(js|cjs|mjs)$/i.test(file)){
 try{
 if(/\.mjs$/i.test(file))new vm.SourceTextModule(s)
 else try{new Script(s)}catch(e){
 if(/\.cjs$/i.test(file)||!/\b(?:import|export|await)\b/.test(s))throw e
 new vm.SourceTextModule(s)
 }
 check(file+' syntax',true)
 }catch{check(file+' syntax',false)}
 }
 if(file.endsWith('.json')||file.endsWith('.webmanifest'))try{JSON.parse(s);check(file+' JSON',true)}catch{check(file+' JSON',false)}
 for(const [i,line] of s.split('\n').entries()){
 const add=(severity,title,fix)=>findings.push({file,line:i+1,severity,title,fix,status:'Requires manual review'})
 if(/(?:api[_-]?key|password|secret)\s*["']?\s*[:=]\s*["'][^"']{6}|BEGIN .*PRIVATE KEY|sk-[a-zA-Z0-9_-]{18}/i.test(line))add('High','Possible embedded credential','Remove the value, rotate it if real, and use server secrets.')
 if(/\.innerHTML\s*=|\beval\s*\(/.test(line))add('High','Dynamic code or HTML sink','Use textContent or structured data to prevent unwanted script execution.')
 if(/http:\/\//.test(line)&&!line.includes('127.0.0.1')&&!line.includes('www.w3.org'))add('Medium','Plain HTTP reference','Review transport privacy and use HTTPS.')
 }
 }
 const html=files['index.html']
 if(html!==undefined){
 check('Page title',/<title>[^<]+<\/title>/i.test(html))
 check('Mobile viewport',/name=["']viewport/.test(html))
 const ids=new Map()
 check('Local resources',[...html.matchAll(/\s(?:href|src)\s*=\s*(?:"([^"]+)"|'([^']+)')/gi)].every(m=>{
  const [url,fragment]=(m[1]??m[2]).split('#')
  const path=url.split('?')[0].replace(/^\.\//,'').replace(/^\//,'')||'index.html'
  if(!Object.hasOwn(files,path))return false
  if(!fragment)return true
  if(!ids.has(path))ids.set(path,new Set([...files[path].matchAll(/\sid\s*=\s*(?:"([^"]+)"|'([^']+)')/gi)].map(x=>x[1]??x[2])))
  return ids.get(path).has(fragment)
 }))
 }else if(!['Import','Source'].includes(kind))check('Entry page',false)
 check('Source under 100 KiB',Buffer.byteLength(JSON.stringify(files))<102400)
 for(const name of ['Dependency audit','Isolated browser QA','Production configuration','Independent security review'])tests.push({name,status:'Incomplete'})
 return {sha256:hash(JSON.stringify(files)),verifiedAt:new Date().toISOString(),tool:'Guard text rules 0.1 / Node '+process.version,findings,tests,gate:gate(tests,findings),limitations:'Static checks only. No certification. Invalid after source, runtime or configuration changes.'}
}
export function gate(t,f){return !['Build','Authentication','Authorization','Tenant isolation','Dependency audit','Isolated browser QA','Independent security review','Production configuration','Runtime containment','Deployment authorization'].every(n=>t.some(x=>x.name===n&&x.status==='Passed'))||t.some(x=>x.status!=='Passed')||f.some(x=>['Critical','High'].includes(x.severity))?'Blocked':'Eligible for review'}
export function repair(files){
 const out={...files}
 if(out['index.html']&&!/name=["']viewport/.test(out['index.html']))out['index.html']=out['index.html'].replace(/<head>/i,'<head><meta name="viewport" content="width=device-width,initial-scale=1">')
 return out
}
