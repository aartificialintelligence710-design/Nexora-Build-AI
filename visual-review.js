// Trusted browser measurements of reconstructed passive HTML only.
// No application sessions, network, user profiles, packages or project scripts.
import {projection} from './projection.js'
import {createRequire} from 'node:module'
import {hash} from './engine.js'
import {writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {invalid} from './changes.js'

export async function withBrowser(task,channel='chrome'){
 const {chromium}=createRequire(import.meta.url)('playwright')
 const browser=await chromium.launch({channel,headless:true,chromiumSandbox:true,args:['--disable-background-networking']})
 try{return await task(browser)}finally{await browser.close()}
}

export async function capture(browser,files,page,folder){
 if(!Object.hasOwn(files,page)||!/\.html$/i.test(page))invalid('Select a static HTML page.')
 if(folder)mkdirSync(folder,{recursive:true})
 const context=await browser.newContext({offline:true,acceptDownloads:false,locale:'en-US',reducedMotion:'reduce'})
 const errors=[],views=[],images=[]
 try{
  await context.route('**/*',r=>{errors.push('Unexpected network request');return r.abort()})
  context.on('weberror',()=>errors.push('Page exception'))
  for(const width of [375,1366]){
   const height=width===375?812:900
   const tab=await context.newPage()
   tab.setDefaultTimeout(6000)
   await tab.setViewportSize({width,height})
   const shell='<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; frame-src \'self\'; form-action \'none\'; base-uri \'none\'"><style>body{margin:0}iframe{display:block;width:100vw;height:100vh;border:0}</style><iframe sandbox="" referrerpolicy="no-referrer"></iframe>'
   const host='https://projection.invalid/'
   await tab.route(host,route=>route.fulfill({contentType:'text/html',body:shell}),{times:1})
   await tab.goto(host)
   const markup=await tab.evaluate(projection,{files,page})
   if(!markup.includes('Content-Security-Policy'))invalid('Projection unavailable.')
   await tab.evaluate(markup=>new Promise(resolve=>{
    const frame=document.querySelector('iframe')
    frame.onload=()=>resolve()
    frame.srcdoc=markup
   }),markup)
   const frame=await (await tab.locator('iframe').elementHandle()).contentFrame()
   if(!frame)invalid('Projection frame did not load.')
   await frame.locator('meta[http-equiv="Content-Security-Policy"]').waitFor({state:'attached'})
   if(!await frame.evaluate(()=>location.href==='about:srcdoc'&&self.origin==='null'))invalid('Unexpected document origin.')
   if(!frame||await frame.locator('script,object,embed,iframe,[src],[href],[action],button:enabled,input:enabled,select:enabled,textarea:enabled').count())invalid('Non-passive content found.')
   const metrics=await frame.evaluate(()=>{
    const doc=document.documentElement
    const nodes=[...document.body.querySelectorAll('*')].filter(el=>el.getClientRects().length)
    const text=nodes.filter(n=>[...n.childNodes].some(c=>c.nodeType===3&&c.textContent.trim()))
    return {width:innerWidth,height:innerHeight,scrollHeight:doc.scrollHeight,horizontalOverflow:Math.max(0,doc.scrollWidth-innerWidth),
     clippedText:text.filter(t=>t.clientWidth&&t.scrollWidth>t.clientWidth+1&&getComputedStyle(t).overflowX==='hidden').length,
     smallText:text.filter(t=>parseFloat(getComputedStyle(t).fontSize)<12).length,
     headings:nodes.filter(n=>/^H[1-6]$/.test(n.tagName)).length,
     visibleText:document.body.innerText.trim().length,
     controls:nodes.filter(n=>n.matches('input,button,select,textarea')).length}
   })
   if(metrics.width!==width||errors.length)invalid('Invalid browser evidence.')
   const png=await tab.screenshot({type:'png',animations:'disabled',timeout:8000})
   const sha256=hash(png)
   if(folder)writeFileSync(join(folder,width+'.png'),png,{flag:'wx'})
   images.push(png)
   views.push({...metrics,sha256})
   await tab.close()
  }
  if(errors.length)invalid('Browser errors during measurement.')
  const evidence={page,sha256:hash(JSON.stringify(files)),browser:browser.version(),views,projection:'Passive subset. No app runtime, images, live assets or interaction.'}
  if(folder)writeFileSync(join(folder,'measurements.json'),JSON.stringify(evidence,null,2),{flag:'wx'})
  return {evidence,images}
 }finally{await context.close()}
}

export function visualRegression(before,after){
 return before.views.some((v,i)=>{
  const a=after.views[i]
  return !a||a.width!==v.width||['horizontalOverflow','clippedText','smallText'].some(k=>a[k]>v[k])||
   a.visibleText<v.visibleText*.9||a.controls<v.controls||a.headings<v.headings
 })
}
