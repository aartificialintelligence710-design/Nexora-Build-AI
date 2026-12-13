import {DatabaseSync,backup} from 'node:sqlite'
import {existsSync,readFileSync,openSync,closeSync} from 'node:fs'
import {createPrivateKey} from 'node:crypto'
import {join} from 'node:path'
import {publicKey,authentic} from './evidence.js'
import {historical} from './legacy.js'
const [action,path]=process.argv.slice(2),live=process.env.DB||'studio.db'
if(!path||!['save','restore'].includes(action))throw Error('Use node backup.js save|restore filename')
const save=action==='save'
const db=new DatabaseSync(save?live:path,{readOnly:true})
if(db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok'||db.prepare('PRAGMA user_version').get().user_version!==1)throw Error('Invalid backup')
db.prepare('SELECT id,email FROM users').get()
if(!save){
 let issuer
 for(const row of db.prepare('SELECT * FROM versions').iterate()){
 const report=JSON.parse(row.report)
 if(!report.signature){
 if(!historical(db,row))throw Error('Missing signature or changed legacy version')
 continue
 }
 issuer??=publicKey(createPrivateKey(readFileSync(join(process.env.NEXORA_KEY_DIR||'private','passport.pem'))))
 if(!authentic(report,JSON.parse(row.files),issuer,row.project,row.v))throw Error('Signed snapshot mismatch. Verify the original signing key and backup.')
 }
}
const destination=save?path:live
if(['','-wal','-shm','-journal'].some(suffix=>existsSync(destination+suffix)))throw Error('Choose a new destination without SQLite sidecars')
closeSync(openSync(destination,'wx',0o600))
await backup(db,destination)
if(save){
 console.log('Protect the signing key and vault key separately.')
}else{
 const restored=new DatabaseSync(live)
 restored.exec('PRAGMA foreign_keys=ON')
 restored.exec('DELETE FROM sessions')
 if(restored.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='recovery'").get())restored.exec('DELETE FROM recovery')
 restored.close()
}
db.close()
console.log('Backup operation finished')
