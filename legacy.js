import {hash} from './engine.js'

// Only historical formats may be enrolled, once per database, before the first new write.
const fingerprint=row=>hash(JSON.stringify([row.project,row.v,row.brief,row.files,row.report]))
function oldFormat(row){
 try{
 const report=JSON.parse(row.report)
 return !['issuer','signature','export','timings'].some(k=>Object.hasOwn(report,k))&&
 /^(Guard 0\.2 \/ Node |Guard text rules 0\.1 \/ Node |Guard unavailable$)/.test(report.tool)&&
 report.gate==='Blocked'&&report.sha256===hash(JSON.stringify(JSON.parse(row.files)))
 }catch{return false}
}
export function migrateLegacy(db){
 if(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='legacy_versions'").get())return
 db.exec('BEGIN IMMEDIATE')
 try{
 db.exec('CREATE TABLE legacy_versions(project TEXT,v INTEGER,digest TEXT NOT NULL,PRIMARY KEY(project,v),FOREIGN KEY(project,v) REFERENCES versions(project,v) ON DELETE CASCADE)')
 const add=db.prepare('INSERT INTO legacy_versions VALUES(?,?,?)')
 for(const row of db.prepare('SELECT * FROM versions').iterate()){
 if(oldFormat(row))add.run(row.project,row.v,fingerprint(row))
 }
 db.exec('COMMIT')
 }catch(e){db.exec('ROLLBACK');throw e}
}
export function historical(db,row){
 if(!oldFormat(row))return false
 if(!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='legacy_versions'").get())return true
 return db.prepare('SELECT digest FROM legacy_versions WHERE project=? AND v=?').get(row.project,row.v)?.digest===fingerprint(row)
}
