import test from 'node:test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {planDesk} from './desk-spec.js'
import {exerciseDesk} from './desk-qa.js'
import {openDesk} from './desk-runtime.js'
import {workflow} from './workflow.js'
import {deskChecks} from './desk.js'
test('compiled Desk runs separate acceptance worker, edited source remains inert',async()=>{
 const {files,report}=await workflow({name:'Makers',brief:'Track customer orders',kind:'Desk',compile:true,auto:true,validate:()=>{}})
 assert.equal(report.gate,'Blocked')
 assert.equal(report.tests.filter(t=>t.name.startsWith('Desk kernel · ')&&t.status==='Passed').length,5,JSON.stringify(report.tests))
 assert.equal(report.findings.length,0,JSON.stringify(report.findings))
 assert.equal(report.activity.length,13)
 const input={name:'Makers',brief:'recheck',kind:'Desk',validate:()=>{},previous:report}
 const rechecked=await workflow({...input,files:{...files,'style.css':files['style.css']+'\n'}})
 assert.equal(rechecked.report.tests.filter(t=>t.name.startsWith('Desk kernel · ')&&t.status==='Passed').length,5)
 const changed=await workflow({...input,files:{...files,'start.cjs':'throw Error("inert")'}})
 assert.equal(changed.files['start.cjs'],'throw Error("inert")')
 assert.equal(changed.report.blueprint,undefined)
 assert.ok(changed.report.tests.some(t=>t.name==='Desk kernel contract'&&t.status==='Incomplete'))
 const changedDefinition=await workflow({...input,files:{...files,'definition.json':files['definition.json']+' '}})
 assert.equal(changedDefinition.report.blueprint,undefined)
 assert.equal((await deskChecks({...files,'start.cjs':'throw Error()'},JSON.parse(files['definition.json'])))[0].status,'Incomplete')
})
test('explicit requirements override model guesses and default profiles',async()=>{
 const spec=planDesk('Dental','Bookings. Fields: Name, Appointment:date, Email, Amount. Stages: Reserved -> Checked in -> Complete.',{fields:[{label:'no'}],stages:['x','y']})
 assert.deepEqual(spec.fields.map(f=>f.type),['text','date','email','number'])
 assert.deepEqual(spec.stages,['Reserved','Checked in','Complete'])
 assert.throws(()=>planDesk('Bad','Fields: Name, Name'))
 assert.throws(()=>planDesk('Bad','Stages: New, new'))
 const model={fields:[{label:'Order',type:'text'},{label:'Quantity',type:'text'}]}
 assert.deepEqual(planDesk('Test','orders',model).decisions.corrections,[{field:'Quantity',from:'text',to:'number'}])
 assert.equal(planDesk('Test','Fields: Customer, Quantity:text.',model).fields[1].type,'text')
 const brief='Track customer, piece, quantity and delivery date. Move each order to delivery.'
 const design={fields:[{label:'Customer',type:'text'},{label:'Piece',type:'text'}]}
 const corrected=planDesk('Test',brief,design)
 assert.deepEqual(corrected.fields.map(x=>x.type),['text','text','number','date'])
 assert.equal(corrected.decisions.corrections.length,2)
 assert.equal(planDesk('Test',brief).decisions.fields,'brief')
 const hallucinated={fields:['Stage','Action','Notes'].map(label=>({label,type:'text'}))}
 assert.deepEqual(planDesk('Test',brief,hallucinated).fields,planDesk('Test',brief).fields)
 assert.equal(planDesk('Test','Support center',hallucinated).decisions.fields,'model')
 assert.equal((await exerciseDesk(createRequire(import.meta.url),openDesk,spec)).length,5)
})
