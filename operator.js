import {createHmac,randomBytes,createHash,timingSafeEqual} from 'node:crypto'
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
function encode(bytes){
 const bits=[...bytes].map(n=>n.toString(2).padStart(8,'0')).join('')
 return bits.match(/.{5}/g).map(s=>alphabet[parseInt(s,2)]).join('')
}
function decode(secret){
 if(typeof secret!=='string'||!(/^[A-Z2-7]{32}$/).test(secret))throw Error('Invalid operator secret')
 const bits=[...secret].map(x=>alphabet.indexOf(x).toString(2).padStart(5,'0')).join('')
 return Buffer.from(bits.match(/.{8}/g).map(x=>parseInt(x,2)))
}
export const setupSecret=()=>encode(randomBytes(20))
export function totp(secret,counter){
 const time=Buffer.alloc(8)
 time.writeBigUInt64BE(BigInt(counter))
 const mac=createHmac('sha1',decode(secret)).update(time).digest()
 const n=mac.readUInt32BE(mac[mac.length-1]&15)&0x7fffffff
 return String(n%1000000).padStart(6,'0')
}
export function operatorProof(db,secret,operator){
 if(!secret||!operator)return null
 const keyId=createHash('sha256').update(decode(secret)).digest('hex')
 const grant=db.prepare('INSERT OR REPLACE INTO operator_grants(session,expires,key_id) VALUES(?,?,?)')
 const allowed=db.prepare('SELECT 1 FROM operator_grants WHERE session=? AND expires>? AND key_id=?')
 const consume=db.prepare('INSERT INTO operator_counters(key_id,counter) VALUES(?,?) ON CONFLICT(key_id) DO UPDATE SET counter=excluded.counter WHERE operator_counters.counter<excluded.counter')
 const session=db.prepare('SELECT 1 FROM sessions WHERE token=? AND owner=? AND expires>?')
 return {
 active(token,now=Date.now()){return !!allowed.get(token,now,keyId)&&!!session.get(token,operator,now)},
 confirm(token,code,now=Date.now()){
 if(!session.get(token,operator,now)||typeof code!=='string'||!/^\d{6}$/.test(code))return false
 const counter=Math.floor(now/30000)
 for(const n of [counter,counter-1]){
 if(n<0||!timingSafeEqual(Buffer.from(code),Buffer.from(totp(secret,n))))continue
 db.exec('BEGIN IMMEDIATE')
 try{
 const accepted=consume.run(keyId,n).changes===1
 if(accepted)grant.run(token,now+600000,keyId)
 db.exec('COMMIT')
 return accepted
 }catch(e){db.exec('ROLLBACK');throw e}
 }
 return false
 }
 }
}
