import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {once} from 'node:events';
import WebSocket from 'ws';
process.env.NODE_ENV='test';
process.env.DB_PATH=':memory:';
process.env.PUBLIC_HOST='local.example';
process.env.TWILIO_AUTH_TOKEN='local-test';
process.env.LLM_PROVIDER='offline';
const {server,engine}=await import('../src/server.js');
test('loopback phone, keypad, desk, drop, restore and cancellation',{timeout:5000},async t=>{
 const sockets=[];
 t.after(()=>{for(const ws of sockets)ws.terminate();server.close()});
 server.listen(0,'127.0.0.1');await once(server,'listening');
 const url='ws://127.0.0.1:'+server.address().port;
 const signature=createHmac('sha1','local-test').update('wss://local.example/ws').digest('base64');
 const open=(path,headers)=>{
  const ws=new WebSocket(url+path,{headers});sockets.push(ws);
  const buffer=[],readers=[];
  ws.on('message',raw=>{
   const item=JSON.parse(raw);if(readers.length)readers.shift()(item);else buffer.push(item)
  });
  ws.read=()=>buffer.length?buffer.shift():new Promise(resolve=>readers.push(resolve));
  ws.write=data=>ws.send(JSON.stringify(data));return ws;
 };
 const desk=open('/pair',{Origin:'https://local.example'});
 const {pin}=await desk.read();assert.match(pin,/^[0-9]{6}$/);
 const phone=async connectionType=>{
  const ws=open('/ws',{'X-Twilio-Signature':signature});await once(ws,'open');
  ws.write({type:'setup',sessionId:'VX'+'0'.repeat(32),callSid:'CA'+'1'.repeat(32),connectionType});
  return ws;
 };
 let line=await phone('initial');
 for(const digit of pin)line.write({type:'dtmf',digit});
 assert.equal((await desk.read()).type,'paired');
 const say=async voicePrompt=>{
  line.write({type:'prompt',voicePrompt,last:true});
  const answer=await line.read();assert.equal(answer.type,'text');
  const state=await desk.read();assert.ok(!('text' in state));return state;
 };
 for(const text of ['no','yes','brown','Carlton'])await say(text);
 line.write({type:'interrupt'});assert.equal((await desk.read()).type,'interrupt');
 assert.equal((await say('Sorry, Preston')).place,'preston');
 line.terminate();await once(line,'close');
 const snapshot=await desk.read();assert.equal(snapshot.type,'summary');
 assert.equal(snapshot.report.interruptEvents,1);
 line=await phone('reconnect');
 const r=await say('yes');assert.equal(r.stage,'done');
 assert.equal((await say('repeat')).receipt,r.receipt);
 assert.equal((await say('she cannot breathe')).stage,'emergency');
 assert.equal(engine.getReceipt(r.receipt.slice(9)).state,'cancelled');
 line.terminate();
 const {report}=await desk.read();
 assert.equal(report.reconnects,1);assert.equal(report.actions.at(-1).stage,'emergency');
 assert.doesNotMatch(JSON.stringify(report),/cannot breathe|Preston|CA1111|VX0000/);
});
