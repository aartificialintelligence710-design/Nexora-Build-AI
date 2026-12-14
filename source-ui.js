import {projection} from './projection.js'
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const find=s=>document.querySelector(s)
const list=items=>'<ul>'+items.map(i=>'<li>'+esc(i)+'</li>').join('')+'</ul>'
export function pending(home){
 if(!home.drafts?.length)return ''
 return '<article class="pending"><span class="chip">Awaiting your review</span>'+home.drafts.map(d=>`<div class="row between line"><a href="#proposal/${d.id}"><strong>${esc(d.name)}</strong> · ${d.base?'from v'+d.base:'new project'} →</a><small>Expires ${esc(new Date(d.expires).toLocaleString())}</small><button data-discard="${d.id}">Discard</button></div>`).join('')+'</article>'
}
export function history(source){
 if(!source)return ''
 const evidence=source.coverage?.length?'<h3>Requested capabilities</h3><small>Possible source matches only. Each behavior still needs verification.</small>'+source.coverage.map(c=>'<p class="'+(c.missing?'warn':'')+'">'+esc(c.name)+' · '+esc(c.missing?'No matching source identified':c.paths.join(', '))+'</p>').join(''):''
 if(source.mode==='recheck')return '<p>Reviewed existing source again. See earlier versions for generation details.</p>'+evidence
 return `<div class="sourceNotes">${evidence}<span class="chip">${esc(source.mode)} · ${source.calls} model requests</span>
 <p>${esc(source.model?[source.provider,source.model].join(' / '):'External submission')} · ${source.tokens} reported tokens</p>
 <h3>Proposed acceptance criteria</h3>${list(source.requirements.criteria)}
 <small>Unverified. Model statements and submitted notes are advisory.</small>
 <details><summary>Dependencies and handoffs</summary>
 ${source.dependencies.length?list(source.dependencies):'<p>No dependencies proposed.</p>'}
 ${source.log.map(x=>`<div class="line"><strong>${esc(x.role)}</strong> · ${esc(x.method)} · ${x.ms} ms<p>${esc(x.summary)}</p></div>`).join('')}
 <pre>${esc(JSON.stringify({architecture:source.architecture,review:source.review,notes:source.notes,shared:source.shared},null,2))}</pre></details></div>`
}
export function staticView(panel,files){
 const pages=Object.keys(files).filter(f=>/\.html$/i.test(f))
 if(!pages.length){panel.innerHTML='<p>This source has no static HTML entry. Open Code to inspect components, services or schemas. Builds are disabled.</p>';return}
 panel.innerHTML=`<div class="row"><select aria-label="Page">${pages.map(name=>`<option ${name==='index.html'?'selected':''}>${esc(name)}</option>`).join('')}</select>
 <button data-size="100%">Desktop</button><button data-size="768px">Tablet</button><button data-size="375px">Phone</button></div>
 <small>Static projection · HTML and supported local styles only. Images, scripts, navigation and forms are disabled. The actual application may look different.</small>
 <iframe title="Static project" sandbox referrerpolicy="no-referrer"></iframe>`
 const frame=panel.querySelector('iframe'),picker=panel.querySelector('select')
 for(const button of panel.querySelectorAll('[data-size]'))button.onclick=()=>{frame.style.width=button.dataset.size}
 const update=()=>{frame.srcdoc=projection({files,page:picker.value})}
 picker.onchange=update
 update()
}
export const draftView=(files,active)=>projection({files,page:/\.html$/i.test(active)?active:Object.keys(files).find(f=>/\.html$/i.test(f))})
export async function render({page,id,main,api,go,run,home,download}){
 if(page==='proposal'){
  const data=await api('sourceOpen',{draft:id})
  const {report,files,original,base}=data
  const delta=report.source.delta
  const removed=delta.filter(x=>x.action==='delete').map(x=>x.path).sort()
  const regressions=report.change?.regressions||[]
  const added=report.change?.added||[]
  main.innerHTML=`<div class="row between"><a href="#home">← Projects</a><span class="chip">Draft · expires ${esc(new Date(report.expires).toLocaleString())}</span></div>
  <h2 class="sourceTitle">${esc(data.name)} <span class="chip">${base?'v'+base+' → v'+(base+1):'First version'}</span></h2>
  <p>${esc(data.brief)}</p>
  <article class="draftReview"><div class="row between"><h3>${delta.length} file changes</h3><select id="changeFile" aria-label="Inspect change">${delta.map((x,i)=>`<option value="${i}">${esc(x.action+' · '+x.path)}</option>`).join('')}</select></div>
  <div class="split"><section><div class="editorBar">Before</div><pre id="before"></pre></section><section><div class="editorBar">Proposed</div><pre id="after"></pre></section></div></article>
  <article id="sourcePreview"></article><div class="grid"><article>${history(report.source)}</article>
  <article><h3 class="warn">Deployment blocked</h3><p>${esc(report.limitations)}</p>
  <strong>${report.findings.length} flagged · ${regressions.length} regressions · ${added.length} new findings</strong>
  ${list(regressions)}${list(report.findings.map(f=>f.severity+' · '+f.file+' · '+f.title))}
  <details><summary>All checks and evidence</summary>${list(report.tests.map(t=>t.name+' · '+t.status))}</details>
  <small>SHA-256 ${esc(report.sha256)}</small></article></div>
  <article><form id="acceptSource">${removed.map(path=>`<label class="warn"><input type="checkbox" required> Confirm deletion of ${esc(path)}</label>`).join('')}
  <label><input type="checkbox" required> I reviewed the files and outstanding checks. Save this version as inert source.</label>
  <div class="row"><button class="primary">Save reviewed version</button><a href="#home">Review later</a><button class="warn" type="button" data-discard="${data.id}">Discard</button></div></form></article>`
  const show=()=>{
   const {path}=delta[Number(find('#changeFile').value)]
   find('#before').textContent=original[path]??'New file'
   find('#after').textContent=files[path]??'Removed'
  }
  find('#changeFile').onchange=show
  show()
  staticView(find('#sourcePreview'),files)
  find('#acceptSource').onsubmit=e=>{
   e.preventDefault();e.stopPropagation()
   run(async()=>{
    const saved=await api('sourceAccept',{draft:id,digest:report.sha256,confirm:true,deleted:removed})
    go('project/'+saved.id)
   })
  }
  return
 }
 const project=id?await api('open',{id}):null
 const choices=home.coding
 const local=choices.find(c=>!c.cloud)
 const available=!!choices.length
 main.innerHTML=`<div class="row between"><a href="${project?'#project/'+project.id:'#new'}">← ${project?'Project':'Builder'}</a><span class="chip">Source workspace</span></div>
 <h1 class="sourceTitle">${project?'Change '+esc(project.name):'Build from a brief.'}</h1>
 <p>Review every file before saving. No template fallback, installation or execution.</p>
 <form id="sourceForm" class="sourceGrid"><article>
 ${project?`<span class="chip">Base · v${project.v}</span>`:'<label>Project name<input name="name" required maxlength="70" placeholder="Harbor Studio"></label>'}
 <label>${project?'Describe the changes':'Project brief'}<textarea required name="brief" maxlength="4000" placeholder="Who is it for? Describe the experience, data, access rules and how to check the result."></textarea></label>
 ${project?`<h3>File access</h3><p>Only the files you check may be shared, changed or deleted. New paths are allowed. Keep credentials out.</p><div class="access">${Object.keys(project.files).map(path=>`<label><input type="checkbox" name="selected" value="${esc(path)}"> ${esc(path)}</label>`).join('')}</div>`:''}
 <small>Up to 25 text files · 150 KB project · 64 KB selected context. Each proposal uses one review.</small></article>
 <article><label>Workflow<select name="mode">
 ${available?'<option value="direct">Coding model · up to 2 requests</option><option value="team">Specialists · up to 14 requests</option>':''}
 <option value="exchange" ${!local?'selected':''}>External coding tool · file exchange</option></select></label>
 <div id="connected"><label>Model<select name="model">${choices.map(c=>`<option value="${esc(c.id)}" ${c===local?'selected':''}>${esc(c.provider+' / '+c.model)}${c.cloud?' · paid API possible':''}</option>`).join('')}</select></label><p id="methodNote"></p><label id="visualToggle" hidden><input name="visual" type="checkbox"> Request one visual review and at most one revision. Send two passive screenshots to this local model. Up to two extra requests.</label></div>
 <div id="exchange"><p>${!available?'No advanced coding model is configured. ':''}Download your brief and file contract, use a coding tool you trust, then load its JSON response here.</p>
 <button type="submit" value="pack">Download request ↓</button><label>Source response · JSON<input id="response" type="file" accept=".json,application/json"></label>
 <small>No automatic transfer. Your downloaded request contains the brief and selected source.</small>
 ${project?'':'<details><summary>Explore an example</summary><p>Form &amp; Field is a four-page portfolio written separately by Codex. It demonstrates the review workspace without a model request. Uses one review.</p><button type="button" id="example">Review example portfolio →</button></details>'}</div>
 <p><a href="#account">Provider settings ↗</a></p><button class="primary" id="propose">Create review draft →</button>
 <small>Drafts expire in 24 hours. Review again if the project changes.</small></article></form>${pending(home)}`
 const form=find('#sourceForm'),mode=form.elements.mode
 const example=find('#example')
 if(example)example.onclick=()=>run(async()=>{
  const response=await fetch('/example.json',{redirect:'error'}).then(r=>r.json())
  const draft=await api('sourcePropose',{mode:'exchange',name:'Form & Field',brief:'Review the included Codex example of a creative design portfolio. No model call.',response})
  go('proposal/'+draft.id)
 })
 const sync=()=>{
  find('#connected').hidden=mode.value==='exchange'
  find('#visualToggle').hidden=!choices.find(c=>c.id===form.elements.model.value)?.visual
  find('#exchange').hidden=mode.value!=='exchange'
  find('#methodNote').textContent=mode.value==='team'?'Separate calls plan, implement and critique the source with a shared model. Checks and review limits are deterministic.':'One model proposes complete files with a single retry for invalid output.'
 }
 form.elements.model.onchange=sync
 mode.onchange=sync
 sync()
 form.onsubmit=e=>{
  e.preventDefault();e.stopPropagation()
  const pack=e.submitter?.value==='pack',data=new FormData(form)
  const args={brief:data.get('brief'),selected:data.getAll('selected'),...(project?{id:project.id,v:project.v}:{name:data.get('name')})}
  run(async()=>{
   if(pack){
    const task=await api('sourceRequest',args)
    download(new Blob([JSON.stringify(task,null,2)],{type:'application/json'}),'nexora-request.json')
    return
   }
   args.mode=mode.value
   if(args.mode==='exchange'){
    const file=find('#response').files[0]
    if(!file||file.size>240000)throw Error('Select a JSON response up to 240 KB.')
    try{args.response=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()))}catch{throw Error('The response must be valid UTF-8 JSON.')}
   }else{
    const model=choices.find(c=>c.id===data.get('model'))
    args.model=model.id
    args.visual=!!model.visual&&data.has("visual")
    if(model.cloud){
     args.maxCalls=args.mode==='team'?14:2
     if(!confirm('Send the brief, '+args.selected.length+' selected files, generated source and reviews to '+model.id+'? Up to '+args.maxCalls+' requests may incur charges.'))return
     args.consent=model.id
    }
   }
   const draft=await api('sourcePropose',args)
   go('proposal/'+draft.id)
  })
 }
}
