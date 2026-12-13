const {chromium}=require('playwright')
const {mkdtempSync,writeFileSync,rmSync}=require('node:fs')
const {join}=require('node:path')
const assert=require('node:assert/strict')
const {once}=require('node:events')
;(async()=>{
 const {build}=await import('./engine.js')
 const {pipeline}=await import('./pipeline.js')
 const {files,report}=await pipeline(build('Inventory','stock inventory','Records'),'Records',true)
 assert.equal(report.findings.length,0)
 assert.equal(report.attempts[0].accepted,true)
 const path=mkdtempSync(join(require('node:os').tmpdir(),'records-'))
 for(const [f,s] of Object.entries(files))writeFileSync(join(path,f),s)
 const cp=require('node:child_process').spawn(process.execPath,['start.cjs'],{cwd:path,env:{},stdio:'inherit'})
 let browser
 try{
 browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL==='msedge'?'msedge':'chrome',headless:true})
 const page=await browser.newPage({viewport:{width:375,height:780}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(4500)
 await page.goto('http://127.0.0.1:4090')
 await page.getByText('0 of 0 records').waitFor()
 for(const [i,v] of ['Notebook','8','140'].entries())await page.fill('[name=field'+i+']',v)
 await page.click('button:text("Add record")')
 await page.getByText('Notebook').waitFor()
 const origin='http://127.0.0.1:4090'
 for(const data of [{values:['Bad','bogus','1'],editing:null},{done:1,values:['Bad','9','1'],editing:null},{title:'wrong'},[]]){
 const result=await page.request.post(origin+'/tasks',{headers:{origin,'content-type':'application/json'},data})
 assert.equal(result.status(),400)
 }
 await page.reload()
 await page.click('button:text("Edit")')
 await page.fill('[name=field1]','12')
 await page.click('button:text("Update record")')
 await page.getByText('12',{exact:true}).waitFor()
 await page.fill('#search','unknown')
 await page.getByText('0 of 1 records').waitFor()
 await page.fill('#search','book')
 page.once('dialog',d=>d.accept())
 await page.click('button:text("Delete")')
 await page.getByText('0 of 0 records').waitFor()
 assert.deepEqual(errors,[])
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),375)
 console.log('PASS Records mobile add, reload, edit, filter, delete')
 }finally{
 await browser?.close()
 if(cp.exitCode===null){const done=once(cp,'exit');cp.kill();await done}
 rmSync(path,{recursive:true,force:true})
 }
})()
