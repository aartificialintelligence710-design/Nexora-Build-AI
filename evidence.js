import {generateKeyPairSync,createPrivateKey,createPublicKey,sign,verify} from 'node:crypto'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {hash} from './engine.js'
import {join} from 'node:path'

export function signingKey(temporary){
 const dir=process.env.NEXORA_KEY_DIR||'private'
 const path=join(dir,'passport.pem')
 if(!temporary){
 try{return createPrivateKey(readFileSync(path))}catch(e){if(e.code!=='ENOENT')throw e}
 }
 const {privateKey}=generateKeyPairSync('ed25519')
 if(!temporary){
 mkdirSync(dir,{recursive:true})
 writeFileSync(path,privateKey.export({format:'pem',type:'pkcs8'}),{flag:'wx',mode:0o600})
 }
 return privateKey
}
export const publicKey=key=>createPublicKey(key).export({format:'pem',type:'spki'})
export function seal(report,key){
 const issuer=publicKey(key)
 const payload={...report,issuer}
 return {...payload,signature:sign(null,Buffer.from(JSON.stringify(payload)),key).toString('base64')}
}
export function authentic(report,files,issuer,project,version){
 try{
 const {signature,...payload}=report
 return report.project===project&&report.version===version&&report.issuer===issuer&&
 report.sha256===hash(JSON.stringify(files))&&verify(null,Buffer.from(JSON.stringify(payload)),issuer,Buffer.from(signature,'base64'))
 }catch{return false}
}
