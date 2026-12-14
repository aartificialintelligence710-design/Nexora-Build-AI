import {applyOperations,changes,checkContract,contextFor,inputText,invalid,allowed,secret,inspectStructure,validateSource} from './changes.js'
import {askSource} from './coding-model.js'
import {pipeline} from './pipeline.js'
import {measures,compareReview} from './planning.js'
import {gzipSync} from 'node:zlib'
import {zip} from './zip.js'
import {unpack} from './archive.js'
import {hash} from './engine.js'
import {assignment} from './coding-briefs.js'
import {capture,withBrowser,visualRegression} from './visual-review.js'
import {coverage} from './changes.js'

const goals={
 Frontend:'Develop original responsive components, navigation, accessible states and working controls. Integrate the API contracts.',
 Backend:'Implement real API behavior with authorization, server-side validation, session protection and error handling.',
 Database:'Implement a data model, constraints and safe migration or initialization. Model ownership explicitly.'
}
export const limits={direct:2,team:14,exchange:0}
const ensure=condition=>{if(!condition)invalid('The project failed source validation.')}
export function generationContext(brief,files,selected){
 if(!inputText(brief,4000)||secret(brief))invalid('Enter a brief without credentials.')
 return {assignment:Object.keys(files).length?'Propose incremental changes. Use only supplied files for modifications or deletions. New paths may be created.':assignment,
 brief,files:contextFor(files,selected)}
}
export function checkReview(report){
 ensure(report.originalHash&&report.tests.some(t=>t.name==='Second static pass · digest'&&t.status==='Passed'))
 if(report.findings.some(f=>f.title==='Possible embedded credential'))invalid('Possible embedded credential. Remove it before review.')
 if(report.tests.some(t=>/ (?:syntax|JSON)$/.test(t.name)&&t.status!=='Passed'))invalid('A JavaScript or JSON file did not parse.')
}
export async function reviewSource(files,previous,trace,auto=false,brief=''){
 validateSource(files)
 const {files:reviewed,report}=await pipeline(files,'Source',auto)
 checkReview(report)
 const structure=inspectStructure(reviewed)
 report.tests.push(...structure.tests)
 delete structure.tests
 const requested=[brief,...(trace.requirements?.criteria||[])].join('\n')
 const leads=coverage(reviewed,requested,previous)
 report.source={...trace,structure,coverage:leads}
 for(const item of leads)report.tests.push({name:item.name+(item.missing?' · no matching source identified':' · behavior unverified'),status:'Incomplete'})
 for(const file of Object.keys(reviewed)){
  if(/\.(?:tsx?|jsx|sql|py|yaml|yml|svg)$/i.test(file))report.tests.push({name:file+' · language validation',status:'Incomplete'})
 }
 report.tool+=' · static source review'
 report.limitations='Untrusted source. Only bounded text and syntax checks ran. The generated software, build, tests and dependencies have not been executed. Independent runtime and visual verification are outstanding.'
 report.tests.push({name:'Generated tests executed',status:'Incomplete'},{name:'Visual acceptance review',status:'Incomplete'})
 Object.assign(report,measures(reviewed,previous,gzipSync))
 const archive=zip(reviewed)
 ensure(hash(JSON.stringify(unpack(archive,170000)))===report.sha256)
 report.export={bytes:archive.length,sha256:hash(archive)}
 report.tests.push({name:'ZIP source round trip',status:'Passed'})
 report.change=compareReview(report,previous)
 if(report.change)for(const item of leads)if(item.lost)report.change.regressions.push(item.name+' · previously detected source absent')
 report.blockers=report.tests.filter(t=>!['Passed','Not applicable'].includes(t.status)).map(t=>t.name)
 for(const issue of report.findings)if(['Critical','High'].includes(issue.severity))report.blockers.push(issue.file+' · '+issue.title)
 report.gate='Blocked'
 return {files:reviewed,report}
}

