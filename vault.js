import {randomBytes,createCipheriv,createDecipheriv} from 'node:crypto'

export const providers=['OpenAI','Gemini','Claude','OpenRouter']
export const enabled=(secret=process.env.NEXORA_VAULT_KEY)=>/^[a-f0-9]{64}$/i.test(secret||'')
export function lock(value,context,secret=process.env.NEXORA_VAULT_KEY){
 if(!enabled(secret))throw Error('Vault unavailable')
 const iv=randomBytes(12)
 const cipher=createCipheriv('aes-256-gcm',Buffer.from(secret,'hex'),iv)
 cipher.setAAD(Buffer.from(context))
 const ciphertext=Buffer.concat([cipher.update(value,'utf8'),cipher.final()])
 return Buffer.concat([iv,cipher.getAuthTag(),ciphertext]).toString('base64')
}
export function unlock(blob,context,secret=process.env.NEXORA_VAULT_KEY){
 if(!enabled(secret))throw Error('Vault unavailable')
 const bytes=Buffer.from(blob,'base64')
 const decipher=createDecipheriv('aes-256-gcm',Buffer.from(secret,'hex'),bytes.subarray(0,12))
 decipher.setAAD(Buffer.from(context))
 decipher.setAuthTag(bytes.subarray(12,28))
 return Buffer.concat([decipher.update(bytes.subarray(28)),decipher.final()]).toString('utf8')
}
