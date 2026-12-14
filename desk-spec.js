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
// Reconcile only clearly enumerated requirements. Free prose remains model input.
function requestedFields(brief){
 const match=brief.match(/\b(?:track|record|capture|store|collect)\s+(?:the following\s+)?([^.;\n]{4,260})[.;\n]?(?:$|\s)/i)
 if(!match||!match[1].includes(','))return []
 const items=split(match[1].replace(/^.*\bwith\s+/i,''))
 if(items.length<2||items.length>8||items.some(k=>k.split(/\s+/).length>4||!/^[-\p{L}\p{N} ]+$/u.test(k)))return []
 if(new Set(items.map(k=>k.toLowerCase())).size!==items.length)return []
 return items.map(parseField)
}
export function planDesk(name,brief,copy={}){
 const [,noun,defaults,flow]=patterns.find(([pattern])=>pattern.test(brief))
 const manual=brief.match(/\bfields?\s*:\s*([^.;\n]+)/i)
 const stages=brief.match(/\b(?:stages|statuses|workflow)\s*:\s*([^.;\n]+)/i)
 const journey=brief.match(/\b(?:move|take|track)\s+(?:(?:each|every|an?|the)\s+)?([a-z][a-z -]{0,23}?)\s+from\s+([^.;\n]+?\bto\b[^.;\n]+)/i)
 const cleanList=(input,low,high)=>{
  if(!Array.isArray(input))return null
  const values=input.map(label)
  return values.length>=low&&values.length<=high&&values.every(Boolean)&&new Set(values.map(v=>v.toLowerCase())).size===values.length?values:null
 }
 const raw=manual?split(manual[1]).map(parseField):copy.fields
 const valid=Array.isArray(raw)&&cleanList(raw.map(f=>f?.label),2,8)&&raw.every(f=>['text','number','email','date'].includes(f.type))
 const journeyStates=journey&&cleanList(journey[2].split(/\s+to\s+/i),2,6)
 const states=cleanList(stages?split(stages[1]):journeyStates||copy.stages,2,6)
 if((manual&&!valid)||(stages&&!states))throw {status:400,message:'Use 2–8 unique fields and 2–6 unique stages. Supported field types are text, number, email and date.'}
 const requested=manual?[]:requestedFields(brief)
 const fields=normalize({fields:valid?raw:requested.length?requested:split(defaults).map(parseField)}).fields
 const corrections=[]
 if(valid&&requested.length){
  const selected=requested.map(expected=>{
   const predicted=fields.find(f=>f.label.toLowerCase()===expected.label.toLowerCase())
   if(!predicted)corrections.push({field:expected.label,from:'missing',to:expected.type})
   return predicted||expected
  })
  for(const other of fields.filter(f=>!selected.includes(f)))corrections.push({field:other.label,from:other.type,to:'excluded from the requested list'})
  fields.splice(0,fields.length,...selected)
 }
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
 const candidate=label(copy.entity)
 const entity=journeyStates?label(journey[1]):/^(?:a |an |the |private |create |build )/i.test(candidate)?noun:candidate||noun
 return {name,entity:entity[0].toUpperCase()+entity.slice(1),headline:design.headline||name,
 description:design.description||'Track work from intake to completion.',
 stages:states||split(flow),fields,accent:design.accent||['green','blue','red','purple'].find(k=>brief.toLowerCase().includes(k))||'teal',
 decisions:{fields:manual||requested.length?'brief':valid?'model':'domain default',stages:stages||journeyStates?'brief':states?'model':'domain default',corrections}}
}
