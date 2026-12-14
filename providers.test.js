import test from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {lock,unlock,providers} from './vault.js'
import {configuration,generate} from './provider.js'
test('fallback requires two local profiles and explicit selection and never retries rejected or cancelled work',async()=>{
 const env={LOCAL_MODEL:'first',OLLAMA_MODEL:'second'}
 const cfg=configuration({...env,NEXORA_LOCAL_FALLBACK:'1'})
 const call=(config,transport,signal=AbortSignal.timeout(3000))=>generate('Garden',signal,'Website',config,transport)
 const urls=[]
 const http=async url=>{
  urls.push(url)
  if(url.includes(':1234/'))return new Response(null,{status:503})
  return Response.json({response:JSON.stringify({headline:'Second'}),eval_count:6})
 }
 await assert.rejects(call(configuration(env),http))
 assert.equal(urls.length,1)
 const result=await call(cfg,http)
 assert.deepEqual(result,{copy:{headline:'Second'},fallback:'Ollama',tokens:6})
 assert.equal(urls.length,3)
 assert.ok(urls.every(url=>new URL(url).hostname==='127.0.0.1'))
 let calls=0
 const denied=async()=>{calls++;return new Response(null,{status:429})}
 await assert.rejects(call(cfg,denied),{status:429})
 await assert.rejects(call(cfg,denied,AbortSignal.abort()))
 assert.equal(calls,1)
 const cloud={...cfg,provider:'OpenAI',key:'synthetic-only-key'}
 await assert.rejects(call(cloud,async()=>{calls++;return new Response(null,{status:503})}))
 assert.equal(calls,2)
})

test('vault binds ciphertext to account, provider and model',()=>{
 const secret=randomBytes(32).toString('hex')
 const encrypted=lock('synthetic-only','1/OpenAI/test',secret)
 assert.ok(!encrypted.includes('synthetic-only'))
 assert.equal(unlock(encrypted,'1/OpenAI/test',secret),'synthetic-only')
 assert.throws(()=>unlock(encrypted,'2/OpenAI/test',secret))
 assert.throws(()=>unlock(encrypted.slice(4),'1/OpenAI/test',secret))
})
test('fixed provider protocols use auth headers only and reject errors or reflected credentials',async()=>{
 for(const provider of providers){
 const config={provider,model:'test-model',key:'synthetic-only-key'}
 const call=send=>generate('test',AbortSignal.timeout(2000),'Website',config,send)
 const text=JSON.stringify({headline:'Garden'})
 const result=await call(async(url,opts)=>{
 assert.ok(url.startsWith('https://'))
 assert.equal(opts.redirect,'error')
 assert.ok(!(url+opts.body).includes(config.key))
 assert.ok(JSON.stringify(opts.headers).includes(config.key))
 return Response.json(provider==='Gemini'?{candidates:[{content:{parts:[{text}]}}],usageMetadata:{totalTokenCount:5}}:provider==='Claude'?{content:[{type:'text',text}],usage:{input_tokens:3,output_tokens:2}}:{choices:[{message:{content:text}}],usage:{total_tokens:5}})
 })
 assert.deepEqual(result,{copy:{headline:'Garden'},tokens:5})
 await assert.rejects(call(async()=>Response.json({response:JSON.stringify({headline:config.key})})))
 await assert.rejects(call(async()=>new Response('',{status:429})),e=>e.status===429)
 }
})