// Model outputs have no tools, filesystem access, or authority to approve a build.
// The host separately enforces the editable set, call budget and security checks.
export async function develop({mode,brief,base={},selected=[],config,exchange,signal,step=()=>{},reserve=()=>{},account=()=>{},ask=askSource,visual}){
 if(!Object.hasOwn(limits,mode))invalid()
 const context=generationContext(brief,base,selected)
 let files={...base},calls=0,tokens=0
 const log=[],notes=[]
 const visible=()=>Object.fromEntries(Object.entries(files).filter(([k])=>selected.includes(k)||!Object.hasOwn(base,k)))
 const allowedEdits=()=>Object.keys(visible())
 const update=(ops,scope=allowedEdits())=>{
  const next=applyOperations(files,ops,scope)
  if(!changes(files,next).length)invalid('No files changed.')
  return next
 }
 const record=(role,method,summary,ms)=>log.push({role,method,summary,ms})
 async function invoke(role,type,instruction,data,accept=x=>x,designPass=false,images){
  let repair
  for(let attempt=1;attempt<=(designPass?1:2);attempt++){
   signal.throwIfAborted()
   if(calls>=limits[mode]+(designPass?2:0))invalid('Request budget reached. No version saved.')
   const input={...data,instruction,...repair?{formatCorrection:repair}:{}}
   if(Buffer.byteLength(JSON.stringify(input))>105000)invalid('The selected model context is too large. Narrow the change.')
   const label=role+(attempt===2?' · retry':'')
   step(label)
   const start=performance.now()
   await reserve()
   calls++
   try{
    const response=await ask(config,role,type,input,signal,undefined,images)
    signal.throwIfAborted()
    tokens+=response.tokens
    account(response.tokens)
    const value=checkContract(type,response.value)
    const accepted=accept(value)
    const ms=Math.round(performance.now()-start)
    record(role,'model',value.summary,ms)
    step(label,ms)
    return accepted
   }catch(e){
    signal.throwIfAborted()
    if(e.rate)throw {status:429,message:'Model rate limit reached. No version saved.'}
    if(!e.invalid||attempt===2||designPass)throw e
    repair=e.message
    const ms=Math.round(performance.now()-start)
    record(role,'invalid response',repair,ms)
    step(label,ms)
   }
  }
 }
 let requirements,dependencies=[],architecture,review
 const acceptDraft=draft=>{
  const next=update(draft.operations)
  if(!Object.keys(base).length&&Object.keys(next).length<2)invalid('Supply a complete multi-file project.')
  files=next
  requirements={summary:draft.summary,criteria:draft.criteria}
  dependencies=draft.dependencies
 }
 if(mode==='exchange'){
  acceptDraft(checkContract('draft',exchange))
  record('Source submission','external',requirements.summary,0)
 }else if(mode==='direct'){
  await invoke('Software developer','draft','Plan and implement the brief. Return measurable criteria, dependencies and complete file operations.',{...context,visual},acceptDraft)
 }else{
  requirements=await invoke('Product','plan','Identify audience, risks, missing decisions and measurable functional and visual acceptance criteria.',context)
  const common={brief,requirements}
  architecture=await invoke('Architecture','architecture','Plan dependencies, file responsibilities, API and data contracts. Give each relevant implementation role one task with its owned paths. Include configuration and documentation.',{...common,files:context.files},value=>{
   const names=value.tasks.map(t=>t.role)
   const paths=value.tasks.flatMap(t=>t.paths)
   if(!names.length||names.length!==new Set(names).size||paths.some(k=>!allowed(k)||Object.hasOwn(base,k)&&!selected.includes(k))||new Set(paths).size!==paths.length||value.tasks.some(t=>!t.paths.length))invalid('Assign unique, editable files to each relevant role.')
   return value
  })
  dependencies=architecture.dependencies
  const plan={...common,architecture}
  const design=architecture.tasks.some(t=>t.role==='Frontend')?await invoke('Design','critique','Direct visual hierarchy, composition, typography, motion, breakpoints and accessibility. Address visual evidence if provided. Never invent screenshot observations.',{...plan,visual,files:context.files}):undefined
  for(const role of ['Database','Backend','Frontend']){
   const task=architecture.tasks.find(t=>t.role===role)
   if(!task)continue
   await invoke(role,'patch',goals[role]+' Return only operations for every path in your task.',{...plan,task,design:role==='Frontend'?design:undefined,files:visible(),handoffs:log.map(k=>k.summary)},value=>{
    if(value.operations.length!==task.paths.length||value.operations.some(op=>!task.paths.includes(op.path)))invalid('Cover exactly the assigned paths.')
    files=update(value.operations)
   })
  }
  await invoke('Functional QA','patch','Write runnable automated tests for the acceptance criteria. Only change test files. Do not execute them.',{...plan,files:visible()},value=>{
   if(value.operations.some(op=>op.action==='delete'||!/(^|[./_-])(?:tests?|spec)(?:[./_-]|$)/i.test(op.path)))invalid('Use test paths only.')
   files=update(value.operations)
  })
  const first=await pipeline(files,'Source',false)
  const diagnostics=first.report.findings.map(f=>({title:f.title,file:f.file,severity:f.severity})).filter(f=>Object.hasOwn(visible(),f.file))
  const security=await invoke('Security review','critique','Review authorization boundaries and defensive controls. Identify concrete concerns in supplied files. Do not generate attack code or run commands.',{...plan,files:visible(),diagnostics})
  const failed=first.report.tests.filter(t=>t.status==='Failed'&&Object.keys(visible()).some(k=>t.name.startsWith(k+' '))).map(t=>t.name)
  if(security.concerns.length||diagnostics.length||failed.length){
   const before=files
   let proposed
   await invoke('Security repair','patch','Correct concrete issues, include regression tests if needed, preserve behavior. Do not remove tests or files.',{...plan,security,files:visible(),diagnostics,failed},value=>{
    if(value.operations.some(op=>op.action==='delete'))invalid()
    proposed=update(value.operations)
   })
   const again=await pipeline(proposed,'Source',false)
   const reverted=again.report.tests.some(t=>t.status==='Failed'&&first.report.tests.some(s=>s.name===t.name&&s.status==='Passed'))||again.report.findings.some(f=>!first.report.findings.some(s=>s.file===f.file&&s.title===f.title&&s.severity===f.severity))
   checkReview(again.report)
   if(!reverted)files=proposed
   record('Repair comparison','deterministic',reverted?'Reverted due to static regression':'Retained for user review. No runtime confirmation.',0)
   notes.push({before:hash(JSON.stringify(before)),proposed:again.report.sha256,reverted})
  }
  review=await invoke('Independent critique','critique','Review the current source against the original requirements from scratch. Report outstanding gaps and risks, never claim verification.',{brief,criteria:requirements.criteria,files:visible()})
  const stats=measures(visible(),null,gzipSync)
  const performanceNote=await invoke('Performance','critique','Review client size, query behavior, caching and resource use. Suggest changes without inventing timings.',{...common,stats,files:visible()})
  notes.push({security,design,performance:performanceNote})
 }
 if(visual){
  if(!config?.visual||config.provider!=='Local compatible'||config.key||mode==='exchange')invalid('A configured local vision model is required.')
  const view=()=>Object.fromEntries(Object.entries(visible()).filter(([path])=>/\.(?:html|css)$/i.test(path)))
  const scope=view(),entry=Object.hasOwn(scope,'index.html')?'index.html':Object.keys(scope).find(p=>/\.html$/i.test(p))
  if(!entry)invalid('Visual review requires a shared HTML page.')
  const baseline=await reviewSource(files,null,{mode:'before'})
  const first=await withBrowser(b=>capture(b,scope,entry))
  const critique=await invoke('Visual review','critique','Inspect both screenshots of the static projection. Identify concrete issues across widths. Distinguish missing assets from visible layout problems.',{brief,criteria:requirements.criteria,measurements:first.evidence},undefined,true,first.images)
  const visualNote={before:first.evidence,critique}
  if(critique.concerns.length){
   const proposal=await invoke('Design revision','patch','Improve the visible design. Modify only the supplied HTML and CSS. Preserve controls, behavior and content.',{brief,critique,files:scope,measurements:first.evidence},value=>{
    if(value.operations.some(op=>op.action!=='modify'||!Object.hasOwn(scope,op.path)))invalid('Design edits must stay within the reviewed pages and styles.')
    return update(value.operations,Object.keys(scope))
   },true)
   const next=await reviewSource(proposal,baseline.report,{mode:'after'})
   const preview=Object.fromEntries(Object.keys(scope).map(k=>[k,proposal[k]]))
   const after=await withBrowser(b=>capture(b,preview,entry))
   visualNote.after=after.evidence
   const reverted=visualRegression(first.evidence,after.evidence)||!!(next.report.change.regressions.length||next.report.change.added.length)
   visualNote.reverted=reverted
   if(!reverted)files=proposal
   record('Visual comparison','deterministic',reverted?'Reverted after layout or static regression':'Included for human review. Visual acceptance outstanding.',0)
  }
  notes.push({visual:visualNote})
 }
 const delta=changes(base,files)
 if(!delta.length||(!Object.keys(base).length&&Object.keys(files).length<2))invalid('No complete multi-file change was produced.')
 return {files,trace:{mode,calls,tokens,log,requirements,dependencies,architecture,review,notes,delta,model:config?.model,provider:config?.provider,shared:selected}}
}
