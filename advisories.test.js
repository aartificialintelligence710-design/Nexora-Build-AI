import test from 'node:test'
import assert from 'node:assert/strict'
import {matchAdvisories} from './advisories.js'
test('offline inventory only compares explicit, non-withdrawn npm versions',()=>{
 const files={'package-lock.json':JSON.stringify({packages:{'node_modules/fixture':{version:'1.2.3'}}})}
 const row={id:'GHSA-aaaa-bbbb-cccc',affected:[{package:{ecosystem:'npm',name:'fixture'},versions:['1.2.3']}]}
 const check=r=>matchAdvisories(files,JSON.stringify([r]))
 assert.equal(check(row).status,'Failed')
 assert.equal(check(row).findings.length,1)
 assert.equal(check({...row,withdrawn:'today'}).status,'Incomplete')
 assert.equal(matchAdvisories(files).status,'Incomplete')
 row.affected[0].versions=['1.2.4']
 assert.equal(check(row).status,'Passed')
 assert.equal(check(row).feed.versions,1)
})
