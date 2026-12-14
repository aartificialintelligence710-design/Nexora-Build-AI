// Explicit developer benchmark. Never writes generated source to executable paths.
import {askSource} from './coding-model.js'
import {briefs,assignment} from './coding-briefs.js'
import {mkdirSync,writeFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
const output='releases/code-'+randomUUID()
mkdirSync(output,{recursive:true})
console.log(output)
const config={provider:'Local compatible',model:'nexora-qwen'}
for(const b of briefs){
 if(process.argv.length>2&&!process.argv.slice(2).includes(b.id))continue
 const context={assignment,brief:b.brief}
 const start=Date.now()
 let result
 try{
  result=await askSource(config,'Software developer','draft',context,AbortSignal.timeout(215000))
 }catch(e){result={error:e.invalid?'Malformed or truncated output':e.rate?'Provider busy':'Inference unavailable'}}
 const elapsed=Date.now()-start
 writeFileSync(output+'/'+b.id+'.json',JSON.stringify({brief:b,config,context,result,elapsed}),{flag:'wx'})
 console.log(b.id,elapsed,result.error||result.tokens,result.value?.operations?.map?.(x=>[x.path,x.content?.length]))
}
