import {randomUUID} from 'node:crypto'

// Journal only bounded orchestration metadata. Never store prompts, source,
// credentials or thrown error strings. A journal entry cannot trigger a retry.
export function runJournal(db){
 const pending=new Map()
 const update=(sql,...args)=>db.prepare(sql).run(...args)
 const reject=(message,status=400)=>{throw {message,status}}
 update("UPDATE build_runs SET state='Interrupted', finished=? WHERE state='Running'",Date.now())
 const get=(owner,id)=>db.prepare('SELECT id,kind,operation,state,started,finished,stage,completed,steps FROM build_runs WHERE owner=? AND id=?').get(owner,id)
 function start(owner,id=randomUUID(),kind,operation,controller){
  if(typeof id!=='string'||!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/.test(id))reject('Invalid build identifier')
  const key=owner+':'+id
  if(get(owner,id))reject('Build identifier already used',409)
  if(pending.size>=2||[...pending.values()].some(job=>job.owner===owner))reject('Build already active. Try again when it finishes.',429)
  update("INSERT INTO build_runs(owner,id,kind,operation,state,started) VALUES(?,?,?,?,'Running',?)",owner,id,kind,operation,Date.now())
  update('DELETE FROM build_runs WHERE owner=? AND rowid NOT IN (SELECT rowid FROM build_runs WHERE owner=? ORDER BY rowid DESC LIMIT 50)',owner,owner)
  pending.set(key,{owner,controller})
  const steps=[]
  return {id,step(name,ms){
   controller.signal.throwIfAborted()
   if(ms!==undefined)steps.push({name,ms})
   if(!update("UPDATE build_runs SET stage=?,completed=?,steps=? WHERE owner=? AND id=? AND state='Running'",name,steps.length,JSON.stringify(steps),owner,id).changes)throw Error('Build unavailable')
  },finish(state){
   update("UPDATE build_runs SET state=?,finished=? WHERE owner=? AND id=? AND state='Running'",state,Date.now(),owner,id)
  },release(){pending.delete(key)}}
 }
 function status(owner,id){
  const row=get(owner,id)
  if(!row)reject('Run unavailable',404)
  return {...row,steps:JSON.parse(row.steps)}
 }
 function cancel(owner,id){
  status(owner,id)
  const job=pending.get(owner+':'+id)
  if(!job)reject('Run already finished',409)
  job.controller.abort()
  return {requested:true}
 }
 function recent(owner){
  return db.prepare('SELECT kind,operation,state,stage,completed,started,finished FROM build_runs WHERE owner=? ORDER BY rowid DESC LIMIT 10').all(owner)
 }
 return {start,status,cancel,recent}
}
