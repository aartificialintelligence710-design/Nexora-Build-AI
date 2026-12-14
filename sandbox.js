import {includeLimits} from './planning.js'
import {spawn} from 'node:child_process'
import {randomUUID} from 'node:crypto'
import {build} from './engine.js'
import {patch} from './review.js'
import {isDeepStrictEqual} from 'node:util'
// No host mounts. Only generated, fixed-template artifacts qualify.
export function options(image,name){
 if(!/^node@sha256:[a-f0-9]{64}$/.test(image))throw Error('Pinned image required')
 return ['run','--pull=never','--rm','-i','--name',name,'--network=none','--read-only','--cap-drop=ALL','--security-opt=no-new-privileges','--user=65534:65534','--memory=192m','--memory-swap=192m','--cpus=0.5','--pids-limit=32','--ulimit','nofile=128:128','--tmpfs','/job:rw,noexec,nosuid,nodev,size=8m,mode=1777','--workdir=/job',image,'node','-e','('+fixture.toString()+')()']
}
async function fixture(){
 const fs=require('node:fs')
 const assert=require('node:assert/strict')
 assert.equal(process.getuid(),65534)
 assert.equal(process.versions.node.split('.')[0],'24')
 const read=path=>fs.readFileSync(path,'utf8').trim()
 const status=read('/proc/self/status')
 assert.match(status,/^CapEff:\s+0+$/m)
 assert.match(status,/^NoNewPrivs:\s+1$/m)
 const mounts=read('/proc/self/mountinfo').split('\n').map(row=>row.split(' '))
 const root=mounts.find(row=>row[4]==='/')
 const job=mounts.find(row=>row[4]==='/job')
 assert.ok(root[5].split(',').includes('ro'))
 for(const flag of ['rw','noexec','nosuid','nodev'])assert.ok(job[5].split(',').includes(flag))
 assert.equal(job[job.indexOf('-')+1],'tmpfs')
 const space=fs.statfsSync('/job')
 assert.ok(space.blocks>0&&space.bsize*space.blocks<=8*1024*1024)
 // Require cgroup v2 files in the container's own cgroup namespace.
 assert.equal(read('/sys/fs/cgroup/memory.max'),String(192*1024*1024))
 assert.equal(read('/sys/fs/cgroup/memory.swap.max'),'0')
 assert.equal(read('/sys/fs/cgroup/pids.max'),'32')
 const [quota,period]=read('/sys/fs/cgroup/cpu.max').split(/\s+/).map(Number)
 assert.equal(quota/period,0.5)
 assert.deepEqual(Object.keys(require('node:os').networkInterfaces()).filter(n=>n!=='lo'),[])
 let raw=''
 process.stdin.setEncoding('utf8')
 for await(const data of process.stdin)raw+=data
 const {files,kind,fields}=JSON.parse(raw)
 assert.ok(['Tasks','Records'].includes(kind))
 for(const name of ['index.html','style.css','app.js','start.cjs'])fs.writeFileSync(name,files[name])
 require('/job/start.cjs')
 const origin='http://127.0.0.1:4090'
 await new Promise(r=>setImmediate(r))
 const response=await fetch(origin)
 assert.equal(await response.text(),files['index.html'])
 const post=(body,source=origin)=>fetch(origin+'/tasks',{method:'POST',headers:{origin:source,'content-type':'application/json'},body:JSON.stringify(body)})
 assert.equal((await post({},'https://example.org')).status,400)
 assert.deepEqual(await (await post({})).json(),[])
 if(kind==='Tasks'){
 const rows=await (await post({title:'Synthetic record'})).json()
 assert.equal(rows[0].title,'Synthetic record')
 assert.deepEqual(await (await post({done:rows[0].id})).json(),[])
 }else{
 assert.equal((await post({values:[]})).status,400)
 const values=fields.map(f=>({email:'test@example.invalid',date:'2026-01-01',number:'4',text:'Fixture'})[f.type])
 const [row]=await (await post({values,editing:null})).json()
 assert.deepEqual(JSON.parse(row.title),values)
 const changed=values.map(v=>v==='4'?'8':v==='Fixture'?'Updated':v==='2026-01-01'?'2026-01-02':'next@example.invalid')
 const updated=await (await post({values:changed,editing:row.id})).json()
 assert.deepEqual(JSON.parse(updated[0].title),changed)
 assert.deepEqual(await (await post({done:row.id})).json(),[])
 }
 fs.writeSync(1,'fixture-ok')
 process.exit(0)
}
const socket=process.platform==='win32'?'npipe:////./pipe/docker_engine':'unix:///var/run/docker.sock'
export function command(args,input='',timeout=5000,launch=spawn){
 return new Promise((resolve,reject)=>{
 const child=launch('docker',['--host',socket,...args],{windowsHide:true,stdio:['pipe','pipe','ignore']})
 let output='',interrupted=''
 const stop=reason=>{interrupted=reason;child.kill()}
 const timer=setTimeout(()=>stop('deadline'),timeout)
 child.on('error',()=>{clearTimeout(timer);reject(Error('Docker unavailable'))})
 child.stdin.on('error',()=>{})
 child.stdout.on('data',b=>{if(!interrupted){output+=b;if(output.length>1024)stop('output')}})
 child.on('close',code=>{
 clearTimeout(timer)
 if(interrupted||code===null||[125,126,127].includes(code))return reject(Error('Interrupted · '+(interrupted||'runtime')))
 resolve({code,output})
 })
 child.stdin.end(input)
 })
}
let running=false
export async function sandbox(files,kind,image=process.env.QA_IMAGE,design,run=command){
 if(!image||running||!design||!['Tasks','Records'].includes(kind))return 'Incomplete'
 const name='nexora-'+randomUUID()
 running=true
 try{
 const args=options(image,name)
 const expected=patch(includeLimits(build(design.name,design.brief,kind,design.copy),design.brief,kind))
 if(!isDeepStrictEqual(files,expected))return 'Incomplete'
 let status='Incomplete'
 try{
 const {code,output}=await run(args,JSON.stringify({files:expected,kind,fields:design.copy.fields}),15000)
 status=code===0&&output==='fixture-ok'?'Passed':'Failed'
 }catch{}finally{
 // --rm is normally sufficient. Confirm removal even after an interrupted client.
 if(status!=='Passed')await run(['rm','-f',name]).catch(()=>{})
 const result=await run(['ps','-aq','--filter','name=^/'+name+'$'])
 if(result.code!==0||result.output.trim())status='Incomplete'
 }
 return status
 }catch{return 'Incomplete'}finally{running=false}
}
