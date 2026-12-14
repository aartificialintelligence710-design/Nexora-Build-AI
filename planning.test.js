import test from 'node:test'
import assert from 'node:assert/strict'
import {workflow} from './workflow.js'
import {planDesk} from './desk-spec.js'
import {selectProject} from './routing.js'
import {copyWarnings,writingBrief,groundedHeadline} from './planning.js'
test('separate unsupported add-ons from the topic without dropping mixed clauses or supported accounts',()=>{
 const brief='A bakery page with online payments.'
 assert.equal(writingBrief(brief,'Website'),'A bakery page.')
 assert.equal(groundedHeadline(brief,'Website','Online Payments','Bakes'),'A bakery page')
 assert.equal(groundedHeadline(brief,'Website','Fresh bread','Bakes'),'Fresh bread')
 assert.equal(writingBrief('Workspace with private accounts.','Desk'),'Workspace with private accounts.')
 assert.equal(writingBrief('Orders with payments and customer notes.','Desk'),'Orders with payments and customer notes.')
})
import {normalize} from './records.js'
test('potentially truncated and mixed-language model copy requests review without changing the content',()=>{
 const text='Beginner Pottery Classes: Learn to Create Your Own Unique W再'
 const data=normalize({headline:text,items:['Studio','studio','Contact']})
 assert.ok(copyWarnings(data,'pottery classes').some(s=>s.includes('language')))
 assert.ok(copyWarnings(data,'pottery classes').some(s=>s.includes('repeated')))
 assert.equal(data.headline,text)
 assert.equal(copyWarnings(normalize({headline:'Free pottery lessons'}),'Pottery').length,1)
 assert.equal(copyWarnings(normalize({headline:'Free pottery lessons'}),'Free pottery').length,0)
 assert.deepEqual(copyWarnings(normalize({headline:'مقامی باغ'}),'مقامی باغ'),[])
})
test('automatic selection prioritizes private workflows and stays within supported project types',()=>{
 for(const [brief,expected] of [['A public coffee shop','Website'],['Installable guide','PWA'],['Device inventory','Records'],['Daily tasks','Tasks'],['Inventory with separate logins and private accounts','Desk'],['Move orders from quote to delivery to paid','Desk']]){
  assert.equal(selectProject(brief).kind,expected)
 }
})
test('plain-language sequence grounds the model and unsupported scope survives edits',async()=>{
 const spec=planDesk('Workshop','Move each order from quote to assembly to delivery.',{entity:'A private custom',stages:['Start','Done']})
 assert.equal(spec.entity,'Order')
 assert.deepEqual(spec.stages,['quote','assembly','delivery'])
 const input={name:'Store',kind:'Website',brief:'A shop with payments, private accounts and offline support.',validate:()=>{}}
 const first=await workflow({...input,compile:true,auto:true})
 assert.deepEqual(first.report.product.unsupported,['Payments and subscriptions','Offline use','Private accounts'])
 assert.match(first.files['index.html'],/Unavailable in this local build · Payments and subscriptions/)
 assert.ok(first.report.product.criteria.every(x=>x.status==='Passed'))
 const changed={...first.files,'style.css':first.files['style.css']+' '.repeat(9000),'index.html':first.files['index.html'].replace('id="details"','id="moved"')}
 const {report}=await workflow({...input,brief:'Source edit',files:changed,previous:first.report})
 assert.deepEqual(report.product.unsupported,first.report.product.unsupported)
 assert.ok(report.change.added.some(x=>x.title==='Unresolved fragment link'))
 assert.ok(report.change.regressions.includes('Details navigation in source'))
 assert.ok(report.performance.caution)
 assert.equal(report.gate,'Blocked')
})
