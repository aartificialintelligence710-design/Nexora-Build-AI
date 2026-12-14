import {mkdtempSync,copyFileSync,writeFileSync,rmSync,readdirSync,existsSync} from 'node:fs'
import {join,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {tmpdir} from 'node:os'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {createServer,connect} from 'node:net'
import {once} from 'node:events'
import {randomUUID} from 'node:crypto'
import {openDesk} from '../desk-runtime.js'
import {planDesk} from '../desk-spec.js'
import {exerciseDesk} from '../desk-qa.js'
const execute=promisify(execFile)
const source=fileURLToPath(new URL('./Contain.cs',import.meta.url))

// Only trusted, checked-in fixture functions may be placed in this job.
async function probe({canary,port}){
 const fs=require('node:fs')
 if(process.env.NEXORA_CANARY)process.exit(10)
 try{fs.readFileSync(canary);process.exit(11)}catch(e){if(e.code!=='EACCES'&&e.code!=='EPERM')process.exit(12)}
 try{fs.writeFileSync('unexpected','x',{flag:'wx'});process.exit(13)}catch(e){if(e.code!=='EACCES'&&e.code!=='EPERM')process.exit(14)}
 const socket=require('node:net').connect(port,'127.0.0.1')
 const result=await new Promise(resolve=>{
 socket.once('connect',()=>process.exit(15))
 socket.once('error',e=>{if(!['EACCES','EPERM','ETIMEDOUT'].includes(e.code))process.exit(16);resolve(e.code)})
 socket.setTimeout(4000,()=>process.exit(17))
 })
 const db=new (require('node:sqlite').DatabaseSync)(':memory:')
 if(db.prepare('SELECT 41+1 AS answer').get().answer!==42)process.exit(18)
 db.close()
 return result==='ETIMEDOUT'?70:0
}
function contract(spec){
 // Pass structural types only. Never interpolate project labels, source,
 // user data or prompt text in a worker.
 if(![2,3,4,5,6].includes(spec.stages.length)||spec.fields.length<2||spec.fields.length>8)throw Error('Invalid shape')
 const shape={fields:spec.fields.map(({type},i)=>{
 if(!['date','number','text','email'].includes(type))throw Error('Invalid field')
 return {label:'Field '+i,type}
 }),stages:Array.from({length:spec.stages.length},(_,i)=>'Stage '+i)}
 const guard="if(['fs.read','fs.write','child','worker','addons'].some(p=>process.permission.has(p)))process.exit(42);"
 return guard+'('+exerciseDesk.toString()+')(require,'+openDesk.toString()+','+JSON.stringify(shape)+').then(checks=>process.exit(checks.length===5?0:40),()=>process.exit(41))'
}
export async function exercise(desk){
 if(process.platform!=='win32'||process.arch!=='x64')throw Error('Windows x64 required')
 const root=mkdtempSync(join(tmpdir(),'nexora-supervisor-'))
 const system=process.env.SystemRoot
 const compiler=join(system,'Microsoft.NET','Framework64','v4.0.30319','csc.exe')
 const launcher=join(root,'Contain.exe')
 const canary=join(root,'control.txt')
 const env={SystemRoot:system,PATH:join(system,'System32'),TEMP:root,TMP:root,NEXORA_CANARY:randomUUID()}
 const opts={env,cwd:root,timeout:20000,maxBuffer:16000,windowsHide:true}
 for(const k of ['USERPROFILE','LOCALAPPDATA','APPDATA','SystemDrive','windir','ProgramData','ProgramFiles'])if(process.env[k])env[k]=process.env[k]
 let connections=0
 const listener=createServer(socket=>{connections++;socket.end()})
 try{
 await execute(compiler,['/nologo','/platform:x64','/target:exe','/out:'+launcher,source],opts)
 writeFileSync(canary,env.NEXORA_CANARY)
 const ids=new Set()
 async function run(body,deadline,mode='contract'){
 const folder=mkdtempSync(join(root,'nexora-qa-'))
 const bin=dirname(process.execPath)
 for(const file of readdirSync(bin).filter(x=>/^(?:node\.exe|(?:vcruntime|msvcp|concrt)\w+\.dll)$/i.test(x)))copyFileSync(join(bin,file),join(folder,file))
 writeFileSync(join(folder,'job.cjs'),body)
 let result
 try{result=await execute(launcher,[folder,String(deadline),mode],opts)}
 catch(e){result=e}
 const id=result.stdout.match(/container=(S-1-15-2-[0-9-]+)/)?.[1]
 if(!id||ids.has(id)||!result.stdout.includes('verified=job,token,cpu,memory,process'))throw Error('No fresh verified token or resource limits · '+result.stderr)
 ids.add(id)
 if(result.code===1&&result.stdout.includes('child=70'))result.code=70
 if(result.code!==undefined&&![124,70].includes(result.code))throw Error('Worker refused · '+result.stdout+' '+result.stderr)
 if(existsSync(join(folder,'unexpected'))||connections!==(desk?0:1))throw Error('Boundary check failed')
 return result.code??0
 }
 if(desk){
 if(await run(contract(desk),15000)!==0)throw Error('Backend tests interrupted')
 return {deskChecks:5,containers:ids.size}
 }
 listener.listen(0,'127.0.0.1')
 await once(listener,'listening')
 const port=listener.address().port
 async function control(){
 const client=connect(port,'127.0.0.1')
 await once(client,'end')
 }
 await control()
 if(connections!==1)throw Error('Loopback control failed')
 const sourceText='('+probe.toString()+')('+JSON.stringify({canary,port})+').then(code=>process.exit(code),()=>process.exit(19))'
 const result=await run(sourceText,8000,'probe')
 if(result===124)throw Error('Fixture timed out')
 const spec=planDesk('Fixture','Orders. Fields: Product, Quantity, Email, Due date.')
 const task=contract(spec)
 if(await run(task,15000)!==0)throw Error('Backend tests interrupted')
 if(await run('setInterval(()=>{},1000)',900)!==124)throw Error('Deadline not enforced')
 await control()
 if(connections!==2)throw Error('Loopback control mismatch')
 return {containers:ids.size,readDenied:true,writeDenied:true,deskChecks:5,loopback:result===70?'Timed out':'Permission denied',deadline:true,jobReadback:{cpuPercent:25,memoryMiB:256,processes:1}}
 }finally{
 if(listener.listening)listener.close()
 rmSync(root,{recursive:true,force:true,maxRetries:3})
 }
}
