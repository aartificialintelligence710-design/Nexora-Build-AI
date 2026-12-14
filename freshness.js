import {readFileSync,statSync} from 'node:fs'
import {hash} from './engine.js'

const modules=['visual-review.js','projection.js','changes.js','coding-model.js','specialists.js','coding-briefs.js','coding-api.js','cloud.js','engine.js','design.js','records.js','desk-frontend.js','desk-spec.js','refine.js','review.js','worker.js','verify-worker.js','advisories.js','pipeline.js','workflow.js','planning.js','routing.js','desk.js','desk-runtime.js','desk-qa.js','desk-check.js','sandbox.js','windows/Contain.cs','windows/worker.js','freshness.js','server.js','evidence.js','paths.js','archive.js','zip.js']
function rules(){
 return hash(JSON.stringify(modules.map(file=>hash(readFileSync(new URL(file,import.meta.url))))))
}
const loaded=rules()
export function currentPolicy(env=process.env){
 try{
  if(loaded!==rules())return null
  let feed=null
  if(env.NEXORA_GHSA==='1'){
   const file='private/ghsa.json'
   const info=statSync(file)
   if(!info.isFile()||info.size>2000000)return null
   feed=hash(readFileSync(file))
  }
  return {rules:loaded,feed,runtime:hash(JSON.stringify([process.platform,process.arch,process.version,env.QA_IMAGE||'',env.NEXORA_DESK_WINDOWS==='1']))}
 }catch{return null}
}
export function bindReview(report,start,end,now=Date.now()){
 const consistent=!!start&&!!end&&['rules','feed','runtime'].every(k=>start[k]===end[k])&&(!report.feed||report.feed.sha256===start.feed)
 report.policy=consistent?{...start,issued:now,expires:now+7*86400000}:null
 report.tests.push({name:'Review environment unchanged',status:consistent?'Passed':'Incomplete'})
 if(!consistent){
  report.gate='Blocked'
  report.blockers.push('Review environment unchanged')
 }
}
export function freshness(report,policy,now=Date.now()){
 const p=report.policy
 if(!p)return 'Review environment not recorded'
 if(!policy)return 'Review environment unavailable or changed on disk'
 if(p.feed!==policy.feed)return 'Advisory subset changed'
 if(p.rules!==policy.rules||p.runtime!==policy.runtime)return 'Review rules or runtime changed'
 if(!Number.isSafeInteger(p.issued)||!Number.isSafeInteger(p.expires)||p.issued>now||p.expires<=now||p.expires-p.issued!==7*86400000)return 'Review window expired or clock changed'
 return null
}
