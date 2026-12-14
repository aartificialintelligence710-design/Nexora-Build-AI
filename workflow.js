import {build,gate,hash} from './engine.js'
import {inspectSource,proposeRepair,confirmRepair} from './pipeline.js'
import {sandbox} from './sandbox.js'
import {generate} from './provider.js'
import {reviewSource} from './specialists.js'
import {direction} from './design.js'
import {normalize,schema} from './records.js'
import {zip} from './zip.js'
import {unpack} from './archive.js'
import {planDesk} from './desk-spec.js'
import {frontend,backend as deskBackend,deskChecks,windowsContract,retainedDefinition} from './desk.js'
import {gzipSync} from 'node:zlib'
import {requirements,architecture,assess,compareReview,measures,copyWarnings,includeLimits,writingBrief,groundedHeadline} from './planning.js'

// Constrained, deterministic specialists with one optional inference step.
// Context is per-request. No source files are passed to the model.
const stages=[
 ['Product',async c=>{
 if(c.compile)c.plan=requirements(c.brief,c.kind)
 else if(c.previous?.product)c.plan={...c.previous.product,criteria:c.previous.product.criteria.map(t=>t.name)}
 if(c.compile&&c.ai){
 const request=writingBrief(c.brief,c.kind)
 const {copy,tokens,fallback}=await generate(request,c.signal,c.kind,c.config)
 const headline=groundedHeadline(c.brief,c.kind,copy.headline,c.name)
 const corrected=headline!==copy.headline
 if(corrected)copy.headline=headline
 c.fallback=fallback
 c.copy=normalize(copy);c.design=copy;c.tokens=tokens
 c.copyWarnings=copyWarnings(c.copy,c.brief)
 if(corrected)c.copyWarnings.push('The model named an unsupported feature. Review the replacement heading and remaining text.')
 }
 c.dynamic=['Tasks','Records'].includes(c.kind)
 c.desk=c.kind==='Desk'
 if(c.desk&&c.compile)c.spec=planDesk(c.name,c.brief,c.design)
 if(c.desk&&!c.compile)c.spec=retainedDefinition(c.files,c.previous)
 c.required=c.kind==='Import'?[]:['index.html','style.css',...(c.dynamic?['start.cjs','app.js']:c.kind==='PWA'?['app.js','sw.js','manifest.webmanifest','icon.svg']:[])]
 if(c.desk)c.required.push('app.js','start.cjs','definition.json','README.md')
 return c.kind+' / '+(c.revise?'reviewed introduction':c.compile?(c.ai?c.config?.provider||'local model':'template'):'source review')+(c.fallback?' → fallback '+c.fallback:'')+(c.spec?' / '+c.spec.stages.length+' workflow stages':'')
 }],
 ['Architecture',c=>{
 c.arch=architecture(c.kind)
 c.runtime=c.desk?'Authenticated Node + SQLite':c.dynamic?'Node + SQLite':c.kind==='Import'?'Text only':'Static browser'
 c.container=c.compile&&c.dynamic
 return c.runtime+' / '+c.required.length+' required files'
 }],
 ['Design',c=>{
 if(!c.compile)return 'Preserve supplied layout'
 if(c.spec)return 'Responsive board / '+c.spec.accent+' / '+c.spec.fields.length+' labeled inputs'
 c.copy=normalize(c.copy)
 if(!c.copy.accent)c.copy.accent=['blue','green','purple','red'].find(x=>c.brief.toLowerCase().includes(x))||''
 if(!c.ai&&/cards/i.test(c.brief))c.copy.layout='cards'
 return direction(c.brief,c.kind)+' / '+c.copy.layout+' / '+(c.copy.accent||'industry palette')
 }],
 ['Database',c=>{
 if(c.spec)return 'Private accounts, sessions, '+c.spec.entity+' records and linked history / schema lock'
 if(!c.dynamic)return c.desk?'Preserve existing schema':'No managed database'
 if(!c.compile)return 'Existing storage unchanged'
 if(c.kind==='Records')c.copy.fields=schema(c.brief,c.copy)
 return c.kind==='Records'?c.copy.fields.length+' typed fields':'Task title and ID'
 }],
 ['Frontend',c=>{
 if(c.compile){
 const {['start.cjs']:backend,...client}=c.spec?frontend(c.spec):build(c.name,c.brief,c.kind,c.copy)
 includeLimits(client,c.brief,c.kind)
 c.files=client;c.backend=backend
 }
 c.validate(c.files)
 return Object.keys(c.files).length+' source files before backend assembly'
 }],
 ['Backend',c=>{
 if(c.compile&&c.spec)c.backend=deskBackend()
 if(c.backend)c.files['start.cjs']=c.backend
 c.validate(c.files)
 c.missing=c.required.filter(f=>!c.files[f]?.trim())
 return c.files['start.cjs']?'Node entry included':'No Node entry'
 }],
 ['Guard',async c=>{
 c.scan=await inspectSource(c.files,c.kind)
 return c.scan.report.tool+' / '+c.scan.report.findings.length+' flagged before repair'
 }],
 ['Repair review',async c=>{
 c.proposal=await proposeRepair(c.scan,c.auto)
 c.validate(c.proposal.files)
 const accepted=c.proposal.report.attempts.filter(x=>x.accepted)
 if(accepted.length&&accepted.at(-1).sha256!==c.proposal.report.sha256)throw Error('Repair mismatch')
 return accepted.length+' proposed / '+c.proposal.report.attempts.length+' attempted'
 }],
 ['Verification',async c=>{
 const result=await confirmRepair(c.proposal)
 c.files=result.files;c.report=result.report
 c.report.architecture=c.arch
 c.validate(c.files)
 c.report.beforeRepair={count:c.scan.report.findings.length,sha256:c.scan.report.sha256}
 const verified=c.report.sha256===hash(JSON.stringify(c.files))&&!!c.report.originalHash
 c.report.tests.push({name:'Snapshot matches review',status:verified?'Passed':'Incomplete'})
 const checked=c.report.tests.some(x=>x.name==='Second static pass · digest'&&x.status==='Passed')
 return verified&&checked?'Two digests match / '+c.report.attempts.filter(t=>t.accepted).length+' confirmed repairs':'Review incomplete'
 }],
 ['QA',async c=>{
 const acceptance=[]
 const check=(name,ok)=>acceptance.push({name,status:ok?'Passed':'Failed'})
 const html=c.files['index.html']||''
 if(c.kind!=='Import'){
 check('Primary heading in source',/<h1>[^<]+<\/h1>/i.test(html))
 if(c.desk)check('Sign-in and workflow markup',['auth','board','entry','comment','log'].every(id=>html.includes('id="'+id+'"')))
 else check('Details navigation in source',html.includes('href="#details"')&&html.includes('id="details"'))
 }
 if(c.dynamic){
 check('Client and server declare matching endpoint',!!c.files['app.js']?.includes("fetch('/tasks'")&&!!c.files['start.cjs']?.includes("q.url==='/tasks'"))
 check('Input and submit controls in markup',/<form>/.test(html)&&/<input\b/.test(html)&&/<button>/.test(html))
 }
 if(c.kind==='PWA'){
 try{
 const manifest=JSON.parse(c.files['manifest.webmanifest'])
 check('PWA launch metadata',!!manifest.name&&manifest.start_url==='./'&&manifest.icons.some(icon=>Object.hasOwn(c.files,icon.src)))
 }catch{check('PWA launch metadata',false)}
 }
 c.report.tests.push(...acceptance)
 if(c.desk){
 const cases=await deskChecks(c.files,c.spec)
 c.report.tests.push(...cases)
 c.report.tests.push({name:'Desk API contract · disposable Windows profile',status:await windowsContract(c.files,c.spec)})
 c.report.limitations+=' Desk kernel checks cover only the first-party API logic using disposable SQLite. Transport, browser and runtime evidence are separate.'
 if(c.spec)c.report.blueprint={definitionDigest:hash(c.files['definition.json']),entity:c.spec.entity,fields:c.spec.fields,stages:c.spec.stages,decisions:c.spec.decisions,scope:'Private board per account',tables:['members','sessions','items','timeline'],risks:['Local HTTP','Unencrypted SQLite','No email recovery']}
 }
 if(c.required.length)c.report.tests.push({name:'Required project files',status:c.missing.length?'Failed':'Passed'})
 if(c.compile&&c.report.originalHash){
 const build=c.report.tests.find(t=>t.name==='Build')
 build.status=c.missing.length||c.report.tests.some(t=>/ syntax$| JSON$|^Local resources$|^Page title$/.test(t.name)&&t.status==='Failed')?'Failed':'Passed'
 }
 const status=c.container?await sandbox(c.files,c.kind,process.env.QA_IMAGE,{name:c.name,brief:c.brief,copy:c.copy}):'Not applicable'
 c.report.tests.push({name:'Disposable container API fixture',status})
 assess(c.report,c.plan)
 if(c.compile&&c.kind==='Records')c.report.recordFields=c.copy.fields
 if(c.copyWarnings?.length){
 c.report.copyWarnings=c.copyWarnings
 c.report.tests.push({name:'Generated wording review',status:'Incomplete'})
 }
 if(!c.compile&&c.previous?.copyWarnings?.length){
  c.report.copyWarnings=c.previous.copyWarnings
  c.report.tests.push({name:'Generated wording review',status:'Incomplete'})
 }
 return (c.desk?'Desk kernel / '+c.report.tests.filter(x=>x.name.startsWith('Desk kernel')&&x.status==='Passed').length+' checks passed':'Container fixture / '+status)+(c.missing.length?' / missing '+c.missing.join(', '):'')
 }],
 ['Performance',c=>{
 Object.assign(c.report,measures(c.files,c.previous,gzipSync))
 const stats=c.report.performance
 if(stats.caution)c.report.tests.push({name:'Client asset growth review',status:'Incomplete'})
 return stats.browserBytes+' client bytes / largest '+c.report.largest[0]+' / '+stats.gzipBytes+' gzip bytes for source'
 }],
 ['Deployment',c=>{
 try{
 const archive=zip(c.files)
 const match=hash(JSON.stringify(unpack(archive,170000)))===c.report.sha256
 c.report.export={bytes:archive.length,sha256:hash(archive)}
 c.report.tests.push({name:'ZIP source round trip',status:match?'Passed':'Failed'})
 }catch{c.report.tests.push({name:'ZIP source round trip',status:'Failed'})}
 c.report.blockers=c.report.tests.filter(t=>!['Passed','Not applicable'].includes(t.status)).map(t=>t.name)
 for(const issue of c.report.findings)if(['Critical','High'].includes(issue.severity))c.report.blockers.push(issue.file+' · '+issue.title)
 c.report.gate=gate(c.report.tests,c.report.findings)
 return c.report.gate+' / '+c.report.blockers.length+' open checks'
 }],
 ['Change monitor',c=>{
 const prev=c.previous
 c.report.change=compareReview(c.report,prev)
 const diff=c.report.change
 return diff?(diff.sourceChanged?'Source changed':'Source unchanged')+' / '+diff.added.length+' new flags / '+diff.regressions.length+' regressed checks':'First snapshot'
 }]
]
export async function workflow(input){
 if(!input.compile&&(input.kind==='Source'||input.previous?.source)){
  const name='Static source revalidation'
  input.step?.(name)
  const start=performance.now()
  const result=await reviewSource(input.files,input.previous,{mode:'recheck',origin:input.previous?.sha256},input.auto)
  input.step?.(name,Math.round(performance.now()-start))
  input.validate(result.files)
  return {...result,tokens:0}
 }
 const c={...input,tokens:0,copy:{}},activity=[],timings=[]
 for(const [name,stage] of stages){
 if(c.signal?.aborted)throw Error('Cancelled')
 c.step?.(name)
 const started=performance.now()
 const note=await stage(c)
 timings.push({name,ms:Math.round((performance.now()-started)*100)/100})
 c.step?.(name,timings.at(-1).ms)
 activity.push([name,note])
 }
 c.report.activity=activity
 c.report.timings=timings
 return {files:c.files,report:c.report,tokens:c.tokens}
}
