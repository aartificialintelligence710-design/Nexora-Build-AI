import test from 'node:test'
import assert from 'node:assert/strict'
import {corpus,evaluate} from './generation-cases.js'
import {build} from './engine.js'
import {planDesk} from './desk-spec.js'
import {schema} from './records.js'
import {selectProject} from './routing.js'
import {requirements} from './planning.js'

test('15 synthetic briefs route to a supported kind with scope gaps and literal field constraints',()=>{
 const counts={}
 for(const [kind,brief,,gap,labels,types,stages] of corpus){
  counts[kind]=(counts[kind]||0)+1
  assert.equal(selectProject(brief).kind,kind,brief)
  assert.deepEqual(requirements(brief,kind).unsupported,gap?[gap]:[],brief)
  if(labels){
   const wrong={fields:[{label:'Unrelated',type:'text'},{label:'Other',type:'date'}]}
   const spec=kind==='Desk'?planDesk('Test',brief,wrong):{fields:schema(brief,wrong)}
   assert.deepEqual(spec.fields.map(f=>f.label.toLowerCase()),labels.map(s=>s.toLowerCase()))
   assert.deepEqual(spec.fields.map(f=>f.type),types)
   if(stages)assert.deepEqual(spec.stages,stages)
  }
 }
 assert.deepEqual(counts,{Website:3,PWA:3,Tasks:3,Records:3,Desk:3})
})
test('evaluation reads Records compiler data without invoking any project code and detects mismatches',()=>{
 const entry=corpus[11]
 const files=build('Books',entry[1],'Records')
 const input={files,report:{product:{unsupported:[]},activity:[],tests:[],gate:'Blocked'}}
 assert.deepEqual(evaluate(entry,input).missed,['stages','build'])
 assert.ok(evaluate(corpus[9],input).missed.includes('labels'))
 assert.deepEqual(schema('Fields: Account, Update, Phone number, Number of seats.',{}).map(f=>f.type),['text','text','text','number'])
 assert.throws(()=>schema('Fields: A, A.',{}))
 assert.throws(()=>schema('Fields: A, B:unknown.',{}))
})
