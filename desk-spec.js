import {normalize} from './records.js'

const patterns=[
 [/ticket|support|issue/i,'Ticket','Subject,Requester:email,Due date:date','New,Assigned,Resolved'],
 [/crm|lead|sales|deal/i,'Deal','Company,Contact:email,Value:number','Lead,Qualified,Proposal,Won'],
 [/bookings?|appointments?|reservations?/i,'Booking','Customer,Date:date,Email:email','Requested,Confirmed,Completed'],
 [/stock|inventory|suppl/i,'Item','Product,Quantity:number,Unit price:number','Ordered,In stock,Depleted'],
 [/order|delivery|shop|bakery/i,'Order','Customer,Product,Quantity:number,Due date:date','Received,Preparing,Ready,Delivered'],
 [/project|freelanc|client/i,'Project','Client,Project,Due date:date,Budget:number','Planned,Active,Review,Delivered'],
 [/.*/,'Task','Title,Due date:date,Owner','Planned,Active,Done']
]
const label=s=>typeof s==='string'?s.replace(/[\u0000-\u001f<>]/g,'').trim().slice(0,36):''
const split=s=>s.split(/\s*(?:,|→|->|\bthen\b|\band\b)\s*/i).map(label).filter(Boolean)
function parseField(s){
 const [name,explicit]=s.split(':')
 const type=explicit?.trim().toLowerCase()||(/e-?mail/i.test(name)?'email':/date|deadline|due/i.test(name)?'date':/price|quantity|amount|count|budget|total|cost|value|units|hours|number/i.test(name)?'number':'text')
 return {label:label(name),type}
}
export function planDesk(name,brief,copy={}){
 const [,noun,defaults,flow]=patterns.find(([pattern])=>pattern.test(brief))
 const manual=brief.match(/\bfields?\s*:\s*([^.;\n]+)/i)
 const stages=brief.match(/\b(?:stages|statuses|workflow)\s*:\s*([^.;\n]+)/i)
 const cleanList=(input,low,high)=>{
  if(!Array.isArray(input))return null
  const values=input.map(label)
  return values.length>=low&&values.length<=high&&values.every(Boolean)&&new Set(values.map(v=>v.toLowerCase())).size===values.length?values:null
 }
 const raw=manual?split(manual[1]).map(parseField):copy.fields
 const valid=Array.isArray(raw)&&cleanList(raw.map(f=>f?.label),2,8)&&raw.every(f=>['text','number','email','date'].includes(f.type))
 const states=cleanList(stages?split(stages[1]):copy.stages,2,6)
 if((manual&&!valid)||(stages&&!states))throw {status:400,message:'Use 2–8 unique fields and 2–6 unique stages. Supported field types are text, number, email and date.'}
 const fields=normalize({fields:valid?raw:split(defaults).map(parseField)}).fields
 const corrections=[]
 for(const field of fields){
  field.label=label(field.label)
  if(manual||!valid)continue
  const inferred=/\b(?:quantity|amount|price|total|budget|count|cost|hours|units)\b/i.test(field.label)?'number':/\b(?:date|deadline)\b/i.test(field.label)?'date':/\be-?mail\b/i.test(field.label)?'email':null
  if(inferred&&field.type!==inferred){
   corrections.push({field:field.label,from:field.type,to:inferred})
   field.type=inferred
  }
 }
 const design=normalize(copy)
 return {name,entity:label(copy.entity)||noun,headline:design.headline||name,
 description:design.description||'Track work from intake to completion.',
 stages:states||split(flow),fields,accent:design.accent||['green','blue','red','purple'].find(k=>brief.toLowerCase().includes(k))||'teal',
 decisions:{fields:manual?'brief':valid?'model':'domain default',stages:stages?'brief':states?'model':'domain default',corrections}}
}
