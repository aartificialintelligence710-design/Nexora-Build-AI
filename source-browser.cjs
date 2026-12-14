// Disposable accounts and synthetic, inert JSON fixtures only.
const {chromium}=require('playwright')
const {once}=require('node:events')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const channel=process.env.BROWSER_CHANNEL==='msedge'?'msedge':'chrome'
const credentials={email:'designer@example.test',password:'testing-account-only'}
const port=4182,origin='http://127.0.0.1:'+port
const create=(path,content,action='create')=>({action,path,content})
const bundle=(...operations)=>({operations,summary:'Two page prototype',criteria:['Readable mobile layout'],dependencies:[]})
const draft=bundle(
 create('index.html','<title>Archive</title><meta name="viewport"><link rel="stylesheet" href="style.css"><main><h1 onclick="throw 42">Atrium</h1><form><input type="text"><button>Send</button></form><img src="/denied"><script src="/denied"></script><a href="pages/second.html">Visit</a></main>'),
 create('pages/second.html','<link rel="stylesheet" href="../style.css"><h1>Page two</h1>'),
 create('style.css','h1{color:rgb(9, 76, 190);background:url("/denied")}@media (max-width:500px){h1{font-size:21px}}'),
 create('module.js','throw Error("inert")'))
;(async()=>{
 const app=require('./test-studio.cjs')(String(port),credentials)
 let browser,page
 try{
 await once(app.cp.stdout,'data')
 browser=await chromium.launch({channel})
 page=await browser.newPage({viewport:{width:1320,height:880}})
 page.setDefaultTimeout(14000)
 const errors=[],requests=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',route=>{
  const url=route.request().url()
  if(url.startsWith(origin+'/')&&!url.includes('/denied'))return route.continue()
  requests.push(url);return route.abort()
 })
 const upload=async data=>{
  await page.setInputFiles('#response',{name:'response.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))})
  await page.click('#propose')
  await page.waitForSelector('#acceptSource')
 }
 const fit=async()=>{
  for(const width of [375,1320]){
   await page.setViewportSize({width,height:880})
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'studio overflow '+width)
  }
 }
 await page.goto(origin+'/#login')
 await page.fill('input[name=email]',credentials.email)
 await page.fill('input[name=password]',credentials.password)
 await page.click('#login button')
 await page.click('main [href="#new"]')
 await page.click('.sourceBanner a')
 await page.fill('#sourceForm input[name=name]','Atrium')
 await page.fill('#sourceForm textarea','Create an accessible two-page design practice.')
 await fit()
 const [download]=await Promise.all([page.waitForEvent('download'),page.click('button[value=pack]')])
 const task=JSON.parse(fs.readFileSync(await download.path(),'utf8'))
 assert.ok(task.prompt.includes('accessible two-page')&&task.schema.properties.operations)
 await upload(draft)
 await fit()
 const frame=page.frameLocator('iframe')
 await frame.getByText('Atrium').waitFor()
 assert.equal(await frame.locator('h1').evaluate(el=>getComputedStyle(el).color),'rgb(9, 76, 190)')
 assert.equal(await frame.locator('script,[src],[href],[onclick]').count(),0)
 assert.ok(await frame.locator('button').isDisabled())
 assert.equal(await page.locator('iframe').getAttribute('sandbox'),'')
 await page.click('[data-size="375px"]')
 await page.selectOption('[aria-label=Page]','pages/second.html')
 await frame.getByText('Page two').waitFor()
 assert.equal(await frame.locator('h1').evaluate(el=>getComputedStyle(el).fontSize),'21px')
 await page.click('#acceptSource a')
 await page.click('.pending a')
 await page.check('#acceptSource input')
 await page.click('#acceptSource .primary')
 await page.click('a[href^="#source/"]')
 await page.fill('#sourceForm textarea','Remove the second page and update the title.')
 await page.check('input[value="index.html"]')
 await page.check('input[value="pages/second.html"]')
 await upload(bundle(create('index.html','<h1>Revised</h1>','modify'),create('pages/second.html','','delete')))
 assert.equal(await page.locator('#acceptSource input').count(),2)
 for(const box of await page.locator('#acceptSource input').all())await box.check()
 await page.click('#acceptSource .primary')
 await page.waitForSelector('#panel')
 await frame.getByText('Revised').waitFor()
 await page.click('[data-do="tab:Activity"]')
 await page.getByText('Proposed acceptance criteria').waitFor()
 await page.click('[data-do="tab:Passport"]')
 await page.getByText('Deployment blocked').waitFor()
 await page.click('[data-do="tab:Versions"]')
 assert.equal(await page.locator('[data-do=rebuild]').count(),0)
 page.on('dialog',d=>d.accept())
 await page.click('[data-do="restore:1"]')
 await page.getByText('v3',{exact:true}).waitFor()
 await page.click('[data-do="tab:Preview"]')
 await frame.getByText('Atrium').waitFor()
 await page.click('nav [href="#new"]')
 await page.click('.sourceBanner a')
 await page.click('#exchange summary')
 await page.click('#example')
 await page.waitForSelector('#acceptSource')
 await frame.locator('.posterType').waitFor()
 await page.selectOption('[aria-label=Page]','contact.html')
 await frame.getByText('Prepare my brief ↓').waitFor()
 assert.ok(await frame.locator('button').isDisabled())
 await page.click('#acceptSource [data-discard]')
 await page.waitForSelector('#filter')
 assert.equal(await page.locator('.pending').count(),0)
 assert.deepEqual(errors,[])
 assert.deepEqual(requests,[])
 console.log('PASS',channel,'source exchange, widths, draft reopen, disabled content, multiple pages, explicit deletion, history and restore')
 }catch(e){if(page)console.log(page.url(),await page.locator('#status').textContent().catch(()=>''));throw e}
 finally{await browser?.close();await app.stop()}
})().catch(e=>{console.error(e);process.exitCode=1})
