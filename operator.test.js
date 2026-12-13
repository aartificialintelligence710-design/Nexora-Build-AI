import test from 'node:test'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {totp,operatorProof,setupSecret} from './operator.js'

test('operator code follows RFC 6238 six-digit truncation and is single-use across sessions',()=>{
 const db=new DatabaseSync(':memory:')
 db.exec(readFileSync('schema.sql','utf8'))
 db.exec("INSERT INTO users(id) VALUES(1),(2);INSERT INTO sessions VALUES('a',1,99999999),('b',1,99999999),('c',2,99999999)")
 const vector='GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'
 assert.equal(totp(vector,1),'287082')
 assert.equal(totp(vector,Math.floor(1111111109/30)),'081804')
 const proof=operatorProof(db,vector,1)
 assert.equal(proof.confirm('c','287082',59000),false)
 assert.equal(proof.confirm('a','287082',59000),true)
 assert.equal(proof.active('a',59000),true)
 assert.equal(proof.active('a',659000),false)
 assert.equal(proof.confirm('b','287082',61000),false)
 assert.equal(proof.active('b',61000),false)
 assert.equal(operatorProof(db,setupSecret(),1).active('a',59000),false)
 db.exec("DELETE FROM sessions WHERE token='a'")
 assert.equal(proof.active('a',61000),false)
 assert.equal(db.prepare('SELECT count(*) n FROM operator_grants').get().n,0)
 assert.throws(()=>operatorProof(db,'malformed',1))
 db.close()
})
