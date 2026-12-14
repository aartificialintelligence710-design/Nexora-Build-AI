// This function is also evaluated as trusted code by the offline screenshot harness.
// Never attach model markup to the studio document. Reconstruct a small, passive subset.
export function projection({files,page='index.html'}){
 const blocked=message=>'<!doctype html><p>'+message+'</p>'
 const html=files[page]
 if(!html||!page.toLowerCase().endsWith('.html'))return blocked('No HTML page selected. Review the source in Code.')
 if(Object.values(files).reduce((n,v)=>n+v.length,0)>150000)return blocked('Preview exceeds 150 KB.')
 const input=document.createElement('template')
 input.innerHTML=html
 const inert=input.content
 if(inert.querySelector('base,iframe,object,embed,meta[http-equiv=refresh i]'))return blocked('Embedded or redirecting pages cannot be previewed.')
 if(inert.querySelectorAll('*').length>1600)return blocked('Too many elements for static review.')
 const allowed=new Set('header main nav aside small article section div span p b i strong h1 h2 h3 h4 h5 h6 ul ol li form input button label table thead tfoot tbody tr th td details summary output footer a em br hr dl dt dd code pre time address figure figcaption blockquote mark sub sup s del u abbr fieldset legend select textarea option'.split(' '))
 const attributes=new Set('id class placeholder aria-label aria-hidden role type open colspan rowspan dir lang selected checked hidden'.split(' '))
 const clean=document.createElement('template')
 const css=[]
 const sheet=new CSSStyleSheet()
 const safe=s=>s&&!/[<>\\\x00-\x08\x0b\x0c\x0e-\x1f]|\/\*|\b(?:url|image|image-set|cross-fade|paint|element|expression|attr)\s*\(|@(?!media\b|supports\b)|\b(?:animation|transition|behavior|filter|backdrop-filter|cursor)\s*[:\-]/i.test(s)
 function local(ref){
  if(!ref||/[:\\]|^\/\//.test(ref))return
  const path=ref.startsWith('/')?[]:page.split('/').slice(0,-1)
  for(const part of ref.split(/[?#]/)[0].split('/')){
   if(!part||part==='.')continue
   if(part==='..'){if(!path.length)return;path.pop()}else path.push(part)
  }
  const key=path.join('/')
  if(/\.css$/i.test(key)&&Object.hasOwn(files,key))return files[key]
 }
 let rules=0
 const walk=list=>{
  let result=''
  for(const rule of list){
   if(++rules>1400)return result
   if(rule instanceof CSSMediaRule&&safe(rule.conditionText)){
    result+='@media '+rule.conditionText+'{'+walk(rule.cssRules)+'}'
   }else if(rule instanceof CSSStyleRule&&safe(rule.selectorText)&&rule.selectorText.length<400){
    let body=''
    for(const k of rule.style){
     const v=rule.style.getPropertyValue(k)
     if(!safe(k+':'+v)||/^(?:-webkit-)?(?:content|cursor|animation|transition|filter|mask|clip-path|backdrop-filter)/i.test(k))continue
     body+=k+':'+v+(rule.style.getPropertyPriority(k)?' !important':'')+';'
    }
    if(body)result+=rule.selectorText+'{'+body+'}'
   }
  }
  return result
 }
 const seen=new Set()
 for(const node of inert.querySelectorAll('style,link[rel~="stylesheet" i]')){
  const text=node.localName==='style'?node.textContent:local(node.getAttribute('href'))
  if(!text||seen.has(text))continue
  seen.add(text)
  try{sheet.replaceSync(text);css.push(walk(sheet.cssRules))}catch{}
 }
 function copy(from,to,depth){
  if(depth>48)return
  for(const node of from.childNodes){
   if(node.nodeType===3){to.append(document.createTextNode(node.data));continue}
   if(node.namespaceURI!=='http://www.w3.org/1999/xhtml'||!allowed.has(node.localName))continue
   const element=clean.content.ownerDocument.createElement(node.localName)
   for(const attr of node.attributes)if(attributes.has(attr.name))element.setAttribute(attr.name,attr.value)
   const style=node.getAttribute('style')
   if(safe(style)&&!/(?:^|;)\s*content\s*:/i.test(style))element.setAttribute('style',style)
   if(['input','textarea','button','select','fieldset'].includes(node.localName))element.disabled=true
   copy(node,element,depth+1)
   to.append(element)
  }
 }
 copy(inert,clean.content,0)
 const policy="default-src 'none';style-src 'unsafe-inline';form-action 'none';base-uri 'none';object-src 'none'"
 return '<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="'+policy+'"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+css.join('\n').replaceAll('<','')+'</style></head><body>'+clean.innerHTML+'</body></html>'
}
