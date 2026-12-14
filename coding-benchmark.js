// Local synthetic briefs only. This command never chooses a cloud provider,
// starts a runtime, executes generated source, or writes into the studio DB.
import {briefs} from './coding-briefs.js'
import {models} from './coding-model.js'
import {develop,reviewSource,limits} from './specialists.js'
import {withBrowser,capture} from './visual-review.js'
import {randomUUID} from 'node:crypto'
import {mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {hash} from './engine.js'

export function configuration(id,mode,env=process.env){
 const profile=models(env).find(c=>c.id===id)
 if(!profile||!['direct','team'].includes(mode))throw Error('Choose a configured local coding profile ID and direct or team mode.')
 return {config:profile,mode}
}

export async function evaluateBrief(b,profile,signal,ask){
 let calls=0,tokens=0
 const start=Date.now()
 const run={...b,profile,completion:'Unverified',runtime:'Incomplete',visualReview:'Incomplete',gate:'Blocked'}
 try{
  const brief=b.brief+'\nFunctional acceptance goals\n'+b.functional.join('\n')+'\nVisual acceptance goals\n'+b.visual.join('\n')
  const {files,trace}=await develop({...profile,brief,signal,ask,reserve:()=>calls++,account:n=>tokens+=n})
  const {report}=await reviewSource(files,null,trace,false,brief)
  const shape=report.source.structure.pages.map(p=>files[p]).flatMap(html=>[...html.matchAll(/<([a-z][a-z0-9-]*)\b/gi)].map(t=>t[1].toLowerCase()))
  run.result='Draft only'
  run.files=files
  run.report=report
  run.tagOrder=shape.length?hash(JSON.stringify(shape)):null
  run.inventory=Object.entries(files).map(([path,s])=>({path,bytes:Buffer.byteLength(s),sha256:hash(s)}))
 }catch(e){
  run.result=signal.aborted?'Interrupted':'Rejected'
  run.reason=signal.aborted?'Stopped':e.invalid?e.message:e.rate?'Provider busy':'Provider or verification unavailable'
 }
 return {...run,calls,tokens,elapsed:Date.now()-start}
}
export function summarize(items){
 return items.map(({id,report,files,tagOrder,...data})=>({
  id,...data,sourceDigest:report?.sha256,tagOrder,flags:report?.findings.length,coverage:report?.source.coverage,
  matchingTagSequences:items.filter(x=>x.id!==id&&tagOrder&&tagOrder===x.tagOrder).map(x=>x.id)
 }))
}

async function main(){
 const [id,mode,...args]=process.argv.slice(2)
 const profile=configuration(id,mode)
 const screenshots=args.includes('--screenshots')
 const chosen=args.filter(x=>x!=='--screenshots')
 const subset=chosen.length?briefs.filter(b=>chosen.includes(b.id)):briefs
 if(!subset.length||chosen.some(name=>!briefs.some(b=>b.id===name)))throw Error('Choose a known brief or omit filtering.')
 const out=join('releases','local-coding-'+randomUUID())
 mkdirSync(out,{recursive:true})
 console.log(out,'· maximum local requests',subset.length*limits[mode])
 const controller=new AbortController()
 process.once('SIGINT',()=>controller.abort())
 const items=[]
 for(const b of subset){
  if(controller.signal.aborted)break
  const item=await evaluateBrief(b,profile,controller.signal)
  items.push(item)
  const save=()=>writeFileSync(join(out,b.id+'.json'),JSON.stringify(item,null,2))
  save()
  const page=item.report?.source.structure.pages[0]
  if(screenshots&&page&&!controller.signal.aborted){
   try{
    const {evidence}=await withBrowser(browser=>capture(browser,item.files,page,join(out,b.id)))
    item.projection=evidence
   }catch{item.projection={error:'Projection unavailable'}}
   save()
  }
  writeFileSync(join(out,'summary.json'),JSON.stringify(summarize(items),null,2))
  console.log(item.id,item.result,'·',item.calls,'calls ·',item.elapsed,'ms')
 }
 if(items.length!==subset.length||items.some(item=>item.result!=='Draft only'||screenshots&&!item.projection?.views))process.exitCode=1
}
if(process.argv[1]===fileURLToPath(import.meta.url))await main().catch(e=>{console.error(e.message);process.exitCode=1})
