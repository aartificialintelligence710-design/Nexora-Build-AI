import {exercise} from './windows/worker.js'
try{
 const results=await exercise()
 const {workflow}=await import('./workflow.js')
 process.env.NEXORA_DESK_WINDOWS='1'
 const {report}=await workflow({name:'Local fixture',kind:'Desk',brief:'Bookings. Fields: Name, Email, Due date, Cost:number. Stages: New, Confirmed.',compile:true,auto:true,validate:()=>{}})
 if(!report.tests.some(t=>t.name==='Desk API contract · disposable Windows profile'&&t.status==='Passed')||report.gate!=='Blocked')throw Error('Build contract unavailable')
 console.log('PASS opt-in Desk build in a separate AppContainer, production remains blocked')
 console.log(results)
 if(results.loopback!=='Permission denied'){console.error('Incomplete · timed out without explicit denial');process.exitCode=2}
}catch(e){console.error(e.message,e.stdout||'');process.exitCode=2}
