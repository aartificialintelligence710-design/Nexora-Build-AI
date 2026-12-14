// Offline verification. The ZIP is read only, never extracted or executed.
import {readFileSync,statSync} from 'node:fs'
import {createPublicKey} from 'node:crypto'
import {authentic} from './evidence.js'
import {unpack} from './archive.js'
import {hash} from './engine.js'
import {freshness,currentPolicy} from './freshness.js'

const read=(path,max)=>{
 const info=statSync(path)
 if(!info.isFile()||info.size>max)throw Error('Unsupported file')
 return readFileSync(path)
}
try{
 const [reportFile,sourceFile,publicFile]=process.argv.slice(2)
 if(!publicFile)throw Error()
 const report=JSON.parse(read(reportFile,1000000))
 const issuer=createPublicKey(read(publicFile,1000)).export({format:'pem',type:'spki'})
 const archive=read(sourceFile,170000)
 if(report.export&&report.export.sha256!==hash(archive))throw Error()
 const files=unpack(archive,170000)
 if(!authentic(report,files,issuer,report.project,report.version))throw Error()
 console.log('Verified local signature and source digest for project',report.project,'version',report.version)
 console.log('Recorded deployment gate',report.gate,'at',report.verifiedAt)
 const reason=freshness(report,currentPolicy())
 console.log(reason?'Review required · '+reason:'Recorded review window ends '+new Date(report.policy.expires).toISOString())
 console.log('This does not rerun tests or authorize deployment.')
}catch{
 console.error('Cannot verify. Use node verify-passport.js passport.json project.zip trusted-public.pem')
 process.exitCode=1
}
