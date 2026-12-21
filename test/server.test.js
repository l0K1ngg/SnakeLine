import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {Script} from 'node:vm';
process.env.NODE_ENV='test';
delete process.env.SNAKELINE_VOICE;
process.env.DB_PATH=':memory:';
process.env.PUBLIC_HOST='demo.example';
process.env.TWILIO_AUTH_TOKEN='test-only';
const {server,engine}=await import('../src/server.js');
const handle=server.listeners('request')[0];
async function request(url,method='GET'){
 const req=Object.assign(Readable.from([]),{url,method,headers:{}});
 const res={writeHead(status){this.status=status},end(body){this.body=String(body)}};
 await handle(req,res);return res;
}
test('health and rehearsal script',async()=>{
 assert.ok(JSON.parse((await request('/health')).body).ok);
 const page=(await request('/')).body;
 new Script(page.split('<script>')[1].split('</script>')[0]);
});
test('unsigned requests and old simulator rejected',async()=>{
 assert.equal((await request('/voice','POST')).status,403);
 assert.equal((await request('/simulate','POST')).status,404);
});
test('receipt lifecycle rendered without personal data',async()=>{
 engine.assessRisk('x',{});engine.findCatcher('x','Carlton');
 const d=engine.createDispatch('x','private-phone','private-address');
 const r=await request(d.receipt_path);
 assert.equal(r.status,200);assert.doesNotMatch(r.body,/private-/);
 engine.assessRisk('x',{bitten:true});
 assert.match((await request(d.receipt_path)).body,/Cancelled/);
});

test('valid signed voice webhook returns interruptible TwiML',async()=>{
 const {createHmac}=await import('node:crypto');
 const signature=createHmac('sha1','test-only').update('https://demo.example/voiceCallSidCAexample').digest('base64');
 const req=Object.assign(Readable.from(['CallSid=CAexample']),{url:'/voice',method:'POST',headers:{'x-twilio-signature':signature}});
 const res={writeHead(status){this.status=status},end(body){this.body=String(body)}};
 await handle(req,res);assert.equal(res.status,200);
 assert.match(res.body,/ttsProvider="ElevenLabs" voice="L4bD71zGAYHMT7a6MLwc-v4-0\.55_0\.8"/);
 assert.match(res.body,/language="en-AU"/);
 assert.match(res.body,/welcomeGreetingInterruptible="speech"/);
 assert.doesNotMatch(res.body,/<Dial/i);
 assert.match(res.body,/preemptible="true"/);assert.match(res.body,/wss:\/\/demo.example\/ws/);
});
test('fixed caller audio contains no outbound dial or redirects',async()=>{
 for(let i=1;i<=20;i++){
  const {body}=await request('/caller/'+i+'/123456','POST');
  assert.match(body,/digits="123456"/);assert.match(body,/<Hangup\/>/);
  assert.doesNotMatch(body,/Dial|Redirect|Record/);
 }
 assert.equal((await request('/caller/21/123456')).status,404);
 assert.equal((await request('/caller/1/abcdef')).status,404);
});
