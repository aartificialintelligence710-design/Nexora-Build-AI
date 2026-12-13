// Provider hosts and request paths are controlled only by the studio.
export function remote({provider,model,key},prompt){
 if(!/^[a-z0-9][a-z0-9._:/-]{0,119}$/i.test(model)||!key)throw Error('Invalid profile')
 const messages=[{role:'user',content:prompt}]
 const bearer={Authorization:'Bearer '+key}
 switch(provider){
 case 'OpenAI':return ['https://api.openai.com/v1/chat/completions',{model,messages,max_completion_tokens:650,response_format:{type:'json_object'},store:false},bearer]
 case 'OpenRouter':return ['https://openrouter.ai/api/v1/chat/completions',{model,messages,max_tokens:650,response_format:{type:'json_object'}},bearer]
 case 'Claude':return ['https://api.anthropic.com/v1/messages',{model,messages,max_tokens:650},{'x-api-key':key,'anthropic-version':'2023-06-01'}]
 case 'Gemini':{
 if(!/^[a-z0-9._-]+$/i.test(model))throw Error()
 return ['https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent',{contents:[{parts:[{text:prompt}]}],generationConfig:{maxOutputTokens:650,responseMimeType:'application/json'}},{'x-goog-api-key':key}]
 }
 default:throw Error('Unknown provider')
 }
}
export function readResponse(data,key){
 const content=data.response??data.choices?.[0]?.message?.content??data.candidates?.[0]?.content?.parts?.find(p=>!p.thought)?.text??data.content?.find(p=>p.type==='text')?.text
 if(typeof content!=='string'||(key&&content.includes(key)))throw Error('Invalid response')
 const copy=JSON.parse(content.trim().replace(/^```(?:json)?\s*|\s*```$/gi,''))
 if(key&&JSON.stringify(copy).includes(key))throw Error('Unexpected response')
 const tokens=data.usage?.total_tokens??data.usageMetadata?.totalTokenCount??((data.usage?.input_tokens??data.prompt_eval_count??0)+(data.usage?.output_tokens??data.eval_count??0))
 return {copy,tokens:Number.isSafeInteger(tokens)&&tokens>0&&tokens<=10000000?tokens:0}
}
