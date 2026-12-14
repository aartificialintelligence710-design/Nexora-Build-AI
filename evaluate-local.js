import {corpus,evaluate} from './generation-cases.js'
import {workflow} from './workflow.js'
import {withRuntime} from './local-runtime.js'
import {selectProject} from './routing.js'
import {writeFileSync,mkdirSync} from 'node:fs'
import {randomUUID} from 'node:crypto'

delete process.env.QA_IMAGE
delete process.env.NEXORA_GHSA
delete process.env.NEXORA_DESK_WINDOWS
const config={provider:'Local compatible',model:'nexora-qwen'}
const results=[]
const chosen=process.argv.slice(2)
if(chosen.some(value=>!corpus[Number(value)-1]||String(Number(value))!==value))throw Error('Select case numbers from 1 to '+corpus.length)
const path='releases/evaluation-'+randomUUID()+'.json'
mkdirSync('releases',{recursive:true})
console.log('Local evaluation',path)
await withRuntime(async()=>{
 for(const [index,entry] of corpus.entries()){
  if(chosen.length&&!chosen.includes(String(index+1)))continue
  const [kind,brief]=entry
  const row={case:index+1,kind}
  let result
  try{
   result=await workflow({kind,name:'Evaluation',brief,compile:true,ai:true,config,signal:AbortSignal.timeout(125000),auto:true,validate:files=>{if(Buffer.byteLength(JSON.stringify(files))>150000)throw Error()}})
   Object.assign(row,evaluate(entry,result))
   if(!row.tokens)row.missed.push('inference')
   if(selectProject(brief).kind!==kind)row.missed.push('selection')
  }catch{row.missed=[result?'evaluation':'generation']}
  results.push(row)
  writeFileSync(path,JSON.stringify(results,null,2))
  console.log(row.case,kind,row.missed.length?row.missed.join(', '):'criteria met',row.warnings?.length||0,'warnings')
 }
})
const failed=results.filter(r=>r.missed.length)
console.log(results.length-failed.length,'of',results.length,'met the recorded criteria')
if(failed.length)process.exitCode=2
