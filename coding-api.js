import {randomUUID} from 'node:crypto'
import {models,contracts,promptFor} from './coding-model.js'
import {reviewSource,develop,generationContext,limits} from './specialists.js'
import {validateSource,changes,invalid} from './changes.js'
import {hash} from './engine.js'
import {seal,authentic} from './evidence.js'
import {currentPolicy,bindReview,freshness} from './freshness.js'
import {enabled,unlock} from './vault.js'

export function codingOptions(profile){
 const choices=models()
 if(profile&&enabled()&&profile.budget>0&&profile.model!=='nexora-qwen'){
  const {provider,model}=profile
  choices.push({provider,model,id:provider+'/'+model,cloud:true})
 }
 return choices
}
export const codeActions=['sourceRequest','sourcePropose','sourceOpen','sourceDiscard','sourceAccept']
export function draftsFor(all,uid){
 return all('SELECT id,name,base,project,expires FROM source_drafts WHERE owner=? AND expires>? ORDER BY rowid DESC',uid,Date.now())
}
export async function codingAPI({db,one,run,all,uid,token,profile,admin,b,ac,journal,event,snapshot,key,issuer,str,fail,billing,currentPlan,periodKey,validate}){
 const action=b.action
 const session=()=>{
  if(ac.signal.aborted)fail('Cancelled',409)
  if(!one('SELECT 1 FROM sessions WHERE token=? AND owner=? AND expires>?',token,uid,Date.now()))fail('Session expired',401)
  if(!admin&&one("SELECT value FROM settings WHERE name='maintenance'")?.value==='on')fail('Maintenance active',503)
 }
 const limit=()=>{
  const plan=currentPlan(uid)
  if(one('SELECT count(*) n FROM projects WHERE owner=?',uid).n>=billing().plans[plan])fail('Project limit reached',409)
 }
 function source(id,base){
  const project=one('SELECT id,name,kind FROM projects WHERE id=? AND owner=?',str(id,40),uid)
  if(!project||project.kind==='Import')fail('Unavailable',404)
  if(one('SELECT max(v) v FROM versions WHERE project=?',project.id).v!==base||base>=100)fail('Project changed. Reopen the latest version.',409)
  return snapshot(project,base)
 }
 function scan(){
  const max=billing().tiers.find(t=>t.plan===currentPlan(uid)).scans
  if((one('SELECT scans FROM usage WHERE owner=? AND period=?',uid,periodKey)?.scans||0)>=max)fail('Monthly review limit reached',429)
  run('INSERT INTO usage(owner,period,scans) VALUES(?,?,1) ON CONFLICT(owner,period) DO UPDATE SET scans=scans+1',uid,periodKey)
 }
 run('DELETE FROM source_drafts WHERE expires<=?',Date.now())
 const get=()=>{
  const item=one('SELECT * FROM source_drafts WHERE owner=? AND id=?',uid,str(b.draft,36))
  if(!item)fail('Draft unavailable or expired',404)
  const files=JSON.parse(item.files),report=JSON.parse(item.report)
  if(!authentic(report,files,issuer,item.project,item.base+1)||report.draft!==item.id||report.expires!==item.expires||report.briefDigest!==hash(item.brief)||report.nameDigest!==hash(item.name))fail('Draft integrity check failed',409)
  const old=item.base?source(item.project,item.base):null
  if((old?.report.sha256||null)!==report.parent||report.ownerDigest!==hash(uid+':'+item.id))fail('Project changed',409)
  const {id,project,base,name,brief}=item
  return {id,project,base,name,brief,files,report,original:old?.files||{}}
 }
 if(action==='sourceOpen')return get()
 if(action==='sourceDiscard'){
  if(!run('DELETE FROM source_drafts WHERE owner=? AND id=?',uid,str(b.draft,36)).changes)fail('Draft unavailable',404)
  return {}
 }
 if(action==='sourceAccept'){
  const item=get()
  const {project,base,name,brief,files,report}=item
  if(b.digest!==report.sha256||b.confirm!==true)fail('Review the exact source before accepting it.',409)
  if(freshness(report,currentPolicy()))fail('Review environment changed. Request another review.',409)
  const removed=changes(item.original,files).filter(c=>c.action==='delete').map(c=>c.path).sort()
  if(removed.length&&JSON.stringify(removed)!==JSON.stringify(b.deleted))fail('Confirm each deletion before saving.',409)
  validateSource(files)
  // The full reviewed snapshot is already signed and pinned. No client-supplied source is accepted here.
  db.exec('BEGIN IMMEDIATE')
  try{
   session()
   if(base)source(project,base)
   else{limit();run("INSERT INTO projects VALUES(?,?,?,'Source')",project,uid,name)}
   if(!run('DELETE FROM source_drafts WHERE owner=? AND id=? AND expires>?',uid,item.id,Date.now()).changes)fail('Draft expired or consumed',409)
   run('INSERT INTO versions VALUES(?,?,?,?,?)',project,base+1,brief,JSON.stringify(files),JSON.stringify(report))
   event(uid,'accepted source / blocked')
   db.exec('COMMIT')
  }catch(e){db.exec('ROLLBACK');throw e}
  return {id:project,v:base+1}
 }
 const original=b.id?source(b.id,b.v):null
 const brief=str(b.brief,4000),project=original?.id||randomUUID(),base=original?.v||0,name=original?.name||str(b.name,70)
 const selected=b.selected??[],files=original?.files||{}
 const context=generationContext(brief,files,selected)
 if(action==='sourceRequest')return {prompt:promptFor('Software developer','draft',context),schema:contracts.draft,base,sha256:original?.report.sha256||null}
 if(!base)limit()
 if(draftsFor(all,uid).length>=5)fail('Review or discard a pending draft first.',409)
 const mode=b.mode
 if(typeof mode!=='string'||!Object.hasOwn(limits,mode))fail()
 const config=mode==='exchange'?null:codingOptions(profile).find(p=>p.id===b.model)
 if(mode!=='exchange'&&!config)fail('Choose a configured coding model. No template was substituted.',409)
 if(config?.cloud&&(b.consent!==config.id||b.maxCalls!==limits[mode]))fail('Confirm provider, files and maximum requests.',409)
 if(config?.cloud&&profile.budget-(one('SELECT requests FROM usage WHERE owner=? AND period=?',uid,periodKey)?.requests||0)<limits[mode])fail('Insufficient provider allowance for this request cap.',429)
 const job=journal.start(uid,b.job,'Source','sourcePropose',ac)
 try{
  const start=currentPolicy()
  scan()
  const reserve=()=>{
   session()
   if(base)source(project,base)
   if(!config?.cloud)return
   const fresh=one('SELECT * FROM profiles WHERE owner=?',uid)
   if(!fresh||fresh.provider!==config.provider||fresh.model!==config.model||fresh.sealed!==sealed)fail('Provider changed',409)
   if(!run('UPDATE usage SET requests=requests+1 WHERE owner=? AND period=? AND requests<?',uid,periodKey,fresh.budget).changes)fail('Provider request limit reached',429)
   event(uid,'source request / '+config.provider)
  }
  let sealed
  if(config?.cloud){
   sealed=one('SELECT sealed FROM profiles WHERE owner=?',uid).sealed
   config.key=unlock(sealed,JSON.stringify([uid,config.provider,config.model]))
  }
  const account=tokens=>run('UPDATE users SET tokens=tokens+? WHERE id=?',tokens,uid)
  const {files:next,trace}=await develop({mode,config,brief,base:files,selected,exchange:b.response,signal:ac.signal,step:job.step,reserve,account,visual:b.visual===true})
  validate(next)
  session()
  const stage='Guard and independent static checks'
  job.step(stage)
  const time=performance.now()
  const {report}=await reviewSource(next,original?.report,trace,false,brief)
  job.step(stage,Math.round(performance.now()-time))
  session()
  if(base)source(project,base)
  bindReview(report,start,currentPolicy())
  if(!report.policy)fail('Review policy changed or unavailable. Retry after checking setup.',409)
  const id=randomUUID(),expires=Date.now()+86400000
  const signed=seal({...report,project,version:base+1,parent:original?.report.sha256||null,draft:id,ownerDigest:hash(uid+':'+id),expires,briefDigest:hash(brief),nameDigest:hash(name)},key)
  if(Buffer.byteLength(JSON.stringify(signed))>900000)invalid('Review report exceeds the export limit.')
  run('INSERT INTO source_drafts VALUES(?,?,?,?,?,?,?,?,?)',id,uid,project,base,name,brief,JSON.stringify(next),JSON.stringify(signed),expires)
  event(uid,'source draft / '+mode)
  job.finish('Saved')
  return {id}
 }catch(e){
  job.finish(ac.signal.aborted?'Cancelled':'Failed')
  if(ac.signal.aborted)fail('Cancelled',409)
  if(e.status&&[400,401,403,404,409,422,429,503].includes(e.status))throw e
  if(e.invalid)fail('The coding model did not return valid files. No version saved.',422)
  fail('Source generation or verification unavailable. No version saved.',503)
 }finally{job.release()}
}
