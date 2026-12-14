function client(){
 const $=s=>document.querySelector(s)
 const node=(name,text)=>{const el=document.createElement(name);el.textContent=text;return el}
 const button=(text,fn)=>{
  const control=node('button',text)
  control.type='button'
  control.onclick=fn
  return control
 }
 let spec,rows=[],editing=null,busy=false
 const notice=$('output')
 function session(handle){
  $('#auth').hidden=!!handle
  $('#work').hidden=!handle
  $('#identity').textContent=handle||'Private workspace'
  $('#exit').hidden=!handle
  if(!handle){
   rows=[]
   editing=null
   $('#board').replaceChildren()
   $('#log').replaceChildren()
   $('#entry').reset()
   $('#comment').reset()
   $('#conflict').replaceChildren()
   $('dialog').close()
   $('#search').value=''
   $('#filter').value=''
   $('#summary').textContent=''
  }
 }
 async function api(action,args={}){
  const reply=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...args})})
  if(!reply.ok){
   if(reply.status===401)session()
   if(reply.status===409&&editing&&$('dialog').open){
    $('#conflict').replaceChildren(button('Compare saved changes',()=>act(compare)))
    throw Error('A newer version exists. Your changes have not been saved.')
   }
   throw Error(({401:'Check your sign-in details or sign in again.',409:'The record changed or the account already exists. Refresh to see current data.',429:'Attempt limit reached. Try again in one minute.',404:'Record no longer available.'})[reply.status]||'Check your fields and try again.')
  }
  return reply.json()
 }
 async function act(fn){
  if(busy)return
  busy=true
  notice.textContent='Working…'
  try{await fn();notice.textContent=''}catch(e){
   notice.textContent=$('dialog').open?'':e.message
   if($('dialog').open)$('#error').textContent=e.message
  }finally{busy=false}
 }
 const ref=row=>({id:row.id,revision:row.revision})
 async function reload(){
  const data=await api('list')
  rows=data.rows
  session(data.handle)
  render()
 }
 function render(){
  const query=$('#search').value.trim().toLowerCase()
  const filter=$('#filter').value
  const visible=rows.filter(row=>(filter===''||String(row.state)===filter)&&row.values.some(v=>v.toLowerCase().includes(query)))
  const amount=spec.fields.findIndex(f=>f.type==='number')
  let summary=visible.length+' of '+rows.length+' records'
  if(amount>=0)summary+='   ·   '+spec.fields[amount].label+' total '+visible.reduce((s,r)=>s+Math.round(Number(r.values[amount])*100),0)/100
  $('#summary').textContent=summary
  const board=$('#board')
  board.replaceChildren()
  spec.stages.forEach((label,state)=>{
   if(filter!==''&&Number(filter)!==state)return
   const group=visible.filter(r=>r.state===state)
   const column=node('section','')
   const head=node('h2',label)
   head.append(node('span',group.length))
   column.append(head)
   if(!group.length)column.append(node('p','No matching records'))
   for(const row of group){
    const card=node('article','')
    card.append(node('small','#'+String(row.id).padStart(3,'0')),node('h3',row.values[0]))
    for(let i=1;i<row.values.length;i++){
     const line=node('p',spec.fields[i].label+'  ·  ')
     line.append(node('b',row.values[i]))
     card.append(line)
    }
    const controls=node('div','')
    controls.className='actions'
    controls.append(button('Open',()=>act(()=>edit(row))))
    for(const step of [-1,1]){
     const next=state+step
     if(spec.stages[next])controls.append(button((step===1?'→ ':'← ')+spec.stages[next],()=>act(async()=>{
      await api('move',{...ref(row),state:next});await reload()
     })))
    }
    card.append(controls)
    column.append(card)
   }
   board.append(column)
  })
 }
 const inputs=()=>spec.fields.map((_,i)=>$('#entry').elements['f'+i].value)
 const fill=values=>values.forEach((v,i)=>$('#entry').elements['f'+i].value=v)
 async function compare(){
  const original=editing
  await reload()
  const latest=rows.find(row=>row.id===original.id)
  if(!latest)throw Error('This record was removed. Copy your draft before closing.')
  const panel=$('#conflict')
  panel.replaceChildren(node('h3','Review changes'))
  panel.append(node('p','Latest stage · '+spec.stages[latest.state]))
  const draft=inputs()
  const choices=[]
  latest.values.forEach((value,i)=>{
   const changed=value!==original.values[i]
   if(!changed||value===draft[i])return
   const label=node('label',spec.fields[i].label)
   const choice=document.createElement('select')
   choice.append(new Option('Saved · '+value,'saved'),new Option('Draft · '+draft[i],'draft'))
   if(draft[i]!==original.values[i]){
    choice.prepend(new Option('Choose a value',''))
    choice.value=''
   }
   label.append(choice)
   panel.append(label)
   choices.push({i,choice})
  })
  panel.append(button('Apply choices to draft',()=>act(async()=>{
   if(choices.some(({choice})=>!choice.value))throw Error('Choose a value for each conflicting field.')
   if(inputs().some((v,i)=>v!==draft[i]))throw Error('Draft changed. Compare again before applying choices.')
   const note=$('#note').value
   for(const {i,choice} of choices)if(choice.value==='saved')draft[i]=latest.values[i]
   await edit(latest)
   fill(draft)
   $('#note').value=note
   $('#error').textContent='Updated draft. Review it before saving.'
  })),button('Compare again',()=>act(compare)))
  $('#error').textContent='Choose how to combine your draft with the latest saved changes.'
 }
 async function edit(row){
  $('#conflict').replaceChildren()
  editing=row
  $('#entry').reset()
  $('#comment').reset()
  $('#error').textContent=''
  $('#editor').textContent=(row?'Edit ':'Add ')+spec.entity
  $('#remove').hidden=$('#trail').hidden=!row
  const log=$('#log')
  log.replaceChildren()
  if(row){
   fill(row.values)
   const history=await api('history',{id:row.id})
   for(const step of history){
    const line=node('p',step.created+' UTC · '+step.kind)
    if(step.note)line.append(node('strong',step.note))
    log.append(line)
   }
  }
  if(!$('dialog').open)$('dialog').showModal()
  $('#entry input').focus()
 }
 $('#auth').onsubmit=e=>{
  e.preventDefault()
  const action=e.submitter.value
  act(async()=>{
   const data=Object.fromEntries(new FormData($('#auth')))
   await api(action,data)
   $('#auth').reset()
   await reload()
  })
 }
 $('#entry').onsubmit=e=>{
  e.preventDefault()
  act(async()=>{
   const values=inputs().map(s=>s.trim())
   await api(editing?'edit':'add',{...editing?ref(editing):{},values})
   $('dialog').close()
   await reload()
  })
 }
 $('#comment').onsubmit=e=>{
  e.preventDefault()
  act(async()=>{
   const id=editing.id,draft=inputs()
   await api('comment',{...ref(editing),note:$('#note').value})
   await reload()
   const row=rows.find(r=>r.id===id)
   if(!row)throw Error('Record removed. Copy your draft before closing.')
   if(row.revision!==editing.revision+1){
    $('#note').value=''
    $('#conflict').replaceChildren(button('Compare saved changes',()=>act(compare)))
    throw Error('Note saved. Other changes arrived. Compare before saving.')
   }
   await edit(row)
   fill(draft)
  })
 }
 $('#remove').onclick=()=>act(async()=>{
  if(!confirm('Permanently remove this record and its history?'))return
  await api('remove',ref(editing))
  $('dialog').close()
  await reload()
 })
 $('#close').onclick=()=>$('dialog').close()
 $('#new').onclick=()=>act(()=>edit(null))
 $('#refresh').onclick=()=>act(reload)
 $('#exit').onclick=()=>act(async()=>{await api('logout');session()})
 $('#filter').onchange=render
 $('#search').oninput=render
 act(async()=>{
  spec=await (await fetch('/definition.json')).json()
  try{await reload()}catch(e){if($('#auth').hidden)throw e}
 })
}

