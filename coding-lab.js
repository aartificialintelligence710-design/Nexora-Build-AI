// Focused single-file requests for an explicitly selected local model.
// Files are returned as data only. No fallback to starter templates.
import {inputText,invalid} from './changes.js'
export async function writeLocalFile(config,brief,path,context,signal,transport=fetch){
 if(config.key||config.provider!=='Local compatible'||!config.model)invalid('Choose a local compatible model.')
 const tiny=config.model==='nexora-qwen'
 const prompt='Write complete source for '+path+' for this project. Return raw code only, no Markdown, no explanation. Be concise and finish the file. No placeholder text. '+brief+'\n'+context
 const res=await transport('http://127.0.0.1:1234/v1/chat/completions',{method:'POST',headers:{'content-type':'application/json'},redirect:'error',signal:AbortSignal.any([signal,AbortSignal.timeout(210000)]),body:JSON.stringify({model:config.model,stream:false,temperature:0.25,max_tokens:tiny?1050:6000,messages:[{role:'user',content:prompt}]})})
 if(!res.ok){await res.body?.cancel();throw Error('Local model unavailable')}
 const chunks=[]
 let size=0
 for await(const chunk of res.body){size+=chunk.length;if(size>260000)invalid();chunks.push(chunk)}
 const data=JSON.parse(Buffer.concat(chunks).toString())
 const c=data.choices?.[0],raw=c?.message?.content
 if(!inputText(raw,160000))invalid()
 const fenced=raw.trim().match(/^\x60{3}[a-z0-9.+-]*\s*\n([\s\S]*?)\n?\x60{3}$/i)
 return {content:fenced?fenced[1]:raw.trim(),truncated:c.finish_reason!=='stop',tokens:data.usage?.total_tokens||0}
}
export function designContext(html){
 const marks=[...html.matchAll(/\b(?:class|id)=["']([^"']+)["']/g)].map(m=>m[0])
 return 'Use responsive CSS for the page. Its HTML uses these classes and IDs: '+[...new Set(marks)].join(' ').slice(0,800)
}
