// Independent second pass, without the primary review or repair routines.
import {createHash} from 'node:crypto'
import {matchAdvisories} from './advisories.js'
import {readFileSync,statSync} from 'node:fs'
let input=''
process.stdin.setEncoding('utf8')
for await(const chunk of process.stdin){input+=chunk;if(input.length>180000)throw Error()}
const {files,changes=[]}=JSON.parse(input)
const tests=[],findings=[],dependencies=[]
const check=(name,status)=>tests.push({name,status})
// Independently check only claimed changes. A missing or ambiguous tag blocks acceptance.
if(changes.length){
 const source=files['index.html'].replace(/<!--[\s\S]*?-->/g,'')
 const header=source.split(/<\/head\s*>/i,1)[0]
 const attrs=tag=>Object.fromEntries([...tag.matchAll(/\s([a-z-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)].map(m=>[m[1].toLowerCase(),m[2]??m[3]]))
 const meta=(header.match(/<meta\s+[^>]+>/gi)||[]).map(attrs)
 const rules={
 'Language':!!attrs(header.match(/<html\s+[^>]+>/i)?.[0]||'').lang,
 'Viewport':meta.some(t=>t.name==='viewport'&&t.content?.split(',').some(v=>v.trim()==='width=device-width')),
 'Referrer policy':meta.some(t=>t.name==='referrer'&&t.content==='no-referrer'),
 'Content policy':meta.some(t=>{
 const tokens=t.content?.split(';').map(v=>v.trim())
 return t['http-equiv']==='Content-Security-Policy'&&["default-src 'self'","object-src 'none'","base-uri 'none'","form-action 'self'"].every(v=>tokens?.includes(v))
 })
 }
 for(const change of changes)check('Rechecked repair · '+change,rules[change]===true?'Passed':'Failed')
}
let manifest=false
for(const [file,text] of Object.entries(files)){
 const flag=(title,impact,fix,line=1,severity='Medium')=>{
 if(findings.length<60)findings.push({file,line,title,impact,fix,severity,status:'Requires manual review'})
 }
 if(/(^|\/)package\.json$/i.test(file)){
 manifest=true
 try{
 const data=JSON.parse(text)
 for(const field of ['dependencies','devDependencies','optionalDependencies','peerDependencies']){
 for(const [name,value] of Object.entries(data[field]??{})){
 if(dependencies.length>=200)throw Error()
 const range=typeof value==='string'&&/^[~^]?\d+(\.\d+){1,2}(-[a-z0-9.-]+)?$/i.test(value)?value.slice(0,60):'Review source'
 dependencies.push({file,name: /^(?:@[\w.-]+\/)?[\w.-]{1,90}$/.test(name)?name:'Unknown',range,field})
 }
 }
 if(['preinstall','install','postinstall','prepare'].some(k=>data.scripts?.[k]))flag('Install hook declared','Installation could run project code.','Review lifecycle scripts before any isolated install.')
 const lock=file.replace(/package\.json$/i,'package-lock.json')
 if(!Object.hasOwn(files,lock))flag('Missing npm lockfile','Dependency versions can drift.','Review and supply the matching lockfile.')
 check(file+' inventory','Passed')
 }catch{check(file+' inventory','Incomplete')}
 }
 if(/\.html$/i.test(file)){
 const tags=text.replace(/<!--[\s\S]*?-->/g,'').match(/<[a-z][^>]*>/gi)||[]
 const named=tags.filter(t=>/^<img\b/i.test(t)).every(t=>/\salt\s*=\s*["']/i.test(t))
 check(file+' image alt attributes',named?'Passed':'Failed')
 if(!named)flag('Image without alt attribute','Readers may miss the image meaning.','Describe informative images, or mark decorative ones with empty alt text.')
 if(tags.some(t=>/\son[a-z]+\s*=/i.test(t)))flag('Inline event handler','Inline scripts complicate strict content policies.','Bind events from reviewed script files.')
 if(tags.some(t=>/^<form\b/i.test(t)&&/action\s*=\s*["']?http:\/\//i.test(t)))flag('Unencrypted form destination','Form data may be exposed.','Use a verified HTTPS destination.',1,'High')
 }
}
check('npm manifest discovery',manifest?'Passed':'Not applicable')
let feed
try{
 let source
 if(process.argv.includes('--feed')){
 const path='private/ghsa.json',stat=statSync(path)
 if(!stat.isFile()||stat.size>2000000)throw Error()
 source=readFileSync(path,'utf8')
 }
 const inventory=matchAdvisories(files,source)
 dependencies.push(...inventory.dependencies)
 findings.push(...inventory.findings)
 feed=inventory.feed
 check('Exact locked npm versions against supplied GHSA subset',inventory.status)
}catch{check('Exact locked npm versions against supplied GHSA subset','Incomplete')}
process.stdout.write(JSON.stringify({sha256:createHash('sha256').update(JSON.stringify(files)).digest('hex'),tests,findings,dependencies,feed}))
