import {build,gate,hash} from './engine.js'
import {pipeline} from './pipeline.js'
import {sandbox} from './sandbox.js'
import {generate} from './provider.js'
import {normalize,schema} from './records.js'
import {zip} from './zip.js'
import {unpack} from './archive.js'

// Constrained, deterministic specialists with one optional inference step.
// Context is per-request. No source files are passed to the model.
const stages=[
 ['Product',async c=>{
 if(c.compile&&c.ai){
 const {copy,tokens}=await generate(c.brief,c.signal,c.kind,c.config)
 c.copy=normalize(copy);c.tokens=tokens
 }
 c.dynamic=['Tasks','Records'].includes(c.kind)
 c.required=c.kind==='Import'?[]:['index.html','style.css',...(c.dynamic?['start.cjs','app.js']:c.kind==='PWA'?['app.js','sw.js','manifest.webmanifest','icon.svg']:[])]
 return c.kind+' / '+(c.compile?(c.ai?c.config?.provider||'local model':'template'):'source review')
 }],
 ['Architecture',c=>{
 c.runtime=c.dynamic?'Node + SQLite':c.kind==='Import'?'Text only':'Static browser'
 c.container=c.compile&&c.dynamic
 return c.runtime+' / '+c.required.length+' required files'
 }],
 ['Design',c=>{
 if(!c.compile)return 'Preserve supplied layout'
 c.copy=normalize(c.copy)
 if(!c.copy.accent)c.copy.accent=['blue','green','purple','red'].find(x=>c.brief.toLowerCase().includes(x))||''
 if(!c.ai&&/cards/i.test(c.brief))c.copy.layout='cards'
 return c.copy.layout+' / '+(c.copy.accent||'industry palette')
 }],
 ['Database',c=>{
 if(!c.dynamic)return 'No managed database'
 if(!c.compile)return 'Existing storage unchanged'
 if(c.kind==='Records')c.copy.fields=schema(c.brief,c.copy)
 return c.kind==='Records'?c.copy.fields.length+' typed fields':'Task title and ID'
 }],
 ['Frontend',c=>{
 if(c.compile){
 const {['start.cjs']:backend,...client}=build(c.name,c.brief,c.kind,c.copy)
 c.files=client;c.backend=backend
 }
 c.validate(c.files)
 return Object.keys(c.files).length+' source files before backend assembly'
 }],
 ['Backend',c=>{
 if(c.backend)c.files['start.cjs']=c.backend
 c.validate(c.files)
 c.missing=c.required.filter(f=>!c.files[f]?.trim())
 return c.files['start.cjs']?'Node entry included':'No Node entry'
 }],
 ['Guard',async c=>{
 const result=await pipeline(c.files,c.kind,c.auto)
 c.files=result.files;c.report=result.report
 c.validate(c.files)
 return c.report.tool+' / '+c.report.findings.length+' flagged'
 }],
 ['Repair review',c=>{
 const accepted=c.report.attempts.filter(x=>x.accepted)
 if(accepted.length&&accepted.at(-1).sha256!==c.report.sha256)throw Error('Repair mismatch')
 return accepted.length+' accepted / '+c.report.attempts.length+' attempted'
 }],
 ['Verification',c=>{
 const verified=c.report.sha256===hash(JSON.stringify(c.files))&&!!c.report.originalHash
 c.report.tests.push({name:'Snapshot matches review',status:verified?'Passed':'Incomplete'})
 return verified?'Digest matches reviewed snapshot':'Review unavailable'
 }],
 ['QA',async c=>{
 const acceptance=[]
 const check=(name,ok)=>acceptance.push({name,status:ok?'Passed':'Failed'})
 const html=c.files['index.html']||''
 if(c.kind!=='Import'){
 check('Primary heading in source',/<h1>[^<]+<\/h1>/i.test(html))
 check('Details navigation in source',html.includes('href="#details"')&&html.includes('id="details"'))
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
 if(c.required.length)c.report.tests.push({name:'Required project files',status:c.missing.length?'Failed':'Passed'})
 if(c.compile&&c.report.originalHash){
 const build=c.report.tests.find(t=>t.name==='Build')
 build.status=c.missing.length||c.report.tests.some(t=>/ syntax$| JSON$|^Local resources$|^Page title$/.test(t.name)&&t.status==='Failed')?'Failed':'Passed'
 }
 const status=c.container?await sandbox(c.files,c.kind,process.env.QA_IMAGE,{name:c.name,brief:c.brief,copy:c.copy}):'Not applicable'
 c.report.tests.push({name:'Disposable container API fixture',status})
 return 'Container fixture / '+status+(c.missing.length?' / missing '+c.missing.join(', '):'')
 }],
 ['Performance',c=>{
 const largest=Object.entries(c.files).map(([f,s])=>[f,Buffer.byteLength(s)]).sort((a,b)=>b[1]-a[1])[0]
 c.report.largest=largest
 return c.report.bytes+' bytes / largest '+largest[0]+' / review '+c.report.durationMs+' ms'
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
 c.report.change=prev?{previous:prev.sha256,sourceChanged:prev.sha256!==c.report.sha256,flagDelta:c.report.findings.length-prev.findings.length}:null
 return (prev?(c.report.change.sourceChanged?'Source changed':'Source unchanged'):'First snapshot')+' / see Activity for integrity schedule'
 }]
]
export async function workflow(input){
 const c={...input,tokens:0,copy:{}},activity=[],timings=[]
 for(const [name,stage] of stages){
 if(c.signal?.aborted)throw Error('Cancelled')
 const started=performance.now()
 const note=await stage(c)
 timings.push({name,ms:Math.round((performance.now()-started)*100)/100})
 activity.push([name,note])
 }
 c.report.activity=activity
 c.report.timings=timings
 return {files:c.files,report:c.report,tokens:c.tokens}
}
