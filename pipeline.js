import {spawn} from 'node:child_process'
import {hash,gate} from './engine.js'
import {resolve} from 'node:path'
let active=0
export async function worker(payload,timeout=5000){
 if(active>=3)throw Error('Busy')
 active++
 try{return await new Promise((ok,no)=>{
 const child=spawn(process.execPath,['--permission','--allow-fs-read='+resolve('.','*.js'),'--allow-fs-read='+resolve('package.json'),'--max-old-space-size=64','worker.js'],{env:{},windowsHide:true,stdio:['pipe','pipe','ignore']})
 const timer=setTimeout(()=>child.kill(),timeout)
 let output=''
 child.stdout.setEncoding('utf8')
 child.stdout.on('data',s=>{output+=s;if(output.length>450000)child.kill()})
 child.stdin.on('error',()=>{})
 child.on('error',no)
 child.on('close',code=>{clearTimeout(timer);try{if(code!==0)throw Error();ok(JSON.parse(output))}catch{no(Error('Worker unavailable'))}})
 child.stdin.end(JSON.stringify(payload))
 })}finally{active--}
}
export async function pipeline(files,kind,auto,runner=worker){
 const start=performance.now()
 let report
 try{
 const result=await runner({files,kind,auto})
 if(result.report.sha256!==hash(JSON.stringify(result.files))||result.report.originalHash!==hash(JSON.stringify(files)))throw Error()
 files=result.files;report=result.report
 }catch{
 report={sha256:hash(JSON.stringify(files)),verifiedAt:new Date().toISOString(),tool:'Guard unavailable',attempts:[],tests:[{name:'Isolated static review',status:'Incomplete'}],findings:[],limitations:'No worker result. Retry review before using this source.'}
 }
 const required=['Build','Authentication','Authorization','Tenant isolation','Dependency audit','Isolated browser QA','Independent security review','Production configuration','Runtime containment','Deployment authorization']
 for(const name of required)if(!report.tests.some(t=>t.name===name))report.tests.push({name,status:'Incomplete'})
 report.gate=gate(report.tests,report.findings)
 report.durationMs=Math.round(performance.now()-start)
 report.bytes=Buffer.byteLength(JSON.stringify(files))
 report.entries=Object.keys(files)
 report.backend=Object.hasOwn(files,'start.cjs')?'Local Node entry present':'No local Node entry'
 report.storage=files['start.cjs']?.includes('node:sqlite')?'SQLite reference present':'No SQLite reference detected'
 report.activity=[
 ['Requirements',kind+' · '+report.entries.length+' files'],
 ['Architecture',report.backend],['Design',files['style.css']?'Stylesheet present':'Stylesheet not assessed'],
 ['Frontend',files['index.html']?'HTML entry present':'No HTML entry'],
 ['Backend',report.backend],['Database',report.storage],
 ['Guard',report.tool],['Repair',report.attempts.length+' patch attempts'],
 ['Verification',report.tests.find(t=>t.name==='Independent markup checks')?.status||'Incomplete'],
 ['QA',report.tests.filter(t=>t.status==='Passed').length+' checks passed · browser QA incomplete'],
 ['Performance',report.bytes+' bytes · '+report.durationMs+' ms review'],
 ['Deployment',report.gate],['Monitoring','Inactive']]
 return {files,report}
}
