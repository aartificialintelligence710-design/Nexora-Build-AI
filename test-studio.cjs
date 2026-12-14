// Provision a disposable, already-registered operator for integration tests.
// This file is never imported by the application.
const {mkdtempSync,readFileSync,rmSync}=require('node:fs')
const {join}=require('node:path')
const {tmpdir}=require('node:os')
const {DatabaseSync}=require('node:sqlite')
const {scryptSync,randomBytes}=require('node:crypto')
const {spawn}=require('node:child_process')
const {once}=require('node:events')
module.exports=function testStudio(PORT,credentials,ADMIN_TOTP_SECRET=''){
 const NEXORA_DESK_WINDOWS='0'
 const dir=mkdtempSync(join(tmpdir(),'nexora-operator-'))
 const DB=join(dir,'fixture.db')
 const db=new DatabaseSync(DB)
 db.exec(readFileSync('schema.sql','utf8'))
 const salt=randomBytes(16).toString('hex')
 db.prepare('INSERT INTO users(email,salt,digest) VALUES(?,?,?)').run(credentials.email,salt,scryptSync(credentials.password,salt,64).toString('hex'))
 db.close()
 const cp=spawn(process.execPath,['server.js'],{windowsHide:true,env:{...process.env,NEXORA_VERIFY_TOKEN:'',NEXORA_VERIFY_RELAY:'',NEXORA_DESK_WINDOWS,PORT,DB,ADMIN_ID:'1',ADMIN_TOTP_SECRET,QA_IMAGE:'',LOCAL_MODEL:'',OLLAMA_MODEL:'',STRIPE_TEST_SECRET:'',NEXORA_GHSA:'0',NEXORA_VAULT_KEY:randomBytes(32).toString('hex'),NEXORA_KEY_DIR:dir}})
 return {cp,DB,async stop(){
 if(cp.exitCode===null&&cp.signalCode===null){const done=once(cp,'exit');cp.kill();await done}
 rmSync(dir,{recursive:true,force:true})
 }}
}
