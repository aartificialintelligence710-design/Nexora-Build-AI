// Independent acceptance contract for the trusted backend. No project text is executed.
export async function exerciseDesk(require,openDesk,spec){
 const assert=require('node:assert/strict')
 const app=openDesk(require,spec)
 const call=(token,action,args={})=>app.dispatch({action,...args},token)
 const refused=(token,action,args,status)=>assert.rejects(call(token,action,args),e=>e.status===status)
 const values=spec.fields.map(f=>({date:'2026-01-01',text:'Example',number:'4',email:'test@example.invalid'})[f.type])
 const checked=[]
 try{
  const passphrase=require('node:crypto').randomBytes(24).toString('hex')
  await refused('','list',{},401)
  const first={handle:'alpha',passphrase}
  const a=(await call('','register',first)).issued
  const b=(await call('','register',{handle:'bravo',passphrase})).issued
  await refused('','login',{...first,passphrase:passphrase+'x'},401)
  checked.push('Registration and rejected login')
  for(let i=0;i<values.length;i++){
   const invalid=values.slice()
   invalid[i]=({date:'2026-02-31',text:' ',number:'-1',email:'invalid'})[spec.fields[i].type]
   await refused(a,'add',{values:invalid},400)
  }
  await refused(a,'add',{values,owner:2},400)
  const {body:ref}=await call(a,'add',{values})
  checked.push('Typed input and owner assignment')
  assert.deepEqual((await call(b,'list')).body.rows,[])
  for(const [action,data] of Object.entries({history:{id:ref.id},move:{...ref,state:1},edit:{...ref,values},comment:{...ref,note:'other'},remove:ref})){
   await refused(b,action,data,404)
  }
  checked.push('Two-account read and mutation separation')
  await refused(a,'move',{...ref,state:2},400)
  const changed=(await call(a,'edit',{...ref,values})).body
  await refused(a,'remove',ref,409)
  let next=(await call(a,'comment',{...changed,note:'Reviewed'})).body
  for(let state=1;state<spec.stages.length;state++)next=(await call(a,'move',{...next,state})).body
  assert.equal((await call(a,'history',{id:ref.id})).body.length,spec.stages.length+2)
  checked.push('Transitions, child history and stale writes')
  await call(a,'logout')
  await refused(a,'list',{},401)
  const fresh=(await call('','login',first)).issued
  assert.deepEqual((await call(fresh,'list')).body.rows[0].values,values)
  await call(fresh,'remove',next)
  assert.deepEqual((await call(fresh,'list')).body.rows,[])
  checked.push('Session revocation, persistence and deletion')
  return checked
 }finally{app.close()}
}
