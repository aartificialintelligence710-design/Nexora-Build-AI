// Explicit opt-in integration check on Windows. No external provider or founder data.
import {spawn} from 'node:child_process'
import {createReadStream} from 'node:fs'
import {createHash} from 'node:crypto'
import {once} from 'node:events'
import {setTimeout as wait} from 'node:timers/promises'
import assert from 'node:assert/strict'
import {resolve,dirname} from 'node:path'
import {createServer} from 'node:net'

export async function withRuntime(task){
const folder=resolve('private/inference')
const model=resolve('private/qwen.gguf')
const exe=resolve(folder,'llama-server.exe')
for(const [path,expected] of [
 [exe,'8f3d4c007ce18d85ceb1258030510c4270a4a6d4cc6273a29ac348d4a580f9a9'],
 [resolve(folder,'llama-server-impl.dll'),'a8ab4e81483359fd9a684af64518026caf326c4ed0afbf67f36d6753b15b2a33'],
 [model,'74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db']
]){
 const hash=createHash('sha256')
 for await(const data of createReadStream(path))hash.update(data)
 assert.equal(hash.digest('hex'),expected,'Unexpected dependency digest')
}
const port=createServer().listen(1234,'127.0.0.1')
await once(port,'listening')
await new Promise(done=>port.close(done))
const runtime=spawn(exe,['-m',model,'--offline','--no-ui','--no-slots','--no-ui-mcp-proxy','--no-mmproj','--host','127.0.0.1','--port','1234','-t','2','-c','2048','-np','1','--alias','nexora-qwen','--log-disable'],{
 cwd:folder,env:{SystemRoot:process.env.SystemRoot,PATH:folder+';'+dirname(process.execPath),TEMP:process.env.TEMP},windowsHide:true,stdio:['ignore','ignore','inherit']})
const done=once(runtime,'exit')
const stop=()=>{if(runtime.exitCode===null)runtime.kill()}
process.once('exit',stop)
process.once('SIGINT',stop)
try{
 let ready=false
 for(let i=0;i<120;i++){
 assert.equal(runtime.exitCode,null,'Local runtime exited early')
 if(await fetch('http://127.0.0.1:1234/health',{signal:AbortSignal.timeout(800)}).then(r=>r.ok,()=>false)){ready=true;break}
 await wait(400)
 }
 assert.ok(ready,'Model did not become ready')
 await task(done)
}finally{
 if(runtime.exitCode===null)runtime.kill()
 await done
 process.off('exit',stop)
 process.off('SIGINT',stop)
 console.log('Local inference process stopped')
}
}
