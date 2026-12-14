// Run explicitly with a sandbox-capable Chrome installation. No model or cloud calls.
import {develop} from './specialists.js'
import {askSource} from './coding-model.js'
import assert from 'node:assert/strict'
const config={model:'fixture',provider:'Local compatible',visual:true}
const signal=AbortSignal.timeout(90000)
const ask=async(c,role,type,data,s,transport,images)=>{
 const html='<html><head><meta name="viewport" content="width=device-width"><title>Studio</title><link rel="stylesheet" href="style.css"></head><body><h1>Studio</h1><input></body></html>'
 if(type==='draft')return {value:{summary:'Layout',criteria:['No horizontal scroll'],dependencies:[],operations:[
  {path:'index.html',action:'create',content:html},
  {path:'style.css',action:'create',content:'h1{text-align:center;width:950px}'}
 ]},tokens:1}
 if(type==='critique'){
  assert.equal(images.length,2)
  assert.ok(data.measurements.views[0].horizontalOverflow>0)
  return askSource(c,role,type,data,s,async(url,params)=>{
   const content=JSON.parse(params.body).messages[0].content
   assert.ok(url.startsWith('http://127.0.0.1:1234/'))
   assert.ok(content[1].image_url.url.startsWith('data:image/png;base64,iVBOR'))
   assert.equal(content.length,3)
   return Response.json({response:JSON.stringify({summary:'Visual observation',concerns:['Overflow'],recommendations:['Fit the container']})})
  },images)
 }
 return {tokens:1,value:{summary:'Adapt width',operations:[{path:'style.css',action:'modify',content:'h1{text-align:center;width:100%;max-width:950px}'}]}}
}
const result=await develop({config,mode:'direct',brief:'Make a responsive studio.',ask,signal,visual:true})
const v=result.trace.notes.find(n=>n.visual).visual
assert.equal(result.trace.calls,3)
assert.equal(v.reverted,false)
assert.equal(v.after.views[0].horizontalOverflow,0)
assert.ok(v.before.views[0].sha256!==v.after.views[0].sha256)
console.log('PASS synthetic design responses with native sandboxed Chrome. Mobile overflow in pixels',v.before.views[0].horizontalOverflow,'to',v.after.views[0].horizontalOverflow)
