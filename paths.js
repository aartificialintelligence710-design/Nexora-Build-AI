// Canonical relative names only. Files are never extracted to disk by Guard.
export function safePath(name){
 if(typeof name!=='string'||name.length>160)return false
 const parts=name.split('/')
 return parts.length<=6&&parts.every(s=>/^[a-z0-9_-][a-z0-9_.-]{0,75}$/i.test(s)&&!s.includes('..')&&!s.endsWith('.')&&!/^(con|nul|prn|aux|com[1-9]|lpt[1-9])(?:\.|$)/i.test(s))
}
export function safeFile(name){
 return safePath(name)&&/\.(html|css|js|mjs|cjs|json|webmanifest|svg|txt|md|ts|tsx|jsx|py|sql|yaml|yml)$/i.test(name)
}
export function uniquePaths(names){
 const files=new Set(names.map(x=>x.toLowerCase()))
 return files.size===names.length&&[...files].every(name=>{
 const dirs=name.split('/')
 while(dirs.pop()&&dirs.length)if(files.has(dirs.join('/')))return false
 return true
 })
}
