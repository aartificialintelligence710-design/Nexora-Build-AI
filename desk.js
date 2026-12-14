import {openDesk,serveDesk} from './desk-runtime.js'
import {front} from './desk-frontend.js'
import {hash} from './engine.js'
import {worker} from './pipeline.js'

export const backend=()=>'// Node 24 · local use only. Run in a new folder for each schema.\n('+serveDesk.toString()+')(require,'+openDesk.toString()+')'
// Retain the ability to recheck the first-party API after a presentation-only
// edit. A signed previous compiler decision must bind the exact definition.
export function retainedDefinition(files,previous){
 const text=files['definition.json']
 if(!text||!previous?.blueprint?.definitionDigest||previous.blueprint.definitionDigest!==hash(text)||files['start.cjs']!==backend())return
 try{
  const spec=JSON.parse(text)
  if(JSON.stringify(spec,null,2)===text)return spec
 }catch{}
}
export async function windowsContract(files,spec){
 if(process.env.NEXORA_DESK_WINDOWS!=='1'||process.platform!=='win32'||!spec||files['start.cjs']!==backend()||files['definition.json']!==JSON.stringify(spec,null,2))return 'Incomplete'
 try{
 const {exercise}=await import('./windows/worker.js')
 const outcome=await exercise(spec)
 return outcome.containers===1&&outcome.deskChecks===5?'Passed':'Incomplete'
 }catch{return 'Incomplete'}
}
export function frontend(spec){
 return {...front(spec),'definition.json':JSON.stringify(spec,null,2),
 'README.md':'# Local workspace\n\nReview the files, then run node start.cjs with Node 24 in this folder and visit http://127.0.0.1:4092. Create a different test account for each private board. No public access, recovery, email or deployment. Use synthetic data only. Store desk.db privately and back it up with the server stopped. Use a new folder for a changed schema. Removing a record removes its notes and history.'}
}
export async function deskChecks(files,spec,runner=worker){
 const test={name:'Desk kernel contract',status:'Incomplete'}
 if(!spec||files['start.cjs']!==backend()||files['definition.json']!==JSON.stringify(spec,null,2))return [test]
 try{
 const outcome=await runner({spec},10000,'desk')
 if(outcome.digest!==hash(JSON.stringify(spec)))return [test]
 if(outcome.failed)return [{...test,status:'Failed'}]
 if(!Array.isArray(outcome.cases)||outcome.cases.length!==5||new Set(outcome.cases).size!==5)return [test]
 return outcome.cases.map(name=>({name:'Desk kernel · '+name,status:'Passed'}))
 }catch{return [test]}
}
