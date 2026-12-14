// Only the first-party kernel is loaded, never an exported server or edited source.
import {openDesk} from './desk-runtime.js'
import {exerciseDesk} from './desk-qa.js'
import {createRequire} from 'node:module'
import {createHash} from 'node:crypto'
let source=''
process.stdin.setEncoding('utf8')
for await(const chunk of process.stdin){
 source+=chunk
 if(source.length>16000)throw Error()
}
const {spec}=JSON.parse(source)
const digest=createHash('sha256').update(JSON.stringify(spec)).digest('hex')
try{
 const cases=await exerciseDesk(createRequire(import.meta.url),openDesk,spec)
 process.stdout.write(JSON.stringify({digest,cases}))
}catch{
 process.stdout.write(JSON.stringify({digest,failed:true}))
}
