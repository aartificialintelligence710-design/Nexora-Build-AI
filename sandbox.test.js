import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {Script} from 'node:vm'
import {build} from './engine.js'
import {patch} from './review.js'
import {sandbox,command} from './sandbox.js'

const image='node@sha256:'+'1'.repeat(64)
const design={name:'Test',brief:'List',copy:{}}
const files=patch(build('Test','List','Tasks'))
test('operator fixture is syntactically valid with explicit kernel checks',async()=>{
 const {options}=await import('./sandbox.js')
 const source=options(image,'test').at(-1)
 new Script(source)
 for(const control of ['CapEff','NoNewPrivs','memory.max','memory.swap.max','cpu.max','pids.max','mountinfo','statfsSync'])assert.ok(source.includes(control))
})
test('deadline, output limit and missing executable interrupt real child processes',async()=>{
 for(const [code,ms] of [['setInterval(()=>{},1000)',50],['process.stdout.write("a".repeat(2000))',3000]]){
 await assert.rejects(command([],'',ms,(_,args,opts)=>spawn(process.execPath,['-e',code],opts)),ms===50?/Interrupted · deadline/:/Interrupted · output/)
 }
 await assert.rejects(command([],'',2000,(_,args,opts)=>spawn('missing-nexora-test-command',[],opts)),/unavailable/)
})
test('Docker protocol rejects modified input, interrupted, failed or uncleared jobs',async()=>{
 let calls=[]
 const runner=async args=>{calls.push(args);return {code:0,output:args[0]==='run'?'fixture-ok':''}}
 assert.equal(await sandbox(files,'Import',image,design,runner),'Incomplete')
 assert.equal(await sandbox({...files,'start.cjs':'changed'},'Tasks',image,design,runner),'Incomplete')
 assert.equal(calls.length,0)
 for(const [result,cleanup,status] of [[null,'','Incomplete'],[1,'','Failed'],[0,'still present','Incomplete'],[0,'','Passed']]){
 calls=[]
 const run=async args=>{
 const r=await runner(args)
 if(args[0]==='run'){if(result===null)throw Error('deadline');r.code=result}
 if(args[0]==='ps')r.output=cleanup
 return r
 }
 assert.equal(await sandbox(files,'Tasks',image,design,run),status)
 assert.equal(calls.at(-1)[0],'ps')
 if(result!==0)assert.equal(calls[1][0],'rm')
 }
})
