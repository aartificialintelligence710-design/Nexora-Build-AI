// Intentional, narrow source edits. A request can never execute code or alter a backend.
const tones={green:'#106246',red:'#a22e26',purple:'#6134ac',blue:'#2148bb',teal:'#036762',orange:'#96410f',navy:'#153970'}
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const fail=()=>{throw {status:400,message:'Use a supported change on a simple generated layout, such as “Make it teal” or “Change headline to Morning Club”.'}}
export function refine(files,instruction){
 const result={...files}
 let html=files['index.html'],css=files['style.css']
 if(!html||!css)fail()
 const text=instruction.trim().match(/^(?:set|change|update|replace)\s+(?:the\s+)?(title|headline|heading|description)\s+(?:to|with)\s+(.{1,360})$/i)
 const design=instruction.trim().match(/^(?:make|use|switch|change|set)(?:\s+(?:the|to|it|color|accent|theme|a|scheme|layout|design|page))*\s+(green|red|purple|blue|teal|orange|navy|cards|list|dark|light)(?:\s+(?:mode|layout|theme|accent|design))?[.!]?$/i)
 if(text){
 const field=text[1].toLowerCase(),tag=field==='title'?'title':field==='description'?'p':'h1'
 const pattern=new RegExp('<'+tag+'>[^<]*</'+tag+'>','i')
 if(!pattern.test(html))fail()
 result['index.html']=html.replace(pattern,()=>'<'+tag+'>'+escape(text[2])+'</'+tag+'>')
 }else if(design){
 const value=design[1].toLowerCase()
 let group='accent',rule
 if(['cards','list'].includes(value)){
 if(!html.includes('<details>'))fail()
 group='layout'
 rule=value==='list'?'section{display:block}details{border-radius:0;background:transparent;border-bottom:1px solid}':'section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(240px,100%),1fr));gap:16px}details{border:1px solid;border-radius:18px;padding:24px}'
 }else if(['dark','light'].includes(value)){
 group='surface'
 rule=value==='dark'?'body{background:#16192a;color:#fafafa}details{background:#242842}':'body{background:#faf8f2}details{background:white}'
 }else rule='body{color:'+tones[value]+'}button{background:'+tones[value]+'}'
 const marker='/* Nexora '+group+' */'
 const block=marker+'\n'+rule+'\n/* end '+group+' */'
 const pattern=new RegExp('/\\* Nexora '+group+' \\*/[^]*?/\\* end '+group+' \\*/')
 result['style.css']=pattern.test(css)?css.replace(pattern,()=>block):css+'\n'+block
 }else fail()
 if(result['index.html']===html&&result['style.css']===css)fail()
 return result
}
