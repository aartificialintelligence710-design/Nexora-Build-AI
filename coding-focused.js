import {writeLocalFile,designContext} from './coding-lab.js'
import {briefs} from './coding-briefs.js'
import {mkdirSync,writeFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
const folder='releases/focused-'+randomUUID()
mkdirSync(folder,{recursive:true})
console.log(folder)
for(const b of briefs){
 if(process.argv.length>2&&!process.argv.slice(2).includes(b.id))continue
 const config={model:'nexora-qwen',provider:'Local compatible'}
 const result={}
 for(const path of ['index.html','style.css']){
  try{
   const note=path==='index.html'?'Use semantic HTML with real content. Link style.css. Include viewport and title. No inline styles.':designContext(result['index.html']?.content||'')
   result[path]=await writeLocalFile(config,b.brief,path,note,AbortSignal.timeout(215000))
  }catch{result[path]={error:'No usable response'}}
  writeFileSync(folder+'/'+b.id+'.json',JSON.stringify({brief:b,config,result}))
  console.log(b.id,path,result[path].content?.length,result[path].truncated)
 }
}
