// Local operator configuration. No URLs, keys or provider identities supplied by project content.
export function configuration(env=process.env){
 const model=env.LOCAL_MODEL||env.OLLAMA_MODEL
 const provider=env.LOCAL_MODEL?'Local compatible':'Ollama'
 return model?{model,provider}:null
}
export function request(kind,brief,config){
 const prompt='Design a '+kind+' project in JSON. Return headline, description, accent (blue, purple, green or red), layout (cards or list), items (3 headings), details (3 matching paragraphs), fields (2 to 8 objects with label and type text, date, email or number for a record management form tailored to the request). No markup. Brief: '+brief
 const model=config.model
 if(config.provider==='Local compatible')return ['http://127.0.0.1:1234/v1/chat/completions',{model,stream:false,max_tokens:650,response_format:{type:'json_object'},messages:[{role:'user',content:prompt}]}]
 return ['http://127.0.0.1:11434/api/generate',{model,stream:false,format:'json',options:{num_predict:650},prompt}]
}
let busy=false
export async function generate(brief,signal,kind,config=configuration(),transport=fetch){
 if(!config||busy)throw Error('Unavailable')
 const [url,body]=request(kind,brief,config)
 busy=true
 const timeout=AbortSignal.timeout(45000)
 try{
 const res=await transport(url,{method:'POST',redirect:'error',signal:AbortSignal.any([signal,timeout]),headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
 if(!res.ok)throw Error()
 const chunks=[]
 let bytes=0
 for await(const chunk of res.body){
 bytes+=chunk.length
 if(bytes>128000)throw Error()
 chunks.push(chunk)
 }
 const data=JSON.parse(Buffer.concat(chunks).toString())
 const copy=JSON.parse(data.response??data.choices?.[0]?.message?.content)
 if(typeof copy.headline!=='string'||!copy.headline.trim()||kind==='Records'&&(!Array.isArray(copy.fields)||!copy.fields.some(x=>typeof x?.label==='string'&&x.label.trim())))throw Error()
 const tokens=data.usage?.total_tokens??((data.prompt_eval_count||0)+(data.eval_count||0))
 return {copy,tokens:Number.isSafeInteger(tokens)&&tokens>0?tokens:0}
 }finally{busy=false}
}
