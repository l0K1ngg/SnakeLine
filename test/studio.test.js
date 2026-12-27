import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {CaptionChannel} from '../src/captions.js'
import {receiptPage} from '../src/receipt.js'
import {serveMedia} from '../src/web.js'
import {readFileSync} from 'node:fs'
import {excerpts,envelopes} from '../src/studio/examples.js'

class MockPeer extends EventEmitter{
 readyState=1
 bufferedAmount=0
 sent=[]
 receive(k){this.emit('message',Buffer.from(k),false)}
 send(payload){this.sent.push(JSON.parse(payload))}
 close(code){this.reason=code;this.readyState=3;this.emit('close')}
}
const key='2'.repeat(32),other='3'.repeat(32)
test('Caption stream isolates callers and never replays a previous conversation',()=>{
 const bus=new CaptionChannel(),a=new MockPeer(),b=new MockPeer(),c=new MockPeer()
 bus.listen(a);bus.listen(b);a.receive(key);b.receive(other)
 bus.prompt(key,{type:'prompt',voicePrompt:'I meant',last:false})
 bus.prompt(key,{type:'prompt',voicePrompt:'I meant Preston.',last:true})
 bus.reply(key,'Thank you.')
 bus.prompt(key,{type:'interrupt'})
 assert.deepEqual(a.sent.map(m=>m.type),['ready','caller','caller','assistant','interrupt'])
 assert.equal(a.sent[1].partial,true);assert.equal(a.sent[2].partial,false)
 assert.deepEqual(b.sent,[{type:'ready'}])
 a.close();bus.reply(key,'late')
 bus.listen(c);c.receive(key)
 assert.deepEqual(c.sent,[{type:'ready'}])
 bus.reply(key,'new reply')
 assert.equal(c.sent.at(-1).text,'new reply')
 b.close();c.close()
})
test('Caption slots are bounded and released, duplicate clients cannot replace an active listener',()=>{
 const bus=new CaptionChannel(2),a=new MockPeer(),b=new MockPeer(),c=new MockPeer()
 bus.listen(a);a.receive(key)
 bus.listen(b);bus.listen(c)
 assert.equal(c.reason,1013)
 b.receive(key);assert.equal(b.reason,1008)
 const d=new MockPeer();bus.listen(d);d.receive('invalid')
 assert.equal(d.reason,1008)
 bus.reply(key,'only original')
 assert.equal(a.sent[1].text,'only original')
 a.bufferedAmount=100000;bus.reply(key,'stale');assert.equal(a.sent.length,2)
 a.close()
})
test('Caption delivery filters non-text events and bounds excessive text',()=>{
 const bus=new CaptionChannel(),a=new MockPeer()
 bus.listen(a);a.receive(key)
 bus.prompt(key,{type:'dtmf',digit:'1'})
 bus.prompt(key,{type:'prompt',voicePrompt:{}})
 bus.prompt(key,{type:'prompt',voicePrompt:'a'.repeat(4000)})
 bus.reply(key,'b'.repeat(9000))
 assert.deepEqual(a.sent.map(m=>m.text?.length),[undefined,900,1800]);a.close()
})
test('Receipt hides personal fields and removes cancelled responder details',()=>{
 const data={id:'SNK-12AB34',state:'accepted',caller_phone:'private-number',session_id:'private-session',catcher_name:'D & D',eta_min:35}
 const html=receiptPage(data)
 assert.doesNotMatch(html,/private-/)
 assert.match(html,/D &amp; D/)
 assert.match(html,/35 min/)
 const after=receiptPage({...data,state:'cancelled'})
 assert.match(after,/Cancelled/)
 assert.doesNotMatch(after,/D &amp; D|35 min/)
 assert.match(receiptPage(null),/not found/)
})
function media(key,range,method='GET'){
 const response={writeHead(status,headers){Object.assign(this,{status,headers})},end(body){this.body=body}}
 serveMedia({method,url:'/studio/'+key,headers:{range}},response)
 return response
}
test('Audio supports full, suffix and open ranges plus HEAD for mobile seeking',()=>{
 const full=media('example0.mp3').body
 assert.ok(full.length>1000)
 const start=media('example0.mp3','bytes=0-12')
 assert.equal(start.status,206)
 assert.equal(start.headers['Content-Range'],'bytes 0-12/'+full.length)
 assert.deepEqual(start.body,full.subarray(0,13))
 assert.deepEqual(media('example0.mp3','bytes=-6').body,full.subarray(-6))
 assert.deepEqual(media('example0.mp3','bytes=100-').body,full.subarray(100))
 assert.equal(media('example0.mp3','bytes='+full.length+'-').status,416)
 assert.equal(media('example0.mp3',null,'HEAD').body,undefined)
 assert.equal(media('example0.mp3',null,'HEAD').headers['Content-Length'],full.length)
})
test('Only web resources can be requested and no animal footage is used',()=>{
 for(const url of ['../server.js','absent.js','friend.webm','kitchen.webp'])assert.equal(media(url).status,404)
 for(const name of ['home.html','dispatch.html','call.html','desk.html']){
  const markup=readFileSync(new URL('../src/'+name,import.meta.url),'utf8')
  assert.doesNotMatch(markup,/<video|friend\.(webp|webm)|kitchen\.webp/)
  for(const [,file] of markup.matchAll(/(?:href|src)="\/studio\/([^"]+)"/g))assert.equal(media(file).status,200,file)
 }
})
test('Four samples have transcripts and seekable signal data',()=>{
 assert.equal(excerpts.length,4)
 excerpts.forEach((rows,i)=>{
  assert.equal(envelopes[i].length,144)
  assert.equal(media('example'+i+'.mp3').status,200)
  assert.ok(rows.some(r=>r[2]===1)&&rows.some(r=>r[2]===2))
  for(const [j,row] of rows.entries()){
   assert.ok(row[0]>=0&&row[1]>row[0]&&row[4].length)
   if(j)assert.ok(row[0]>rows[j-1][0])
  }
 })
})
