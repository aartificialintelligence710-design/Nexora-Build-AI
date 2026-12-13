// Operator-configured local inference only. Never send source.
export async function generate(brief,signal){
 if(!process.env.OLLAMA_MODEL)throw Error()
 const res=await fetch('http://127.0.0.1:11434/api/generate',{method:'POST',redirect:'error',signal:AbortSignal.any([signal,AbortSignal.timeout(45000)]),headers:{'Content-Type':'application/json'},body:JSON.stringify({model:process.env.OLLAMA_MODEL,stream:false,format:'json',options:{num_predict:400},prompt:'Write website copy as JSON with headline, description, items (3 short headings), details (3 matching paragraphs). Brief: '+brief})})
 if(!res.ok)throw Error()
 const data=await res.json(),copy=JSON.parse(data.response)
 if(typeof copy.headline!=='string')throw Error()
 return {copy,tokens:(data.prompt_eval_count||0)+(data.eval_count||0)}
}
