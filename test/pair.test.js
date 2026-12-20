import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {PairDesk} from '../src/pair.js';
import {Call} from '../src/call.js';
import {SnakeEngine} from '../src/engine.js';
import {openDb} from '../src/db.js';
class Screen extends EventEmitter{
 readyState=1;
 messages=[];
 send(raw){this.messages.push(JSON.parse(raw))}
 close(){this.readyState=3;this.emit('close')}
}
function issue(d){
 const s=new Screen();d.issue(s);s.pin=s.messages[0].pin;return s
}
const dial=(channel,pin)=>[...pin].forEach(channel.digit);
test('paired screens receive only their own redacted event stream',()=>{
 const d=new PairDesk(),a=issue(d),b=issue(d),x=d.channel(),y=d.channel();
 dial(x,'12*'+a.pin);dial(y,b.pin);
 x.event({stage:'observe',text:'private',from:'123',phone:'secret',ms:4});
 assert.deepEqual(a.messages.at(-1),{type:'state',stage:'observe',ms:4});
 assert.equal(b.messages.length,2);
 y.interrupt();assert.equal(b.messages.at(-1).type,'interrupt');
 x.close();y.close();assert.equal(d.waiting.size,0)
});
test('codes are single use even during an active call',()=>{
 const d=new PairDesk(),a=issue(d),x=d.channel(),y=d.channel();
 dial(x,a.pin);dial(y,a.pin);y.event({stage:'confirm'});
 assert.equal(a.messages.length,2);x.close()
});
test('closed screen revokes pairing',()=>{
 const d=new PairDesk(),a=issue(d);a.close();assert.equal(d.waiting.size,0)
});
test('three failed attempts disable pairing on that call',()=>{
 const d=new PairDesk(),s=issue(d),x=d.channel();
 dial(x,'000000'.repeat(3)+s.pin);assert.equal(s.messages.length,1);s.close()
});
function session(){
 const d=new PairDesk(),s=issue(d),x=d.channel();dial(x,s.pin);
 const engine=new SnakeEngine(openDb(':memory:'));
 const c=new Call(engine,'case',x.event);
 return {engine,s,say:async voicePrompt=>{await c.receive({type:'prompt',voicePrompt,last:true});return s.messages.at(-1)}}
}
test('bundled report, safety gate, correction, confirmation and revocation',async()=>{
 const {engine,say}=session();
 assert.equal((await say('No one was bitten. A brown snake in my kitchen in Carlton.')).stage,'distance');
 assert.equal((await say('Yes, I am right next to it')).stage,'distance');
 assert.equal((await say('We are outside')).catcher,'Mia Torres');
 assert.equal((await say('Carlton, sorry, I mean Preston')).catcher,'Dave Nguyen');
 const d=await say('yes');assert.equal(d.stage,'done');
 assert.equal((await say('my daughter was bitten')).stage,'emergency');
 assert.equal(engine.getReceipt(d.receipt.slice(9)).state,'cancelled')
});
test('feature memory never bypasses injury screening',async()=>{
 const {say}=session();
 assert.equal((await say('No idea how big. Brown snake in Carlton.')).stage,'screen');
 assert.equal((await say('maybe')).stage,'emergency')
});
test('unclear suburb does not result in a match',async()=>{
 const {say}=session();
 for(const l of ['no','yes','brown'])await say(l);
 assert.equal((await say('Preston or Carlton')).stage,'location');
 assert.equal((await say('yes')).stage,'location')
});
test('late breathing emergency cancels a previously safe intake',async()=>{
 const {say}=session();
 await say('No bites.');await say('I am outside');
 assert.equal((await say('No one was bitten but she cannot breathe')).stage,'emergency')
});
test('late threat update does not reuse stale approval',async()=>{
 const {say}=session();
 for(const l of ['no','yes','brown','Carlton'])await say(l);
 assert.equal((await say('yes but the snake is right beside me')).stage,'distance')
});
