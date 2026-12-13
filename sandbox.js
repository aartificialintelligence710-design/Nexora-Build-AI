import {spawn} from 'node:child_process'
import {randomUUID} from 'node:crypto'
// No host mounts. Only generated, fixed-template artifacts qualify.
export function options(image,name){
 if(!/^node@sha256:[a-f0-9]{64}$/.test(image))throw Error('Pinned image required')
 return ['run','--pull=never','--rm','-i','--name',name,'--network=none','--read-only','--cap-drop=ALL','--security-opt=no-new-privileges','--user=65534:65534','--memory=192m','--memory-swap=192m','--cpus=0.5','--pids-limit=32','--ulimit','nofile=128:128','--tmpfs','/job:rw,noexec,nosuid,nodev,size=8m,mode=1777','--workdir=/job',image,'node','-e','('+fixture.toString()+')()']
}
async function fixture(){
 const fs=require('node:fs')
 const assert=require('node:assert/strict')
 assert.equal(process.getuid(),65534)
 assert.deepEqual(Object.keys(require('node:os').networkInterfaces()).filter(n=>n!=='lo'),[])
 let raw=''
 process.stdin.setEncoding('utf8')
 for await(const data of process.stdin)raw+=data
 const {files,kind}=JSON.parse(raw)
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
 }else assert.equal((await post({values:[]})).status,400)
 fs.writeSync(1,'fixture-ok')
 process.exit(0)
}
let running=false
export async function sandbox(files,kind,image=process.env.QA_IMAGE){
 if(!image||running)return 'Incomplete'
 const name='nexora-'+randomUUID()
 running=true
 try{
 const args=options(image,name)
 return await new Promise(resolve=>{
 const child=spawn('docker',args,{windowsHide:true,stdio:['pipe','pipe','ignore']})
 let output='',expired=false
 const timer=setTimeout(()=>{
 expired=true;child.kill()
 spawn('docker',['rm','-f',name],{windowsHide:true,stdio:'ignore',timeout:5000}).on('error',()=>{})
 },15000)
 child.on('error',()=>resolve('Incomplete'))
 child.stdin.on('error',()=>{})
 child.stdout.on('data',b=>{output+=b;if(output.length>1000)child.kill()})
 child.on('close',code=>{clearTimeout(timer);resolve(expired||code===null||code===125?'Incomplete':code===0&&output==='fixture-ok'?'Passed':'Failed')})
 child.stdin.end(JSON.stringify({files,kind}))
 })
 }catch{return 'Incomplete'}finally{running=false}
}
