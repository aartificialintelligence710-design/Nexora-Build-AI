// Capabilities are derived from observable checks. No copied prompt text in
// the passport. These criteria apply to compiler builds, not arbitrary source.
const expectations={
 Website:['Page title','Details navigation in source','Mobile viewport','Local resources'],
 PWA:['PWA launch metadata','Local resources','Mobile viewport'],
 Tasks:['Client and server declare matching endpoint','Input and submit controls in markup','Disposable container API fixture'],
 Records:['Client and server declare matching endpoint','Input and submit controls in markup','Disposable container API fixture'],
 Desk:['Sign-in and workflow markup','Desk kernel · Registration and rejected login','Desk kernel · Typed input and owner assignment','Desk kernel · Two-account read and mutation separation','Desk kernel · Transitions, child history and stale writes','Desk kernel · Session revocation, persistence and deletion','Desk API contract · disposable Windows profile']
}
const scope=[
 [/\b(?:checkout|payments?|stripe|charge cards|shopping cart|subscriptions?)\b/i,'Payments and subscriptions',[]],
 [/\b(?:send|automated|confirmation|verify|reset)\s+(?:an?\s+)?(?:emails?|texts?|sms)\b/i,'Message delivery',[]],
 [/\b(?:offline|installable)\b/i,'Offline use',['PWA']],
 [/\b(?:multi[- ]?user|log ?in|sign[ -]?in|accounts?|register users|private board)\b/i,'Private accounts',['Desk']],
 [/\b(?:workflows?|statuses|stages|kanban|audit log)\b/i,'Workflow stages and history',['Desk']],
 [/\b(?:file uploads?|attachments?|upload files)\b/i,'File storage',[]],
 [/\b(?:team access|permissions|shared boards?|roles|collaborat\w*)\b/i,'Team roles and sharing',[]],
 [/\b(?:ios|android|native mobile|native desktop)\b/i,'Native application',[]],
 [/\b(?:searchable|search records|filter records)\b/i,'Record search',['Records','Desk']]
]
export function requirements(brief,kind){
 const unsupported=scope.filter(([p,,available])=>p.test(brief)&&!available.includes(kind)).map(([,label])=>label)
 const audience=/client|agency|freelanc/i.test(brief)?'Client services':/school|student|classroom/i.test(brief)?'Education':/customer|sales|shop|order|inventory/i.test(brief)?'Retail and operations':kind==='Website'||kind==='PWA'?'Visitors':'Local operators'
 return {audience,unsupported,criteria:expectations[kind]||[]}
}
// Remove stand-alone, unsupported add-ons from the writing brief. Preserve
// any mixed clause so requested fields and supported functions cannot be lost.
export function writingBrief(brief,kind){
 const optional=/\s+(?:with|including|plus)\s+(?:(?:online|integrated|recurring|secure|automatic|built-in)\s+)?(?:payments?|checkout|shopping cart|subscriptions?|file uploads?|attachments?|team access|shared boards?|native mobile|private accounts?)(?=\s*(?:[.!?]|$))/gi
 return brief.replace(optional,part=>requirements(part,kind).unsupported.length?'':part)
}
export function groundedHeadline(brief,kind,heading,name){
 if(!requirements(heading,kind).unsupported.length)return heading
 const main=writingBrief(brief,kind).split(/[.;!?\n]/)[0].trim()
 if(!main||main.length>70||requirements(main,kind).unsupported.length)return name
 return main
}
// Review signals for small-model text. Do not silently replace names or
// remove intentional multilingual content.
export function copyWarnings(copy,brief){
 const notes=[]
 const values=[copy.headline,copy.description,...copy.items,...copy.details].filter(Boolean)
 if(copy.headline.length>=60||copy.description.length>=140)notes.push('Check for cut-off words in the heading or introduction.')
 if(!/\p{Script=Han}/u.test(brief)&&values.some(s=>/[a-z]\p{Script=Han}/iu.test(s)))notes.push('Check unexpected language changes in the generated wording.')
 if(new Set(copy.items.filter(Boolean).map(x=>x.toLowerCase())).size<copy.items.filter(Boolean).length)notes.push('Review repeated section names.')
 for(const pattern of [/\b(?:free|complimentary|no cost)\b/i,/\b(?:certified|guaranteed|award.winning)\b/i,/[$€£]\d|\d+%/]){
  if(!pattern.test(brief)&&values.some(v=>pattern.test(v))){
   notes.push('Check offers, prices or credentials that were absent from the brief.')
   break
  }
 }
 return notes
}
export function architecture(kind){
 if(kind==='Desk')return {
  boundary:'Separate board per account, one local database',
  controls:['Bind records and notes to the session owner','Reject stale revisions','Check request origin and validate typed values'],
  open:['No remote access or password recovery','Protect local SQLite files and backups','Use a new folder when the schema changes']
 }
 if(['Tasks','Records'].includes(kind))return {
  boundary:'One local SQLite collection with no user accounts',
  controls:['Require local origin on writes','Validate inputs on the server'],
  open:['Other local users can access the collection','Use Desk for per-account records']
 }
 if(kind==='Import')return {boundary:'Static inspection only',controls:['No build, install or execution'],open:['Unknown dependencies and runtime behavior']}
 return {boundary:'Static browser content',controls:['Review resource references and page policy'],open:kind==='PWA'?['Cache updates and offline behavior require browser checks']:['Test screen readers and navigation in a browser']}
}
export function includeLimits(files,brief,kind){
 const {unsupported}=requirements(brief,kind)
 if(!unsupported.length)return files
 // Only fixed capability names can enter the generated notice.
 const notice='<div class="limits" role="note">Unavailable in this local build · '+unsupported.join(', ')+'</div>'
 files['index.html']=files['index.html'].replace('<main>',notice+'<main>')
 files['style.css']+='\n.limits{border:1px solid #e4b570;background:#fff6de;color:#713f12;padding:12px 16px;margin:20px auto;width:min(100%,1100px);border-radius:10px;font:600 14px/1.5 system-ui}'
 return files
}
export function assess(report,plan){
 if(!plan)return
 const criteria=plan.criteria.map(name=>({name,status:report.tests.find(t=>t.name===name)?.status||'Incomplete'}))
 report.product={audience:plan.audience,unsupported:plan.unsupported,criteria}
 for(const label of plan.unsupported)report.tests.push({name:'Requested feature outside this build · '+label,status:'Incomplete'})
}
export function compareReview(report,previous){
 if(!previous)return null
 const prior=previous.tests||[]
 const regressions=report.tests.filter(t=>t.status!=='Passed'&&t.status!=='Not applicable'&&prior.some(p=>p.name===t.name&&p.status==='Passed')).map(t=>t.name)
 const same=(a,b)=>a.file===b.file&&a.title===b.title&&a.severity===b.severity
 const added=report.findings.filter(f=>!previous.findings.some(old=>same(old,f))).map(f=>({file:f.file,title:f.title,severity:f.severity}))
 return {previous:previous.sha256,sourceChanged:previous.sha256!==report.sha256,flagDelta:report.findings.length-previous.findings.length,added,regressions}
}
export function measures(files,previous,gzip){
 const lengths=Object.entries(files).map(([name,text])=>[name,Buffer.byteLength(text)]).sort((a,b)=>b[1]-a[1])
 const client=lengths.filter(([name])=>/\.(?:js|css|html|svg|webmanifest)$/i.test(name))
 const gzipBytes=gzip(JSON.stringify(files)).length
 const browserBytes=client.reduce((sum,[,size])=>sum+size,0)
 const changeBytes=typeof previous?.bytes==='number'?Buffer.byteLength(JSON.stringify(files))-previous.bytes:null
 const prior=previous?.performance?.browserBytes
 const growth=typeof prior==='number'?browserBytes-prior:null
 const caution=growth>8192&&growth>prior*.25
 return {largest:lengths[0],performance:{browserBytes,gzipBytes,changeBytes,growth,caution}}
}
