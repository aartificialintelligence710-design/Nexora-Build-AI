// Offline exact-version only. No package names leave the process.
import {createHash} from 'node:crypto'
export function matchAdvisories(files,source){
 const dependencies=[],findings=[]
 const add=(name,version,file)=>{
 if(dependencies.length>=400)throw Error('inventory limit')
 if(/^(?:@[\w.-]+\/)?[\w.-]{1,100}$/.test(name)&&typeof version==='string'&&/^\d+\.\d+\.\d+(?:-[\w.-]+)?$/.test(version)){
 dependencies.push({name,range:version,file,field:'locked'})
 }
 }
 for(const [file,text] of Object.entries(files)){
 if(!/(^|\/)package-lock\.json$/i.test(file))continue
 const {packages}=JSON.parse(text)
 if(!packages||typeof packages!=='object'||Array.isArray(packages))throw Error('Unsupported lockfile')
 for(const [path,pkg] of Object.entries(packages)){
 if(path.includes('node_modules/'))add(pkg.name||path.split('node_modules/').at(-1),pkg.version,file)
 }
 }
 const result={dependencies,findings,status:'Incomplete'}
 if(!source||!dependencies.length)return result
 const records=JSON.parse(source)
 if(!Array.isArray(records)||records.length>2000)throw Error()
 const index=new Map()
 for(const record of records){
 if(record.withdrawn||!/^GHSA-[a-z0-9-]{14}$/i.test(record.id))continue
 for(const affected of record.affected||[]){
 if(affected.package?.ecosystem!=='npm'||!Array.isArray(affected.versions))continue
 for(const version of affected.versions){
 const k=affected.package.name+'@'+version
 if(!index.has(k))index.set(k,new Set())
 index.get(k).add(record.id)
 }
 }
 }
 if(!index.size)return result
 for(const pkg of dependencies){
 for(const id of index.get(pkg.name+'@'+pkg.range)||[]){
 if(findings.length>=60)throw Error('finding limit')
 findings.push({file:pkg.file,line:1,title:'Advisory match '+id+' · '+pkg.name+'@'+pkg.range,
 impact:'An installed version is listed in the supplied advisory. Confirm exposure and severity.',
 fix:'Review https://github.com/advisories/'+id+' and update the lockfile in an isolated environment.',
 severity:'Requires manual review',status:'Requires manual review'})
 }
 }
 result.status=findings.length?'Failed':'Passed'
 result.feed={sha256:createHash('sha256').update(source).digest('hex'),versions:index.size,attribution:'GitHub Advisory Database · CC BY 4.0 · https://github.com/github/advisory-database · exact version subset only'}
 return result
}
