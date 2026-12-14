// Model output is constrained to display data and typed fields.
export function normalize(input){
 const clean=(v,n)=>typeof v==='string'?v.trim().slice(0,n):''
 const fields=Array.isArray(input?.fields)?input.fields.slice(0,8).map(f=>({
 label:clean(f?.label,36),type:['date','number','email','text'].includes(f?.type)?f.type:'text'
 })).filter(f=>f.label):[]
 return {headline:clean(input?.headline,90),description:clean(input?.description,360),
 items:['0','1','2'].map(i=>clean(input?.items?.[i],55)),details:['0','1','2'].map(i=>clean(input?.details?.[i],200)),
 accent:['green','blue','purple','red'].includes(input?.accent)?input.accent:'',
 layout:input?.layout==='cards'?'cards':'list',fields}
}
export const label=s=>typeof s==='string'?s.replace(/[\u0000-\u001f<>]/g,'').trim().slice(0,36):''
export const split=s=>s.split(/\s*(?:,|→|->|\bthen\b|\band\b)\s*/i).map(label).filter(Boolean)
export function parseField(s){
 const [name,explicit]=s.split(':')
 const type=explicit?.trim().toLowerCase()||(/\be-?mail\b/i.test(name)?'email':/\b(?:date|deadline|due)\b/i.test(name)?'date':/\b(?:price|quantity|amount|count|budget|total|cost|value|units|hours|copies|number of)\b/i.test(name)?'number':'text')
 return {label:label(name),type}
}
// Reconcile only clearly enumerated requirements. Free prose remains model input.
export function requestedFields(brief){
 const match=brief.match(/\b(?:track|record|capture|store|collect)\s+(?:the following\s+)?([^.;\n]{4,260})[.;\n]?(?:$|\s)/i)
 if(!match||!match[1].includes(','))return []
 const items=split(match[1].replace(/^.*\bwith\s+/i,''))
 if(items.length<2||items.length>8||items.some(k=>k.split(/\s+/).length>4||!/^[-\p{L}\p{N} ]+$/u.test(k)))return []
 if(new Set(items.map(k=>k.toLowerCase())).size!==items.length)return []
 return items.map(parseField)
}
export function schema(brief,copy){
 const manual=brief.match(/\bfields?\s*:\s*([^.;\n]+)/i)
 if(manual){
  const fields=split(manual[1]).map(parseField)
  if(fields.length<2||fields.length>8||new Set(fields.map(f=>f.label.toLowerCase())).size!==fields.length||fields.some(f=>!f.label||!['text','number','date','email'].includes(f.type)))throw {status:400,message:'Choose 2–8 unique fields of type text, number, date or email.'}
  return fields
 }
 const specified=requestedFields(brief)
 if(specified.length)return specified
 const defaults=/inventory|stock/i.test(brief)?['Product','Quantity:number','Price:number']:/appointment|booking/i.test(brief)?['Customer','Appointment:date','Email:email']:['Name','Notes']
 return copy.fields.length?copy.fields:defaults.map(s=>{const [label,type='text']=s.split(':');return {label,type}})
}
function client(fields){
 const form=document.querySelector('form'),out=document.querySelector('tbody'),search=document.querySelector('#search')
 const controls=fields.map(({label,type},i)=>{
 const input=form.elements['field'+i]
 input.type=type;input.required=true;input.maxLength=120;input.name='field'+i
 if(type==='number')input.step='any'
 const th=document.createElement('th');th.textContent=label;document.querySelector('thead tr').append(th)
 return input
 })
 document.querySelector('thead tr').append(document.createElement('th'))
 let rows=[],editing=null
 const note=document.querySelector('output')
 async function update(action={}){
 try{
 const res=await fetch('/tasks',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(action)})
 if(!res.ok)throw Error()
 rows=await res.json();note.textContent='';render()
 return true
 }catch{note.textContent='Could not save or load records. Check the local server and field values.';return false}
 }
 function render(){
 out.replaceChildren()
 for(const row of rows){
 const values=JSON.parse(row.title)
 if(!values.join(' ').toLowerCase().includes(search.value.toLowerCase()))continue
 const tr=out.insertRow()
 for(const value of values)tr.insertCell().textContent=value
 const cell=tr.insertCell()
 for(const label of ['Edit','Delete']){
 const button=document.createElement('button');button.textContent=label
 button.onclick=()=>{
 if(label==='Edit'){editing=row.id;controls.forEach((c,i)=>c.value=values[i]);controls[0].focus();form.querySelector('button').textContent='Update record'}
 else if(confirm('Delete this record?')){if(editing===row.id)form.reset();update({done:row.id})}
 }
 cell.append(button)
 }
 }
 document.querySelector('#count').textContent=out.rows.length+' of '+rows.length+' records'
 }
 form.onreset=()=>{editing=null;form.querySelector('button').textContent='Add record'}
 form.onsubmit=async e=>{e.preventDefault();if(await update({values:controls.map(c=>c.value.trim()),editing}))form.reset()}
 search.oninput=render
 update()
}
export function records(files,fields){
 const data=JSON.stringify(fields)
 const inputs=fields.map(({label,type},index)=>'<label>'+label.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')+'<input required type="'+type+'" name="field'+index+'"></label>').join('')
 files['app.js']='('+client.toString()+')('+data+')'
 files['index.html']=files['index.html'].replace(/<form>.*?<\/ul>/,()=>'<form>'+inputs+'<button>Add record</button><button type="reset">Clear</button></form><output role="status"></output><input id="search" aria-label="Search records" placeholder="Search records"><p id="count"></p><div class="scroll"><table><thead><tr></tr></thead><tbody></tbody></table></div>').replace('>Tasks ↓','>Records ↓')
 files['style.css']+='form{flex-wrap:wrap;justify-content:start;align-items:end}label{display:grid;flex:1 1 160px;font-size:15px}input{max-width:100%}.scroll{overflow:auto}table{width:100%;text-align:left}td,th{padding:12px;border-bottom:1px solid #bbb}td button{margin:3px;font-size:14px}'
 files['start.cjs']=files['start.cjs'].replace('1024','12000').replace(/if\(typeof x.title.*\n/,()=>`if(Object.hasOwn(x,'values')){
 if(Object.keys(x).length!==2||!Object.hasOwn(x,'editing'))throw Error()
 const fields=${data}
 if(!Array.isArray(x.values)||x.values.length!==fields.length)throw Error()
 for(const [i,v] of x.values.entries()){
 if(typeof v!=='string'||!v.trim()||v.length>120)throw Error()
 const type=fields[i].type
 if(type==='number'&&!Number.isFinite(Number(v)))throw Error()
 if(type==='email'&&!/^[^@\\s]+@[^@\\s]+$/.test(v))throw Error()
 if(type==='date'&&(!/^\\d{4}-\\d{2}-\\d{2}$/.test(v)||new Date(v).toISOString().slice(0,10)!==v))throw Error()
 }
 const title=JSON.stringify(x.values)
 if(x.editing===null)db.prepare('INSERT INTO tasks(title) VALUES(?)').run(title)
 else if(!Number.isSafeInteger(x.editing)||!db.prepare('UPDATE tasks SET title=? WHERE id=?').run(title,x.editing).changes)throw Error()
 }else if(Object.keys(x).length&&(!Number.isSafeInteger(x.done)||Object.keys(x).length!==1))throw Error()
 `).replace('tasks.db','records.db')
 return files
}