const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export function front(spec){
 const {fields,stages}=spec
 const theme=({blue:'#2853b7',green:'#23684a',purple:'#6041ae',red:'#a7383a',teal:'#146362'})[spec.accent]
 const html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(spec.name)+'</title><link rel="stylesheet" href="style.css"></head>'+
 '<body><header><strong>◈ &nbsp; '+esc(spec.name)+'</strong><span id="identity">Private workspace</span><button id="exit" hidden>Sign out</button></header>'+
 '<main><small>WORKSPACE &nbsp; / &nbsp; '+esc(spec.entity.toUpperCase())+'</small><h1>'+esc(spec.headline)+'</h1><p>'+esc(spec.description)+'</p><output role="status"></output>'+
 '<form id="auth" method="post"><h2>Welcome</h2><p>Each account has its own private board.</p><label>Username<input name="handle" autocomplete="username" minlength="3" maxlength="40" pattern="[a-zA-Z0-9][a-zA-Z0-9_\\-]{2,39}" required></label><label>Password · at least 12 characters<input name="passphrase" type="password" autocomplete="current-password" minlength="12" maxlength="128" required></label><div class="actions"><button value="login" class="primary">Sign in</button><button value="register">Create account</button></div></form>'+
 '<section id="work" hidden><div class="toolbar"><input type="search" aria-label="Search" id="search" placeholder="Search records"><select id="filter" aria-label="Stage"><option value="">All stages</option>'+
 stages.map((s,i)=>'<option value="'+i+'">'+esc(s)+'</option>').join('')+'</select><button id="refresh">Refresh</button><button id="new" class="primary">＋ Add '+esc(spec.entity)+'</button></div><p id="summary" aria-live="polite"></p>'+
 '<div id="board">'+stages.map(s=>'<section><h2>'+esc(s)+'</h2><p>No records</p></section>').join('')+'</div></section>'+
 '<dialog aria-labelledby="editor"><button id="close">Close</button><h2 id="editor">Add '+esc(spec.entity)+'</h2><p id="error" role="alert"></p><div id="conflict"></div><form id="entry">'+fields.map((f,i)=>'<label>'+esc(f.label)+'<input name="f'+i+'" type="'+f.type+'" required maxlength="160" '+(f.type==='number'?'min="0" max="999999999.99" step="0.01"':'')+'></label>').join('')+
 '<div class="actions"><button class="primary">Save record</button><button type="button" id="remove">Remove</button></div></form>'+
 '<section id="trail"><h3>History</h3><form id="comment"><label>Note<input id="note" required maxlength="500"></label><button>Add note</button></form><div id="log"></div></section></dialog></main><script src="app.js"></script></body></html>'
 return {'index.html':html,'app.js':'('+client.toString()+')()','style.css':[
  ':root{--accent:'+theme+';--wash:color-mix(in srgb,var(--accent) 6%,white);color:#182932;background:#f8fafb;font:16px/1.5 system-ui,sans-serif}',
  '*{box-sizing:border-box;overflow-wrap:anywhere}[hidden]{display:none!important}body{margin:0}main,header{width:min(92%,1280px);margin:auto}header,.actions,.toolbar,h2{display:flex;align-items:center;gap:10px;flex-wrap:wrap}header{padding:22px 0;border-bottom:1px solid #d5dfe3;margin-bottom:52px}header strong{font-size:21px;color:var(--accent);margin-right:auto}',
  'h1,h2,h3,p{margin:0 0 10px}h1{font-size:clamp(32px,5vw,66px);letter-spacing:-.055em;line-height:1.1;margin-top:8px}h2{font-size:18px;justify-content:space-between}h2 span{border-radius:20px;background:white;padding:2px 10px;font-size:14px}p{color:#526570}small{font:600 12px monospace;letter-spacing:.12em;color:var(--accent)}',
  'input,select,button{min-width:0;max-width:100%;padding:11px 14px;font:inherit;border-radius:10px;background:white;color:#1d3945;border:1px solid #b9cbd2}input{width:100%}button{cursor:pointer;font-size:14px;font-weight:650}button:hover{border-color:var(--accent);background:var(--wash)}.primary{background:var(--accent);color:white;border-color:var(--accent)}.primary:hover{background:#19303a}label{display:grid;gap:5px;font-size:14px;font-weight:600;margin:14px 0}label input{font:16px system-ui}',
  '#auth,dialog,article{padding:24px;background:white;border:1px solid #dce5ea;border-radius:18px;box-shadow:0 6px 20px #143c4f09}#auth,dialog{width:min(100%,480px);margin:28px auto}dialog{margin:auto;max-width:94%;max-height:90vh}dialog::backdrop{background:#0c253890}#close{float:right}#remove,output,#error{color:#a32c41}output{display:block}#conflict:not(:empty){padding:14px;background:var(--wash);border-radius:14px}#conflict button{margin:4px}#trail{margin-top:24px}#log strong{display:block;color:#233647}#log p{font-size:14px;margin:14px 0;border-top:1px solid #dce5ea;padding-top:10px}',
  '.toolbar{margin:30px 0 12px}#search{flex:1 1 230px}#board{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:16px;margin:20px 0 60px}#board section{background:var(--wash);border:1px solid #d8e2e7;padding:15px;border-radius:18px;min-height:180px}article{padding:16px;margin-top:12px}article h3{margin:7px 0;font-size:21px}article p{font-size:14px}article button{padding:8px 10px}.actions{margin-top:20px}button:focus-visible,input:focus-visible,select:focus-visible{outline:3px solid var(--accent);outline-offset:3px}'
 ].join('\n')}
}
