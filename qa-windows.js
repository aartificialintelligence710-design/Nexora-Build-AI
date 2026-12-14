import {exercise} from './windows/worker.js'
try{
 const results=await exercise()
 console.log(results)
 if(results.loopback!=='Permission denied'){console.error('Incomplete · timed out without explicit denial');process.exitCode=2}
}catch(e){console.error(e.message,e.stdout||'');process.exitCode=2}
