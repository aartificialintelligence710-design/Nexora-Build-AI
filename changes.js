import {safeFile,uniquePaths} from './paths.js'
import {contracts} from './coding-model.js'
import {hash} from './engine.js'
import {posix} from 'node:path'

export function invalid(message='Invalid source proposal'){
 throw Object.assign(Error(message),{status:422,invalid:true})
}
export function allowed(name){
 return safeFile(name)&&!/(^|\/)(node_modules|vendor|dist|coverage|build)(\/|$)/i.test(name)
}
export function secret(text){
 return /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----|(?:\bsk-[a-z0-9_-]{18,})|(?:api[_-]?key|password|token|secret)\s*["']?\s*[:=]\s*["'][^"'\n]{6}/i.test(text)
}
export function inputText(text,n=1600){
 return typeof text==='string'&&text.trim().length>0&&text.length<=n&&!text.includes('\0')&&text.isWellFormed()
}
export function checkContract(type,value){
 function walk(rule,x){
  if(rule.type==='array'){
   if(!Array.isArray(x)||x.length>25)invalid('Expected a list of at most 25 entries.')
   for(const item of x)walk(rule.items,item)
  }else if(rule.type==='object'){
   if(!x||Object.getPrototypeOf(x)!==Object.prototype||Object.keys(x).length!==rule.required.length||rule.required.some(k=>!Object.hasOwn(x,k)))invalid('Response fields do not match the requested format.')
   for(const k of rule.required){
    if(k==='content'){
     if(typeof x[k]!=='string'||!x[k].isWellFormed()||x[k].includes('\0'))invalid('Expected text source.')
    }else walk(rule.properties[k],x[k])
   }
  }else if(!inputText(x)||rule.enum&&!rule.enum.includes(x))invalid('Invalid text or operation.')
 }
 walk(contracts[type],value)
 if(Buffer.byteLength(JSON.stringify(value))>175000)invalid('Response exceeds the source limit.')
 if(['draft','plan'].includes(type)&&!value.criteria.length)invalid('Include acceptance criteria.')
 if(secret(JSON.stringify(value).replaceAll('\\"','"')))invalid('Possible credential in response. Regenerate without secrets.')
 return value
}
export function contextFor(files,names){
 if(!Array.isArray(names)||!uniquePathsChecked(names)||names.some(n=>!Object.hasOwn(files,n)))invalid('Invalid file selection.')
 const selected=Object.fromEntries(names.map(n=>[n,files[n]]))
 if(Object.values(selected).some(secret))invalid('Remove possible secrets before sharing files.')
 if(Buffer.byteLength(JSON.stringify(selected))>64000)invalid('Select less than 64 KB of source for model context.')
 return selected
}
function uniquePathsChecked(names){return names.length<=25&&names.every(allowed)&&uniquePaths(names)}
export function validateSource(files){
 const names=Object.keys(files)
 if(!names.length||!uniquePathsChecked(names)||Buffer.byteLength(JSON.stringify(files))>150000)invalid('Use 1–25 unique text files up to 150 KB total.')
 for(const [path,value] of Object.entries(files)){
  if(typeof value!=='string'||!value.isWellFormed()||value.includes('\0'))invalid('Invalid file contents.')
  if(secret(value))invalid('Remove possible credentials before saving source.')
  if(/\.css$/i.test(path)){
   let depth=0
   const stripped=value.replace(/\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\\./g,'')
   for(const ch of stripped){
    if(ch==='{')depth++
    if(ch==='}'&&--depth<0)break
   }
   if(depth!==0||stripped.includes('/*')||/["']/.test(stripped))invalid('Unbalanced CSS in '+path)
  }
  if(/\.(json|webmanifest)$/i.test(path)){
   try{JSON.parse(value)}catch{invalid('Malformed JSON in '+path)}
  }
  if(/(^|\/)package\.json$/i.test(path)){
   const pkg=JSON.parse(value)
   if(!pkg||Array.isArray(pkg)||typeof pkg!=='object')invalid('Invalid package manifest.')
   for(const key of ['dependencies','devDependencies','peerDependencies','optionalDependencies']){
    if(pkg[key]===undefined)continue
    const deps=pkg[key]
    if(!deps||Array.isArray(deps)||typeof deps!=='object'||Object.values(deps).some(s=>typeof s!=='string'||!/^[~^]?\d+\.\d+\.\d+(?:-[\w.-]+)?$/.test(s)))invalid('Use explicit registry versions in the dependency plan.')
   }
  }
 }
 return files
}
export function applyOperations(base,ops,scope=Object.keys(base)){
 if(!Array.isArray(ops)||!ops.length||!uniquePathsChecked(ops.map(op=>op?.path)))invalid('Use distinct, supported relative file paths.')
 const updated={...base}
 for(const {action,path,content} of ops){
  const exists=Object.hasOwn(base,path)
  if(!['create','modify','delete'].includes(action)||exists===(action==='create')||exists&&!scope.includes(path))invalid('Operation conflicts with the selected files or current version.')
  if(action==='delete'){
   if(content!=='')invalid('Deletion must have empty content.')
   delete updated[path]
  }else{
   if(!inputText(content,150000)||secret(content))invalid('Empty, malformed or sensitive source.')
   if(/^(?:placeholder|todo|\.{3}|(?:[\w .\/-]+ )?content)[.!]?$/i.test(content.trim()))invalid('Replace placeholder files with complete source.')
   if(/\.html$/i.test(path)&&!/<(?:[a-z][a-z0-9-]*)\b[^>]*>/i.test(content))invalid('Missing HTML markup in '+path)
   if(/\.css$/i.test(path)&&!/[{}]/.test(content))invalid('Missing CSS rules in '+path)
   if(/^\s*\x60{3}/.test(content)&&!/\.(md|txt)$/i.test(path))invalid('Remove Markdown code fences from source.')
   updated[path]=content
  }
 }
 return validateSource(updated)
}
export function changes(base,files){
 return [...new Set([...Object.keys(base),...Object.keys(files)])].filter(p=>base[p]!==files[p]).map(path=>({
  path,action:!Object.hasOwn(files,path)?'delete':Object.hasOwn(base,path)?'modify':'create',
  before:base[path]===undefined?null:hash(base[path]),after:files[path]===undefined?null:hash(files[path])
 }))
}
export function inspectStructure(files){
 const pages=[],missing=[],external=[],tests=[],css=[],scripts=[]
 for(const [name,body] of Object.entries(files)){
  if(/\.css$/i.test(name))css.push(name)
  if(/\.(?:mjs|js|cjs|ts|tsx|jsx)$/i.test(name))scripts.push(name)
  if(!/\.html$/i.test(name))continue
  pages.push(name)
  const markup=body.replace(/<!--[\s\S]*?-->/g,'')
  const links=[...markup.matchAll(/<(a|link|img|script|source)\b[^<>]*?\s(?:href|src)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)]
  for(const m of links){
   const ref=(m[2]??m[3]??m[4]).trim()
   if(/^(?:[a-z]+:|\/\/)/i.test(ref)){if(m[1].toLowerCase()!=='a')external.push(name);continue}
   const path=ref.split(/[?#]/)[0]
   if(!path)continue
   const local=posix.normalize(posix.join(path.startsWith('/')?'':posix.dirname(name),path.replace(/^\/+/,'')))
   if(!Object.hasOwn(files,local)&&!Object.hasOwn(files,posix.join(local,'index.html')))missing.push(name)
  }
  tests.push({name:name+' viewport declaration',status:/<meta\b[^>]*name=["']viewport["']/i.test(markup)?'Passed':'Failed'})
 }
 if(pages.length){
  tests.push({name:'Referenced local page assets',status:missing.length?'Failed':'Passed'})
  tests.push({name:'External asset review',status:external.length?'Incomplete':'Not applicable'})
 }
 const bundles=Object.keys(files).filter(f=>/\.sql$/i.test(f))
 return {pages,css,scripts,schemas:bundles,missing:[...new Set(missing)],external:[...new Set(external)],tests}
}

// A file match is only a lead for reviewers. It never satisfies an acceptance test.
export function coverage(files,request,previous){
 const names=Object.keys(files)
 const code=/\.(?:[cm]?js|ts|tsx|jsx|py)$/i
 const tests=/(^|[./_-])(?:tests?|spec)(?:[./_-]|$)/i
 const app=names.filter(n=>code.test(n)&&!tests.test(n))
 const matches=rule=>app.filter(n=>rule.test(files[n]))
 const rules=[
  ['Automated tests',/\b(?:automated|regression|unit|integration)?\s*tests?\b/i,names.filter(n=>code.test(n)&&tests.test(n))],
  ['Data schema',/\b(?:sql|sqlite|postgres(?:ql)?|database|migrations?|schema)\b/i,names.filter(n=>/\.sql$/i.test(n)||app.includes(n)&&/\b(?:create\s+table|createTable|defineTable|schema|models\.Model)\b/i.test(files[n]))],
  ['Backend or API',/\b(?:full[- ]?stack|back[- ]?end|apis?|server[- ]?side|endpoints?)\b/i,matches(/\b(?:createServer|FastAPI|Flask|Deno\.serve|Bun\.serve|express|listen|router|app\.(?:get|post)|function\s+(?:GET|POST))\b/)],
  ['Authentication',/\b(?:authenticated|authentication|sign[ -]?in|log[ -]?in|passwords?)\b/i,matches(/\b(?:session|sessions|authenticate|login|signIn|verifyPassword|scrypt|argon2|auth)\b/i)],
  ['Role enforcement',/\b(?:roles?|role[- ]based|authori[sz]ation|permissions?)\b/i,matches(/\b(?:role|roles|authorize|permissions?|allowedRoles)\b/i)],
  ['Multiple HTML pages',/\b(?:multi[ -]?page|multiple pages|case study pages)\b/i.test(request)&&!app.some(n=>/router/i.test(files[n]))?/./:null,names.filter(n=>/\.html$/i.test(n)),2],
  ['Responsive styling',/\b(?:responsive|breakpoints?|mobile|small[- ]screen)\b/i,names.filter(n=>/\.(?:css|html|js|jsx|tsx)$/i.test(n)&&/@media|@container|clamp\(|auto-fit|auto-fill|matchMedia/i.test(files[n]))],
  ['Documentation',/\b(?:readme|documentation)\b/i,names.filter(n=>/\.(?:md|txt)$/i.test(n))]
 ]
 const prior=previous?.source?.coverage||[]
 return rules.filter(([name,pattern])=>pattern?.test(request)||prior.some(item=>item.name===name)).map(([name,,paths,count=1])=>({
  name,paths,missing:paths.length<count,lost:paths.length<count&&prior.some(item=>item.name===name&&!item.missing)
 }))
}
