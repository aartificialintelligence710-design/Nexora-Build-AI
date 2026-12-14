import {randomBytes,createHash} from 'node:crypto'
const digest=value=>createHash('sha256').update(value).digest('hex')
const fail=(message,status=400)=>{throw {message,status}}

// An operator can provision an HTTPS relay with this narrow payload. Clients
// control neither destination nor credentials. No transport is enabled by default.
export function relay(env=process.env,transport=fetch){
 const url=env.NEXORA_VERIFY_RELAY,key=env.NEXORA_VERIFY_TOKEN
 if(!url&&!key)return null
 const target=new URL(url)
 if(target.protocol!=='https:'||target.username||target.password||target.hash||target.search||!key||!/^[!-~]{32,512}$/.test(key))throw Error('Invalid verification relay')
 return async(to,code)=>{
  const res=await transport(target,{method:'POST',headers:{authorization:'Bearer '+key,'content-type':'application/json'},body:JSON.stringify({to,code,ttlSeconds:600}),redirect:'error',signal:AbortSignal.timeout(8000)})
  await res.body?.cancel()
  if(!res.ok)throw Error('Delivery unavailable')
 }
}
export function verification(db,deliver,now=Date.now){
 const one=(sql,...args)=>db.prepare(sql).get(...args)
 const run=(sql,...args)=>db.prepare(sql).run(...args)
 function address(owner,session){
  const row=one('SELECT email FROM users u JOIN sessions s ON s.owner=u.id WHERE u.id=? AND s.token=? AND s.expires>?',owner,session,now())
  if(!row)fail('Sign in again',401)
  return row.email
 }
 function state(owner,session){
  const email=address(owner,session)
  const verified=!!one('SELECT 1 FROM verified_addresses WHERE owner=? AND email=?',owner,email)
  const pending=!!one('SELECT 1 FROM challenges WHERE owner=? AND email=? AND session=? AND expires>? AND tries>0 AND ready=1',owner,email,session,now())
  return {enabled:!!deliver,verified,pending}
 }
 async function issue(owner,session){
  if(!deliver)fail('Email delivery unavailable',503)
  const email=address(owner,session)
  if(!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,63}$/i.test(email))fail('Address format unavailable for delivery')
  if(state(owner,session).verified)fail('Already verified',409)
  const time=now()
  run('DELETE FROM mail_requests WHERE sent<=?',time-3600000)
  if(one('SELECT 1 FROM mail_requests WHERE owner=? AND sent>?',owner,time-60000)||
    one('SELECT count(*) n FROM mail_requests WHERE owner=?',owner).n>=3||
    one('SELECT count(*) n FROM mail_requests').n>=30)fail('Verification request limit reached',429)
  run('INSERT INTO mail_requests VALUES(?,?)',owner,time)
  const code=randomBytes(18).toString('base64url')
  const hash=digest(code)
  run('INSERT OR REPLACE INTO challenges VALUES(?,?,?,?,?,5,0)',owner,email,session,hash,time+600000)
  try{await deliver(email,code)}
  catch{
   run('DELETE FROM challenges WHERE owner=? AND digest=?',owner,hash)
   fail('Email delivery unavailable',503)
  }
  if(address(owner,session)!==email||!run('UPDATE challenges SET ready=1 WHERE owner=? AND digest=? AND expires>?',owner,hash,now()).changes)fail('Request expired',409)
  return state(owner,session)
 }
 function confirm(owner,session,code){
  const email=address(owner,session)
  const value=typeof code==='string'&&code.length===24?code:''
  db.exec('BEGIN IMMEDIATE')
  let accepted
  try{
   const time=now()
   accepted=run('DELETE FROM challenges WHERE owner=? AND session=? AND email=? AND digest=? AND tries>0 AND expires>? AND ready=1',owner,session,email,digest(value),time).changes
   if(accepted)run('INSERT OR REPLACE INTO verified_addresses VALUES(?,?,?)',owner,email,time)
   else run('UPDATE challenges SET tries=tries-1 WHERE owner=? AND session=? AND tries>0 AND ready=1',owner,session)
   db.exec('COMMIT')
  }catch(e){db.exec('ROLLBACK');throw e}
  if(!accepted)fail('Invalid or expired verification code',403)
  return state(owner,session)
 }
 return {issue,confirm,state}
}
