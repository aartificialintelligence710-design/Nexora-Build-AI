import test from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {lock,unlock,providers} from './vault.js'
import {generate} from './provider.js'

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
