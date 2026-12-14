// Re-evaluate stored, inert synthetic model responses without calling a provider.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {briefs} from './coding-briefs.js'
import {develop,reviewSource} from './specialists.js'
import {pipeline} from './pipeline.js'
import {inspectStructure} from './changes.js'
import {withBrowser,capture} from './visual-review.js'
import {hash} from './engine.js'
import assert from 'node:assert/strict'

const [full,focused]=process.argv.slice(2)
assert.match(full,/^code-[a-f0-9-]{36}$/)
assert.match(focused,/^focused-[a-f0-9-]{36}$/)
const out='releases/benchmark-'+randomUUID()
mkdirSync(out)
console.log(out)
const read=(dir,b)=>{
 const raw=readFileSync('releases/'+dir+'/'+b.id+'.json')
 const record=JSON.parse(raw)
 assert.deepEqual(record.brief,b)
 assert.equal(record.config.model,'nexora-qwen')
 return {raw:hash(raw),...record}
}
const cases=[]
await withBrowser(async browser=>{
 for(const b of briefs){
  const attempt=read(full,b),small=read(focused,b)
  const source={hash:attempt.raw,elapsed:attempt.elapsed,accepted:false,reason:attempt.result.error}
  if(!source.reason){
   try{
    const d=await develop({mode:'exchange',brief:b.brief,exchange:attempt.result.value})
    const checked=await reviewSource(d.files,null,d.trace)
    source.accepted=true
    source.review=checked.report
   }catch(e){if(!e.invalid)throw e;source.reason=e.message}
  }
  const files={},truncated=[]
  for(const path of ['index.html','style.css']){
   const f=small.result[path]
   assert.ok(f,'Response still pending')
   if(f.content)files[path]=f.content
   if(f.truncated||f.error)truncated.push(path)
  }
  const html=files['index.html']||''
  const structure=inspectStructure(files)
  const {report}=await pipeline(files,'Source',false)
  assert.equal(report.tests.find(t=>t.name==='Second static pass · digest')?.status,'Passed')
  const folder=out+'/'+b.id
  const visual=html?(await capture(browser,files,'index.html',folder)).evidence:null
  const tags=[...html.matchAll(/<([a-z][\w-]*)\b/gi)].map(m=>m[1].toLowerCase())
  const shingles=new Set(tags.slice(2).map((_,i)=>tags.slice(i,i+3).join('/')))
  const item={...b,model:attempt.config,source,focused:{hash:small.raw,files:Object.entries(files).map(([path,s])=>({path,bytes:Buffer.byteLength(s),sha256:hash(s)})),truncated,structure,visual,
   tagCount:tags.length,tagOrder:hash(tags.join(',')),shingles:[...shingles],findings:report.findings,checks:report.tests,gate:report.gate,execution:'Incomplete'}}
  cases.push(item)
  console.log(b.id,source.reason||'Accepted for review',truncated,visual?.views.map(v=>[v.width,v.horizontalOverflow,v.visibleText]),report.findings.map(f=>f.title))
  writeFileSync(out+'/partial.json',JSON.stringify(cases,null,2))
 }
})
for(const x of cases){
 const a=x.focused.shingles
 x.focused.similarity=cases.filter(y=>y!==x).map(y=>{
  const b=y.focused.shingles
  return {other:y.id,jaccard:a.filter(t=>b.includes(t)).length/(new Set([...a,...b]).size||1)}
 })
}
for(const x of cases)delete x.focused.shingles
writeFileSync(out+'/results.json',JSON.stringify({full,focused,cases},null,2))
