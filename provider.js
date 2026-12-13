// Operator-configured local inference only. Never send source.
export async function generate(brief,signal,kind){
 if(!process.env.OLLAMA_MODEL)throw Error()
 const res=await fetch('http://127.0.0.1:11434/api/generate',{method:'POST',redirect:'error',signal:AbortSignal.any([signal,AbortSignal.timeout(45000)]),headers:{'Content-Type':'application/json'},body:JSON.stringify({model:process.env.OLLAMA_MODEL,stream:false,format:'json',options:{num_predict:650},prompt:'Design a '+kind+' project in JSON. Return headline, description, accent (blue, purple, green or red), layout (cards or list), items (3 headings), details (3 matching paragraphs), fields (2 to 8 objects with label and type text, date, email or number for a record management form tailored to the request). No markup. Brief: '+brief})})
 if(!res.ok)throw Error()
 const data=await res.json(),copy=JSON.parse(data.response)
 if(typeof copy.headline!=='string')throw Error()
 return {copy,tokens:(data.prompt_eval_count||0)+(data.eval_count||0)}
}
