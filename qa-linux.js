// Explicit operator command for a disposable Linux worker. Never execute user source.
import {build} from './engine.js'
import {patch} from './review.js'
import {sandbox,command,options} from './sandbox.js'
import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
const image=process.env.QA_IMAGE
if(process.platform!=='linux'||!image){
 console.error('Incomplete · requires Linux, a disposable local Docker daemon and QA_IMAGE pinned to a preloaded Node 24 image.')
 process.exitCode=2
}else{
 for(const kind of ['Tasks','Records']){
 const design={name:'QA',brief:'Inventory',copy:{fields:[{label:'Item',type:'text'},{label:'Quantity',type:'number'}]}}
 const files=patch(build(design.name,design.brief,kind,design.copy))
 const status=await sandbox(files,kind,image,design)
 console.log(kind,status)
 assert.equal(status,'Passed')
 }
 const name='nexora-'+randomUUID()
 const args=options(image,name)
 // This fixed operator fixture has no input or project files. A running container must time out.
 args[args.length-1]='setInterval(()=>{}, 1000)'
 let observed=false
 try{
 const interrupted=command(args,'',6000).then(()=>false,e=>e.message==='Interrupted · deadline')
 for(let n=0;n<10;n++){
 await new Promise(done=>setTimeout(done,250))
 const ps=await command(['ps','-q','--filter','name=^/'+name+'$'])
 if(ps.code===0&&ps.output.trim()){observed=true;break}
 }
 assert.equal(await interrupted,true,'The explicit deadline was not observed')
 assert.ok(observed,'No running container observed')
 }finally{
 await command(['rm','-f',name])
 const result=await command(['ps','-aq','--filter','name=^/'+name+'$'])
 assert.equal(result.code,0)
 assert.equal(result.output.trim(),'')
 }
 console.log('PASS deadline and cleanup')
}
