import {test} from 'node:test'
import assert from 'node:assert/strict'
import {stripeSandbox,redeem} from './billing.js'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
test('sandbox provider matches server order, money, reference, payment status and mode',async()=>{
 assert.throws(()=>stripeSandbox('invalid-live-secret'))
 let response
 const provider=stripeSandbox('sk_test_syntheticOnly123',async(url,options)=>{
 assert.ok(url.startsWith('https://api.stripe.com/v1/checkout/sessions'))
 assert.equal(options.redirect,'error')
 return Response.json(response)
 })
 response={id:'cs_test_123456789',livemode:false,url:'https://checkout.stripe.com/c/test'}
 const order={...await provider.create('Starter',1900,'http://127.0.0.1:3787'),cents:1900,owner:1,plan:'Starter'}
 const receipt={...response,client_reference_id:order.reference,status:'complete',mode:'payment',currency:'usd',payment_status:'paid',amount_total:1900}
 for(const update of [{livemode:true},{payment_status:'unpaid'},{amount_total:1},{currency:'eur'},{client_reference_id:'wrong'},{id:'cs_test_anotherid'}]){
 response={...receipt,...update}
 await assert.rejects(provider.verify(order))
 }
 response=receipt
 assert.equal(await provider.verify(order),true)
 const db=new DatabaseSync(':memory:')
 db.exec(readFileSync('schema.sql','utf8'))
 db.exec("INSERT INTO users(id) VALUES(1)")
 db.prepare('INSERT INTO orders(id,owner,plan,cents,reference) VALUES(?,?,?,?,?)').run(order.id,1,order.plan,order.cents,order.reference)
 assert.throws(()=>redeem(db,{...order,owner:2}))
 redeem(db,order,1000)
 assert.throws(()=>redeem(db,order))
 assert.equal(db.prepare('SELECT COUNT(*) AS n FROM ledger').get().n,1)
 assert.equal(db.prepare('SELECT expires FROM orders').get().expires,1000+30*86400000)
 db.close()
})
