// Synthetic briefs only. Expected values describe the assignment before inference.
export const corpus=[
 ['Website','Pottery lessons for first-time visitors.','pottery'],
 ['Website','A florist website for local weddings.','flor'],
 ['Website','A bakery page with online payments.','bake','Payments and subscriptions'],
 ['PWA','Offline guide for a science museum.','museum'],
 ['PWA','An installable guide to a community garden.','garden'],
 ['PWA','An offline guide for a music festival with checkout.','music','Payments and subscriptions'],
 ['Tasks','A daily checklist for a bakery.','bake'],
 ['Tasks','Daily tasks for a library.','librar'],
 ['Tasks','A packing checklist with file uploads.','pack','File storage'],
 ['Records','Track stock inventory with product, quantity and price.','stock|inventory',null,['Product','Quantity','Price'],['text','number','number']],
 ['Records','Track appointment bookings with customer, appointment date and email.','appoint|book',null,['Customer','Appointment date','Email'],['text','date','email']],
 ['Records','Track books with title, author and copies.','book|librar',null,['Title','Author','Copies'],['text','text','number']],
 ['Desk','A private order board. Track customer, piece, quantity and delivery date. Move each order from quote to assembly to delivery.','order',null,['customer','piece','quantity','delivery date'],['text','text','number','date'],['quote','assembly','delivery']],
 ['Desk','Support tickets. Fields: Subject, Requester:email, Due date:date. Stages: New, Assigned, Resolved.','support|ticket',null,['Subject','Requester','Due date'],['text','email','date'],['New','Assigned','Resolved']],
 ['Desk','Private booking workflow with file uploads. Fields: Guest, Email:email, Arrival:date. Stages: Booked, Arrived, Complete.','book|guest','File storage',['Guest','Email','Arrival'],['text','email','date'],['Booked','Arrived','Complete']]
]
export function evaluate(entry,result){
 const [kind,,word,gap,labels,types,stages]=entry
 const {report,files}=result
 const heading=files['index.html'].match(/<h1>([^<]*)<\/h1>/)?.[1]||''
 const checks={heading:new RegExp(word,'i').test(heading),scope:gap?report.product.unsupported.includes(gap):!report.product.unsupported.length,
 gate:report.gate==='Blocked',stages:report.activity.length===13,build:report.tests.some(t=>t.name==='Build'&&t.status==='Passed')}
 if(gap)checks.notice=files['index.html'].includes('Unavailable in this local build · '+gap)
 if(labels){
  const fields=kind==='Desk'?report.blueprint.fields:JSON.parse(files['app.js'].split(')(').at(-1).slice(0,-1))
  if(report.recordFields)checks.recordFields=JSON.stringify(fields)===JSON.stringify(report.recordFields)
  const same=(a,b)=>a.length===b.length&&a.every((x,i)=>x.toLowerCase()===b[i].toLowerCase())
  checks.labels=same(fields.map(f=>f.label),labels)
  checks.types=same(fields.map(f=>f.type),types)
  if(stages)checks.workflow=same(report.blueprint.stages,stages)
 }
 return {heading,missed:Object.keys(checks).filter(k=>!checks[k]),warnings:report.copyWarnings||[],tokens:result.tokens}
}
