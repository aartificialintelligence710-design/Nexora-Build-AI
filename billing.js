// One non-renewing 30-day test entitlement. Never accepts live keys or sessions.
import {randomUUID} from 'node:crypto'
const invalid=()=>{throw {status:409,message:'No matching completed sandbox checkout. Check your payment status and try again.'}}
const testId=id=>typeof id==='string'&&/^cs_test_[A-Za-z0-9]{8,220}$/.test(id)
export function stripeSandbox(key,transport=fetch){
 if(!/^sk_test_[a-zA-Z0-9]{12,}$/.test(key||''))throw Error('A Stripe test secret is required')
 const request=async (id,body)=>{
 const res=await transport('https://api.stripe.com/v1/checkout/sessions'+(id?'/'+id:''),{
 method:body?'POST':'GET',headers:{Authorization:'Bearer '+key},redirect:'error',signal:AbortSignal.timeout(12000),body})
 if(!res.ok)throw {status:503,message:'Test checkout unavailable'}
 const data=await res.json()
 if(data.livemode!==false||!testId(data.id))invalid()
 return data
 }
 return {
 async create(plan,cents,origin){
 const reference=randomUUID()
 const form=new URLSearchParams({mode:'payment',client_reference_id:reference,
 'line_items[0][price_data][currency]':'usd','line_items[0][price_data][product_data][name]':'Nexora '+plan+' (30 days, test)',
 'line_items[0][price_data][unit_amount]':String(cents),'line_items[0][quantity]':'1',
 success_url:origin+'/#account',cancel_url:origin+'/#account'})
 const data=await request('',form)
 if(typeof data.url!=='string'||!data.url.startsWith('https://checkout.stripe.com/'))invalid()
 return {reference,id:data.id,url:data.url}
 },
 async verify(order){
 if(!testId(order.id))invalid()
 const data=await request(order.id)
 if(data.id!==order.id||data.client_reference_id!==order.reference||data.status!=='complete'||data.mode!=='payment'||data.currency!=='usd'||data.payment_status!=='paid'||data.amount_total!==order.cents)invalid()
 return true
 }
 }
}
export function redeem(db,order,now=Date.now()){
 db.exec('BEGIN IMMEDIATE')
 try{
 const expires=now+30*86400000
 if(!db.prepare("UPDATE orders SET state='verified',expires=? WHERE owner=? AND id=? AND state='pending'").run(expires,order.owner,order.id).changes)invalid()
 db.prepare("UPDATE orders SET state='ended' WHERE owner=? AND id<>? AND state='verified'").run(order.owner,order.id)
 db.prepare('INSERT INTO ledger(owner,plan,created) VALUES(?,?,?)').run(order.owner,order.plan,new Date(now).toISOString())
 db.exec('COMMIT')
 }catch(e){db.exec('ROLLBACK');throw e}
}
