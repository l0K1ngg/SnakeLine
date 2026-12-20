import test from 'node:test'
import assert from 'node:assert/strict'
import {quota,issue} from '../src/browser.js'
import {readFileSync} from 'node:fs'
test('IP cooldown, sliding limits and global ceiling',()=>{
 const ok=quota()
 for(let i=0;i<6;i++)assert.ok(ok('a',i*10000))
 assert.equal(ok('a',60000),false)
 for(let i=0;i<24;i++)assert.ok(ok('b'+i,60000))
 assert.equal(ok('c',60000),false)
 assert.ok(ok('a',86400001))
 assert.equal(ok('a',86400002),false)
})
test('browser never specifies a phone destination',()=>{
 const page=readFileSync('src/call.html','utf8')
 assert.match(page,/device\.connect\(\)/)
 assert.doesNotMatch(page,/tel:|\+1239|\bTo\s*:/)
 assert.doesNotMatch(readFileSync('src/server.js','utf8'),/<Dial/i)
 assert.throws(()=>issue({}))
})
test('Real SDK issues short-lived application-only grant',{skip:!process.env.RENDER},()=>{
 const sid='a'.repeat(32)
 const token=issue({TWILIO_ACCOUNT_SID:'AC'+sid,TWILIO_API_KEY_SID:'SK'+sid,TWILIO_API_KEY_SECRET:sid,TWILIO_TWIML_APP_SID:'AP'+sid})
 const p=JSON.parse(Buffer.from(token.split('.')[1],'base64url'))
 assert.equal(p.exp-p.iat,180)
 assert.equal(p.grants.voice.outgoing.application_sid,'AP'+sid)
 assert.ok(!p.grants.voice.incoming?.allow)
})
