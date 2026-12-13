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
import {migrateLegacy,historical} from './legacy.js'
import {inspect} from './engine.js'
import {readFileSync,writeFileSync} from 'node:fs'

test('legacy enrollment is one-time, preserves original evidence and rejects later downgrades',()=>{
 const db=new DatabaseSync(':memory:')
 db.exec(readFileSync('schema.sql','utf8'))
 db.exec("INSERT INTO users(id) VALUES(1);INSERT INTO projects VALUES('old',1,'Test','Website')")
 const files={'index.html':'original'}
 const add=db.prepare('INSERT INTO versions VALUES(?,?,?,?,?)')
 const row=v=>db.prepare('SELECT * FROM versions WHERE v=?').get(v)
 const initial=inspect(files,'Website')
 const insert=v=>add.run('old',v,'brief',JSON.stringify(files),JSON.stringify(initial))
 insert(1)
 assert.ok(historical(db,row(1)))
 initial.tool='Guard 0.2 / Node v24.24.0'
 insert(2)
 migrateLegacy(db)
 assert.ok(historical(db,row(1)))
 assert.ok(historical(db,row(2)))
 insert(3)
 migrateLegacy(db)
 assert.equal(historical(db,row(3)),false)
 db.exec("UPDATE versions SET brief='changed' WHERE v=2")
 assert.equal(historical(db,row(2)),false)
 db.close()
})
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
test('offline ZIP and Passport verification rejects edited exports',async t=>{
 const cwd=mkdtempSync(join(tmpdir(),'nexora-passport-'))
 t.after(()=>rmSync(cwd,{recursive:true,force:true}))
 const files={'demo.txt':'sample'}
 const key=signingKey(true)
 const {report}=await pipeline(files,'Import',false)
 writeFileSync(join(cwd,'trusted.pem'),publicKey(key))
 writeFileSync(join(cwd,'report.json'),JSON.stringify(seal({...report,project:'abc',version:1},key)))
 const check=()=>spawnSync(process.execPath,[resolve('verify-passport.js'),'report.json','source.zip','trusted.pem'],{cwd}).status
 writeFileSync(join(cwd,'source.zip'),zip(files))
 assert.equal(check(),0)
 writeFileSync(join(cwd,'source.zip'),zip({'demo.txt':'edited'}))
 assert.equal(check(),1)
})
test('disposable backup restore checks signatures, preserves projects, refuses overwrite and revokes sessions',async t=>{
 const cwd=mkdtempSync(join(tmpdir(),'nexora-recovery-'))
 t.after(()=>rmSync(cwd,{recursive:true,force:true}))
 const source=new DatabaseSync(join(cwd,'first.db'))
 source.exec(readFileSync('schema.sql','utf8'))
 source.exec("INSERT INTO users(id,email) VALUES(1,'test@example.invalid');INSERT INTO sessions VALUES('test',1,1234);INSERT INTO projects VALUES('project',1,'Test','Website')")
 const files={'index.html':'test'}
 const {report}=await pipeline(files,'Import',false)
 const key=signingKey(true)
 source.prepare('INSERT INTO versions VALUES(?,?,?,?,?)').run('project',1,'test',JSON.stringify(files),JSON.stringify(seal({...report,project:'project',version:1},key)))
 source.close()
 const backup=(DB,action)=>spawnSync(process.execPath,[resolve('backup.js'),action,'copy.bak'],{cwd,env:{DB,NEXORA_KEY_DIR:cwd}})
 assert.equal(backup('first.db','save').status,0)
 assert.notEqual(backup('second.db','restore').status,0)
 writeFileSync(join(cwd,'passport.pem'),key.export({format:'pem',type:'pkcs8'}))
 assert.equal(backup('second.db','restore').status,0)
 assert.notEqual(backup('second.db','restore').status,0)
 const restored=new DatabaseSync(join(cwd,'second.db'))
 assert.equal(restored.prepare('SELECT id FROM projects').get().id,'project')
 assert.equal(restored.prepare('SELECT files FROM versions').get().files,JSON.stringify(files))
 assert.equal(restored.prepare('SELECT COUNT(*) AS n FROM sessions').get().n,0)
 restored.close()
 const tampered=new DatabaseSync(join(cwd,'copy.bak'))
 tampered.exec("UPDATE versions SET report=json_remove(report,'$.signature')")
 tampered.close()
 assert.notEqual(backup('third.db','restore').status,0)
})
