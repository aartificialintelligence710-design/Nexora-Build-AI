import test from 'node:test'
import assert from 'node:assert/strict'
import {signingKey,publicKey,seal,authentic} from './evidence.js'
import {safeFile,uniquePaths} from './paths.js'
import {zip} from './zip.js'
import {unpack} from './archive.js'
import {pipeline} from './pipeline.js'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {resolve,join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'

test('nested source remains inert, inventory and independent accessibility evidence',async()=>{
 const files={'src/index.html':'<img src="a">','src/package.json':JSON.stringify({scripts:{install:'never executed'},devDependencies:{example:'1.0.0'}})}
 assert.deepEqual(unpack(zip({'src/':'',...files})),files)
 for(const name of ['src/../hello.js','prn/a.js','a/con.txt','src\\a.js','C:/test.html','dir//a.txt','a/b/c/d/e/f/g.md']){
 assert.equal(safeFile(name),false)
 assert.throws(()=>unpack(zip({[name]:'hello'})))
 }
 assert.equal(uniquePaths(['a.js','A.JS/test.js']),false)
 const {report}=await pipeline(files,'Import',false)
 assert.equal(report.dependencies[0].name,'example')
 assert.ok(report.findings.some(x=>x.title==='Install hook declared'))
 assert.ok(report.tests.some(t=>t.name.includes('alt attributes')&&t.status==='Failed'))
 assert.equal(report.tests.find(t=>t.name==='Dependency audit').status,'Incomplete')
 const key=signingKey(true),issuer=publicKey(key)
 const passport=seal({...report,project:'test',version:2},key)
 const valid=(p=passport,f=files,k=issuer,v=2)=>authentic(p,f,k,'test',v)
 assert.ok(valid())
 assert.ok(!valid({...passport,gate:'Approved'}))
 assert.ok(!valid(passport,{}))
 assert.ok(!valid(passport,files,publicKey(signingKey(true))))
 assert.ok(!valid(passport,files,issuer,3))
})
test('disposable backup restore preserves projects, refuses overwrite and revokes sessions',t=>{
 const cwd=mkdtempSync(join(tmpdir(),'nexora-recovery-'))
 t.after(()=>rmSync(cwd,{recursive:true,force:true}))
 const source=new DatabaseSync(join(cwd,'first.db'))
 source.exec(readFileSync('schema.sql','utf8'))
 source.exec("INSERT INTO users(id,email) VALUES(1,'test@example.invalid');INSERT INTO sessions VALUES('test',1,1234);INSERT INTO projects VALUES('project',1,'Test','Website')")
 source.close()
 const backup=(DB,action)=>spawnSync(process.execPath,[resolve('backup.js'),action,'copy.bak'],{cwd,env:{DB}})
 assert.equal(backup('first.db','save').status,0)
 assert.equal(backup('second.db','restore').status,0)
 assert.notEqual(backup('second.db','restore').status,0)
 const restored=new DatabaseSync(join(cwd,'second.db'))
 assert.equal(restored.prepare('SELECT id FROM projects').get().id,'project')
 assert.equal(restored.prepare('SELECT COUNT(*) AS n FROM sessions').get().n,0)
 restored.close()
})
