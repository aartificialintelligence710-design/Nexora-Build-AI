// Optional interactive launcher. Run only on a trusted PC with the verified dependencies.
import {withRuntime} from './local-runtime.js'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
await withRuntime(async runtimeExit=>{
 const studio=spawn(process.execPath,['server.js'],{env:{...process.env,LOCAL_MODEL:'nexora-qwen'},stdio:'inherit'})
 const exit=once(studio,'exit')
 try{
 await Promise.race([runtimeExit,exit])
 }finally{
 if(studio.exitCode===null)studio.kill()
 await exit
 }
})
