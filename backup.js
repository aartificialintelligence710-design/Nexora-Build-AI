import {DatabaseSync,backup} from 'node:sqlite'
import {existsSync,copyFileSync,constants} from 'node:fs'
const [action,path]=process.argv.slice(2),live=process.env.DB||'studio.db'
if(!path||!['save','restore'].includes(action))throw Error('Use node backup.js save|restore filename')
const save=action==='save'
const db=new DatabaseSync(save?live:path,{readOnly:true})
if(db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok'||db.prepare('PRAGMA user_version').get().user_version!==1)throw Error('Invalid backup')
db.prepare('SELECT id,email FROM users').get()
if(save){
 if(existsSync(path))throw Error('Choose a new file')
 await backup(db,path)
}else{
 copyFileSync(path,live,constants.COPYFILE_EXCL)
 const restored=new DatabaseSync(live)
 restored.exec('DELETE FROM sessions')
 if(restored.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='recovery'").get())restored.exec('DELETE FROM recovery')
 restored.close()
}
db.close()
console.log('Backup operation finished')
