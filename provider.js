import {remote,readResponse} from './cloud.js'
function compactDesign(kind,brief,model){
 const string={type:'string',minLength:1,maxLength:60}
 const properties={headline:string,description:{...string,maxLength:140},accent:{enum:['green','blue','red','purple']}}
 let tail='Use a headline of at most six words. Write one short sentence for the description. Do not invent offers, prices, awards, statistics or guarantees.'
 if(kind==='Records'||kind==='Desk'){
 if(kind==='Desk'){
 properties.entity={type:'string',minLength:1,maxLength:20}
 properties.stages={type:'array',minItems:3,maxItems:5,items:{type:'string',minLength:1,maxLength:20}}
 tail+=' Design a workflow. Give a singular entity, and short stages in chronological order from intake to completion. Do not repeat status as a field.'
 }
 properties.fields={type:'array',minItems:2,maxItems:5,items:{type:'object',properties:{label:{...string,maxLength:32},type:{enum:['text','number','date','email']}},required:['label','type'],additionalProperties:false}}
 tail+=' Provide the requested fields using short names as labels and appropriate types.'
 }else if(kind==='Revision'){
 delete properties.accent
 tail=' Write the final new headline and description for the requested subject. Do not explain the task or include markup.'
 }else if(kind!=='Tasks'){
 properties.layout={enum:['list','cards']}
 properties.items={type:'array',minItems:3,maxItems:3,items:string}
 properties.details={type:'array',minItems:3,maxItems:3,items:{...string,maxLength:100}}
 tail+=' Give three unique item titles and three corresponding details.'
 }
 const schema={type:'object',properties,required:Object.keys(properties),additionalProperties:false}
 const messages=[{role:'system',content:'Write concise English content for a '+kind+' as JSON. '+tail},{role:'user',content:brief}]
 return {model,messages,stream:false,temperature:0.2,max_tokens:420,response_format:{type:'json_schema',json_schema:{name:'design',strict:true,schema}}}
}
export function configuration(env=process.env){
 const model=env.LOCAL_MODEL||env.OLLAMA_MODEL
 const provider=env.LOCAL_MODEL?'Local compatible':'Ollama'
 if(!model)return null
 const config={model,provider}
 if(env.LOCAL_MODEL&&env.OLLAMA_MODEL&&env.NEXORA_LOCAL_FALLBACK==='1')config.fallback={provider:'Ollama',model:env.OLLAMA_MODEL}
 return config
}
export function request(kind,brief,config){
 if(kind==='Revision'){
 if(config.key||!['Local compatible','Ollama'].includes(config.provider))throw Error('Local revision only')
 const body=compactDesign(kind,brief,config.model)
 if(config.provider==='Ollama')return ['http://127.0.0.1:11434/api/generate',{model:config.model,prompt:body.messages.map(m=>m.content).join('\n'),stream:false,format:body.response_format.json_schema.schema,options:{num_predict:260}}]
 if(config.model!=='nexora-qwen')body.response_format={type:'json_object'}
 return ['http://127.0.0.1:1234/v1/chat/completions',body]
 }
 const prompt='Design a '+kind+' project in JSON. Return headline, description, accent (blue, purple, green or red), layout (cards or list), items (3 headings), details (3 matching paragraphs), fields (2 to 8 objects with label and type text, date, email or number for a record management form tailored to the request). '+(kind==='Desk'?'Include entity (singular noun) and stages (3 to 5 unique workflow status strings in chronological order). ':'')+'No markup. Brief: '+brief
 const model=config.model
 if(config.key)return remote(config,prompt)
 if(config.provider==='Local compatible'&&model==='nexora-qwen')return ['http://127.0.0.1:1234/v1/chat/completions',compactDesign(kind,brief,model)]
 if(config.provider==='Local compatible')return ['http://127.0.0.1:1234/v1/chat/completions',{model,stream:false,max_tokens:650,response_format:{type:'json_object'},messages:[{role:'user',content:prompt}]}]
 return ['http://127.0.0.1:11434/api/generate',{model,stream:false,format:'json',options:{num_predict:650},prompt}]
}
let busy=false
export async function generate(brief,signal,kind,config=configuration(),transport=fetch){
 if(!config||busy)throw Error('Unavailable')
 busy=true
 const timeout=AbortSignal.timeout(config.key?45000:120000)
 try{
 const attempt=async target=>{
 const [url,body,auth]=request(kind,brief,target)
 signal.throwIfAborted()
 const res=await transport(url,{method:'POST',redirect:'error',signal:AbortSignal.any([signal,timeout]),headers:{'Content-Type':'application/json',...auth},body:JSON.stringify(body)})
 if(!res.ok){
 await res.body?.cancel()
 if(res.status===429)throw {status:429,message:'Provider rate limit. Try later.'}
 throw Object.assign(Error('Provider unavailable'),{transient:res.status>=500&&res.status<=599})
 }
 const chunks=[]
 let bytes=0
 for await(const chunk of res.body){
 bytes+=chunk.length
 if(bytes>128000)throw Error()
 chunks.push(chunk)
 }
 const data=JSON.parse(Buffer.concat(chunks).toString())
 const {copy,tokens}=readResponse(data,target.key)
 if(typeof copy.headline!=='string'||!copy.headline.trim()||kind==='Records'&&(!Array.isArray(copy.fields)||!copy.fields.some(x=>typeof x?.label==='string'&&x.label.trim())))throw Error()
 return {copy,tokens}
 }
 try{return await attempt(config)}catch(error){
 const alternate=config.fallback
 const localOnly=!config.key&&config.provider==='Local compatible'&&alternate?.provider==='Ollama'&&!alternate.key&&!!alternate.model
 if(!localOnly||signal.aborted||timeout.aborted||(!error.transient&&error.cause?.code!=='ECONNREFUSED'))throw error
 const result=await attempt(alternate)
 return {...result,fallback:'Ollama'}
 }
 }finally{busy=false}
}
