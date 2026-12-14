import {authentic} from './evidence.js'

// Local-only integrity monitoring. No source evaluation, URL fetch or external notifications.
export function monitor(db,issuer,event,assess=()=>null){
 const due=db.prepare('SELECT w.project,p.owner FROM watches w JOIN projects p ON p.id=w.project WHERE due<=? ORDER BY due LIMIT 1')
 const latest=db.prepare('SELECT v,files,report FROM versions WHERE project=? ORDER BY v DESC LIMIT 1')
 const set=db.prepare('UPDATE watches SET checked=?,version=?,result=?,due=? WHERE project=?')
 const get=db.prepare('SELECT checked,version,result,due FROM watches WHERE project=?')
 const start=db.prepare('INSERT OR IGNORE INTO watches(project,due) VALUES(?,0)')
 const stop=db.prepare('DELETE FROM watches WHERE project=?')
 const tick=(now=Date.now())=>{
 const watch=due.get(now)
 if(!watch)return
 const {project,owner}=watch
 const row=latest.get(project)
 let result='Evidence unavailable'
 try{
 const report=JSON.parse(row.report)
 if(!authentic(report,JSON.parse(row.files),issuer,project,row.v))result='Unsigned or mismatched evidence'
 else if(report.tool==='Guard unavailable'||!report.originalHash)result='Review incomplete'
 else {
 const reason=assess(report)
 if(reason)result='Signature verified · recheck required · '+reason
 else if(report.findings.length||report.tests.some(t=>t.status==='Failed'))result='Signature verified · inspect flagged evidence'
 else result='Signature verified · production blocked'
 }
 }catch{}
 const previous=get.get(project)
 set.run(now,row?.v??null,result,now+3600000,project)
 if(previous.result!==result||previous.version!==row?.v)event(owner,'integrity / '+project.slice(0,8)+' / '+result)
 return result
 }
 return {tick,status:project=>get.get(project)||null,
 configure(project,on){if(on)start.run(project);else stop.run(project)},
 schedule(interval=30000){
 const timer=setInterval(()=>{
 try{tick()}catch{console.error('Integrity check interrupted')}
 },interval)
 timer.unref()
 return ()=>clearInterval(timer)
 }}
}
