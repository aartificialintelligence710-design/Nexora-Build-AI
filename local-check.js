import {withRuntime} from './local-runtime.js'
import {workflow} from './workflow.js'
import assert from 'node:assert/strict'
delete process.env.QA_IMAGE
await withRuntime(async()=>{
 for(const [kind,name,brief] of [['Desk','Workshop','Build a private custom furniture order tracker. Track customer, piece, quantity and delivery date. Move each order from quote to assembly to delivery.'],['Website','Market','Create a pottery workshop website offering beginner classes, glazing and shared studio space.'],['Records','Library','Track library books with title, author and number of copies.']]){
 const config={provider:'Local compatible',model:'nexora-qwen'}
 const {files,report,tokens}=await workflow({name,kind,brief,compile:true,ai:true,config,validate:files=>assert.ok(Object.keys(files).length),auto:true,signal:AbortSignal.timeout(125000)})
 assert.ok(tokens>0)
 assert.equal(report.activity.length,13)
 assert.equal(report.gate,'Blocked')
 assert.equal(report.tests.find(t=>t.name==='Build').status,'Passed')
 assert.equal(report.tests.find(t=>t.name==='Rechecked repair · Content policy').status,'Passed')
 assert.equal(report.tests.find(t=>t.name==='ZIP source round trip').status,'Passed')
 if(kind==='Desk'){
 console.log('Live schema',report.blueprint)
 assert.equal(report.tests.filter(t=>t.name.startsWith('Desk kernel · ')&&t.status==='Passed').length,5)
 assert.equal(report.blueprint.decisions.fields,'brief')
 assert.deepEqual(report.blueprint.fields.map(f=>f.label.toLowerCase()),['customer','piece','quantity','delivery date'])
 assert.equal(report.blueprint.decisions.stages,'brief')
 assert.deepEqual(report.blueprint.stages,['quote','assembly','delivery'])
 assert.equal(report.blueprint.entity,'Order')
 assert.ok(report.blueprint.fields.some(f=>/quantity/i.test(f.label)&&f.type==='number'))
 assert.ok(report.blueprint.fields.some(f=>/delivery date/i.test(f.label)&&f.type==='date'))
 }
 const heading=files['index.html'].match(/<h1>([^<]*)<\/h1>/)[1]
 assert.ok(heading&&heading!==name)
 console.log('PASS live',kind,'headline',heading,'tokens',tokens,'findings',report.findings.length)
 if(kind==='Records')console.log('Generated field data',files['app.js'].split(')(').at(-1).slice(0,400))
 }
 if(process.argv.includes('--browser'))await import('./model-browser.cjs').then(x=>x.default())
})
