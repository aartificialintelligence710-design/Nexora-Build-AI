import {spawn} from 'node:child_process'
import {hash,gate} from './engine.js'
import {resolve} from 'node:path'
let active=0
export async function worker(payload,timeout=5000,second=false){
 if(active>=3)throw Error('Busy')
 active++
 try{return await new Promise((ok,no)=>{
 const feed=second===true&&process.env.NEXORA_GHSA==='1'
 const scripts=second==='desk'?['desk-check.js','desk-runtime.js','desk-qa.js']:second?['verify-worker.js','advisories.js']:['worker.js','review.js','engine.js','records.js','design.js']
 const args=['--permission',...scripts.map(file=>'--allow-fs-read='+resolve(file)),'--allow-fs-read='+resolve('package.json'),'--max-old-space-size=64']
 if(!second)args.push('--experimental-vm-modules')
 if(feed)args.push('--allow-fs-read='+resolve('private/ghsa.json'))
 args.push(scripts[0])
 if(feed)args.push('--feed')
 const child=spawn(process.execPath,args,{env:{},windowsHide:true,stdio:['pipe','pipe','ignore']})
 let invalid=false
 const interrupt=()=>{invalid=true;child.kill()}
 const timer=setTimeout(interrupt,timeout)
 let output=''
 child.stdout.setEncoding('utf8')
 child.stdout.on('data',s=>{if(invalid)return;output+=s;if(output.length>450000)interrupt()})
 child.stdin.on('error',()=>{})
 child.on('error',no)
 child.on('close',code=>{clearTimeout(timer);try{if(invalid||code!==0)throw Error();ok(JSON.parse(output))}catch{no(Error('Worker unavailable'))}})
 child.stdin.end(JSON.stringify(payload))
 })}finally{active--}
}
export async function pipeline(files,kind,auto,runner=worker,verifyRunner=worker){
 const scan=await inspectSource(files,kind,runner)
 const proposal=await proposeRepair(scan,auto,runner)
 return confirmRepair(proposal,verifyRunner)
}
export async function inspectSource(files,kind,runner=worker){
 return runReview(files,kind,false,runner,performance.now())
}
export async function proposeRepair(scan,auto,runner=worker){
 if(!auto||!scan.original['index.html']||!scan.report.originalHash)return scan
 if(scan.report.tests.some(t=>t.name==='Independent markup checks'&&t.status==='Passed'))return scan
 const candidate=await runReview(scan.original,scan.kind,true,runner,scan.start)
 if(!candidate.report.originalHash){
  scan.report.tests.push({name:'Repair worker',status:'Incomplete'})
  return scan
 }
 return candidate
}
async function runReview(files,kind,auto,runner,start){
 const original=files
 let report
 try{
 const result=await runner({files,kind,auto})
 if(![result.report.attempts,result.report.findings,result.report.tests].every(Array.isArray))throw Error()
 if(result.report.sha256!==hash(JSON.stringify(result.files))||result.report.originalHash!==hash(JSON.stringify(files)))throw Error()
 if(result.report.sha256!==result.report.originalHash&&(!auto||!result.report.attempts.some(a=>a.accepted&&a.changes?.length&&a.sha256===result.report.sha256)))throw Error()
 files=result.files;report=result.report
 }catch{
 report={sha256:hash(JSON.stringify(files)),verifiedAt:new Date().toISOString(),tool:'Guard unavailable',attempts:[],tests:[{name:'Isolated static review',status:'Incomplete'}],findings:[],limitations:'No worker result. Retry review before using this source.'}
 }
 return {files,report,original,kind,start}
}
export async function confirmRepair({files,report,original,kind,start},verifyRunner=worker){
 const changes=report.attempts.filter(a=>a.accepted).flatMap(a=>a.changes)
 try{
 const extra=await verifyRunner({files,changes},5000,true)
 if(extra.sha256!==report.sha256||![extra.tests,extra.findings,extra.dependencies].every(Array.isArray))throw Error()
 if(changes.some(change=>!extra.tests.some(t=>t.name==='Rechecked repair · '+change&&t.status==='Passed')))throw Error()
 report.dependencies=extra.dependencies
 if(extra.feed)report.feed=extra.feed
 report.findings.push(...extra.findings)
 report.tests.push(...extra.tests,{name:'Second static pass · digest',status:'Passed'})
 }catch{
 if(changes.length){
 const rejected=report.attempts.map(t=>({...t,accepted:false,reason:'Independent verification unavailable or disagreed'}))
 const fallback=await pipeline(original,kind,false,worker,verifyRunner)
 fallback.report.attempts=rejected
 fallback.report.tests.push({name:'Repair confirmation',status:'Incomplete'})
 fallback.report.gate='Blocked'
 return fallback
 }
 report.tests.push({name:'Second static pass · digest',status:'Incomplete'})
 }
 const required=['Build','Authentication','Authorization','Tenant isolation','Dependency audit','Isolated browser QA','Independent security review','Production configuration','Runtime containment','Deployment authorization']
 for(const name of required)if(!report.tests.some(t=>t.name===name))report.tests.push({name,status:'Incomplete'})
 report.gate=gate(report.tests,report.findings)
 report.durationMs=Math.round(performance.now()-start)
 report.bytes=Buffer.byteLength(JSON.stringify(files))
 report.entries=Object.keys(files)
 report.backend=Object.hasOwn(files,'start.cjs')?'Local Node entry present':'No local Node entry'
 report.storage=files['start.cjs']?.includes('node:sqlite')?'SQLite reference present':'No SQLite reference detected'
 return {files,report}
}
