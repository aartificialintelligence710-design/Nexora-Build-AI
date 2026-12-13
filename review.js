// Separate implementation for checking baseline HTML postconditions. Never evaluate project code.
import {createHash} from 'node:crypto'
import {inspect} from './engine.js'
export function verify(files){
 const html=files['index.html']?.replace(/<!--[\s\S]*?-->/g,'')||''
 const head=html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1]||''
 const tags=head.match(/<meta\b[^>]*>/gi)||[]
 const has=(tag,attr,value)=>new RegExp('\\b'+attr+'\\s*=\\s*["\\x27]'+value+'["\\x27]','i').test(tag)
 const issues=[]
 if(!/<html\b[^>]*\blang=["'][^"']+["']/i.test(html))issues.push('Language')
 if(!tags.some(t=>has(t,'name','viewport')&&/width=device-width/i.test(t)))issues.push('Viewport')
 if(!tags.some(t=>has(t,'name','referrer')&&has(t,'content','no-referrer')))issues.push('Referrer policy')
 if(!tags.some(t=>has(t,'http-equiv','Content-Security-Policy')&&/default-src 'self'/.test(t)&&/object-src 'none'/.test(t)&&/base-uri 'none'/.test(t)&&/form-action 'self'/.test(t)))issues.push('Content policy')
 return issues
}
export function patch(files){
 const html=files['index.html']
 if(!html)return files
 const additions=[]
 if(!/name=["']viewport/i.test(html))additions.push('<meta name="viewport" content="width=device-width,initial-scale=1">')
 if(!/name=["']referrer/i.test(html))additions.push('<meta name="referrer" content="no-referrer">')
 if(!/content-security-policy/i.test(html))additions.push(`<meta http-equiv="Content-Security-Policy" content="default-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'">`)
 const updated=html.replace(/<head>/i,m=>m+additions.join('')).replace(/<html>/i,'<html lang="en">')
 return {...files,'index.html':updated}
}
export function review(files,kind,auto){
 const initial=inspect(files,kind)
 const attempts=[]
 if(auto&&files['index.html']){
 for(let n=0;n<2;n++){
 const before=verify(files)
 if(!before.length)break
 const next=patch(files)
 if(next['index.html']===files['index.html'])break
 const after=verify(next),again=inspect(next,kind)
 const changes=before.filter(x=>!after.includes(x))
 const identity=f=>JSON.stringify([f.file,f.title,f.severity])
 const known=new Set(initial.findings.map(identity))
 const noNewIssues=again.findings.every(f=>known.has(identity(f)))
 const accepted=changes.length>0&&noNewIssues&&again.findings.length<=initial.findings.length&&!again.tests.some(t=>t.status==='Failed'&&initial.tests.some(old=>old.name===t.name&&old.status==='Passed'))
 attempts.push({before,after,changes,accepted,sha256:again.sha256})
 if(!accepted)break
 files=next
 }
 }
 const report=inspect(files,kind)
 report.tool='Guard 0.3 + second static pass (see tests) / Node '+process.version
 report.attempts=attempts
 report.originalHash=initial.sha256
 report.tests.push({name:'Artifact digest comparison',status:report.sha256===createHash('sha256').update(JSON.stringify(files)).digest('hex')?'Passed':'Failed'})
 if(files['index.html']){
 const issues=verify(files)
 report.tests.push({name:'Independent markup checks',status:issues.length?'Failed':'Passed'})
 for(const issue of issues)report.findings.push({title:issue+' missing or unconfirmed',file:'index.html',line:1,severity:'Medium',fix:'Review the document header and verify '+issue.toLowerCase()+' in a browser.',status:'Requires manual review'})
 }
 return {files,report}
}
